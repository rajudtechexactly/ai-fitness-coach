import { beforeEach, describe, expect, it } from 'vitest';
import { ExercisePhase, WorkoutType } from '@fitness/shared';
import {
  app,
  createUser,
  createUserWithProfile,
  request,
  resetDatabase,
} from '../../../test/helpers.js';

/**
 * Workout customisation: editing a session and rearranging the week.
 *
 * These run against the real database because the guarantees under test are
 * persistence guarantees - that a replace is atomic, that ownership is scoped,
 * and that an edit survives a reload.
 */

async function userWithPlan() {
  const user = await createUserWithProfile();
  await request(app).post('/api/v1/workout').set('Cookie', user.cookies).expect(201);
  return user;
}

const plan = (res: request.Response) => res.body.plan;
const day = (res: request.Response, d: string) =>
  plan(res).workouts.find((w: { dayOfWeek: string }) => w.dayOfWeek === d);

describe('exercise library', () => {
  beforeEach(resetDatabase);

  it('offers main, warm-up and cool-down options for every workout type', async () => {
    const user = await createUser();
    const res = await request(app)
      .get('/api/v1/workout/library')
      .set('Cookie', user.cookies)
      .expect(200);

    expect(res.body.library[WorkoutType.PUSH].length).toBeGreaterThan(0);
    expect(res.body.warmups[WorkoutType.PUSH].length).toBeGreaterThan(0);
    expect(res.body.cooldowns[WorkoutType.LEGS].length).toBeGreaterThan(0);
    // Rest is a real WorkoutType but has nothing to offer.
    expect(res.body.library[WorkoutType.REST]).toEqual([]);
  });
});

describe('editing a day', () => {
  beforeEach(resetDatabase);

  it('generates every training day with a warm-up and a cool-down', async () => {
    const user = await userWithPlan();
    const res = await request(app).get('/api/v1/workout').set('Cookie', user.cookies).expect(200);

    const training = plan(res).workouts.filter((w: { isRestDay: boolean }) => !w.isRestDay);
    expect(training.length).toBeGreaterThan(0);
    for (const session of training) {
      const phases = new Set(session.exercises.map((e: { phase: string }) => e.phase));
      expect(phases.has(ExercisePhase.WARMUP)).toBe(true);
      expect(phases.has(ExercisePhase.COOLDOWN)).toBe(true);
    }
  });

  it('replaces a day wholesale - add, remove, reorder and edit in one write', async () => {
    const user = await userWithPlan();
    const res = await request(app)
      .put('/api/v1/workout/days/MONDAY/exercises')
      .set('Cookie', user.cookies)
      .send({
        exercises: [
          { phase: 'WARMUP', name: 'Arm Circles', sets: 1, reps: '30 s', restSeconds: 0 },
          { phase: 'MAIN', name: 'Machine Chest Press', sets: 4, reps: '6-8', restSeconds: 150 },
          { phase: 'MAIN', name: 'My Own Movement', sets: 3, reps: 'AMRAP', restSeconds: 60 },
          { phase: 'COOLDOWN', name: 'Chest Stretch', sets: 1, reps: '30 s', restSeconds: 0 },
        ],
      })
      .expect(200);

    const monday = day(res, 'MONDAY');
    expect(monday.exercises.map((e: { name: string }) => e.name)).toEqual([
      'Arm Circles',
      'Machine Chest Press',
      'My Own Movement',
      'Chest Stretch',
    ]);
    // A custom name not in the library is accepted - full control was the ask.
    expect(monday.exercises[2].reps).toBe('AMRAP');
    expect(monday.exercises[1].sets).toBe(4);
  });

  it('marks the plan customised so the UI can warn before regenerating', async () => {
    const user = await userWithPlan();
    const before = await request(app).get('/api/v1/workout').set('Cookie', user.cookies);
    expect(plan(before).isCustomized).toBe(false);

    const after = await request(app)
      .put('/api/v1/workout/days/MONDAY/exercises')
      .set('Cookie', user.cookies)
      .send({ exercises: [{ phase: 'MAIN', name: 'Squat', sets: 3, reps: '5', restSeconds: 120 }] })
      .expect(200);

    expect(plan(after).isCustomized).toBe(true);
  });

  it('attaches overload guidance to main work only, never to stretches', async () => {
    const user = await userWithPlan();
    const res = await request(app)
      .put('/api/v1/workout/days/MONDAY/exercises')
      .set('Cookie', user.cookies)
      .send({
        exercises: [
          { phase: 'WARMUP', name: 'Cat-Cow', sets: 1, reps: '10', restSeconds: 0 },
          { phase: 'MAIN', name: 'Bench Press', sets: 3, reps: '8-10', restSeconds: 120 },
          { phase: 'COOLDOWN', name: 'Child Pose', sets: 1, reps: '45 s', restSeconds: 0 },
        ],
      })
      .expect(200);

    const [warmup, main, cooldown] = day(res, 'MONDAY').exercises;
    // Guidance is server-attached, so a client cannot put it on a stretch.
    expect(warmup.progressiveOverload).toBeNull();
    expect(main.progressiveOverload).toBeTruthy();
    expect(cooldown.progressiveOverload).toBeNull();
  });

  it('forces phase order even when submitted out of sequence', async () => {
    const user = await userWithPlan();
    const res = await request(app)
      .put('/api/v1/workout/days/MONDAY/exercises')
      .set('Cookie', user.cookies)
      .send({
        exercises: [
          { phase: 'COOLDOWN', name: 'Quad Stretch', sets: 1, reps: '30 s', restSeconds: 0 },
          { phase: 'MAIN', name: 'Squat', sets: 3, reps: '5', restSeconds: 120 },
          { phase: 'WARMUP', name: 'Leg Swings', sets: 1, reps: '10', restSeconds: 0 },
        ],
      })
      .expect(200);

    expect(day(res, 'MONDAY').exercises.map((e: { phase: string }) => e.phase)).toEqual([
      'WARMUP',
      'MAIN',
      'COOLDOWN',
    ]);
  });

  it('treats a session emptied of work as a rest day', async () => {
    const user = await userWithPlan();
    const res = await request(app)
      .put('/api/v1/workout/days/MONDAY/exercises')
      .set('Cookie', user.cookies)
      .send({ exercises: [] })
      .expect(200);

    expect(day(res, 'MONDAY').isRestDay).toBe(true);
  });

  it('rejects values that would produce nonsense programming', async () => {
    const user = await userWithPlan();
    const bad = [
      { phase: 'MAIN', name: 'X', sets: 0, reps: '8', restSeconds: 60 },
      { phase: 'MAIN', name: 'X', sets: 99, reps: '8', restSeconds: 60 },
      { phase: 'MAIN', name: '', reps: '8', sets: 3, restSeconds: 60 },
      { phase: 'MAIN', name: 'X', sets: 3, reps: 'whatever feels right', restSeconds: 60 },
      { phase: 'MAIN', name: 'X', sets: 3, reps: '8', restSeconds: 99999 },
    ];
    for (const exercise of bad) {
      await request(app)
        .put('/api/v1/workout/days/MONDAY/exercises')
        .set('Cookie', user.cookies)
        .send({ exercises: [exercise] })
        .expect(400);
    }
  });

  it('caps main work but not warm-ups and stretches', async () => {
    const user = await userWithPlan();
    const main = Array.from({ length: 13 }, (_, i) => ({
      phase: 'MAIN',
      name: `Exercise ${i}`,
      sets: 3,
      reps: '8',
      restSeconds: 60,
    }));
    await request(app)
      .put('/api/v1/workout/days/MONDAY/exercises')
      .set('Cookie', user.cookies)
      .send({ exercises: main })
      .expect(400);

    // The same count of stretches is fine - the cap is about training volume.
    const stretches = Array.from({ length: 13 }, (_, i) => ({
      phase: 'COOLDOWN',
      name: `Stretch ${i}`,
      sets: 1,
      reps: '30 s',
      restSeconds: 0,
    }));
    await request(app)
      .put('/api/v1/workout/days/MONDAY/exercises')
      .set('Cookie', user.cookies)
      .send({ exercises: stretches })
      .expect(200);
  });
});

describe('editing the schedule', () => {
  beforeEach(resetDatabase);

  const week = (types: Record<string, string>) => ({
    days: [
      'MONDAY',
      'TUESDAY',
      'WEDNESDAY',
      'THURSDAY',
      'FRIDAY',
      'SATURDAY',
      'SUNDAY',
    ].map((d) => ({ dayOfWeek: d, type: types[d] ?? 'REST' })),
  });

  it('moves a session to a different weekday', async () => {
    const user = await userWithPlan();
    const res = await request(app)
      .put('/api/v1/workout/schedule')
      .set('Cookie', user.cookies)
      .send(week({ SUNDAY: 'PUSH', WEDNESDAY: 'LEGS' }))
      .expect(200);

    expect(day(res, 'SUNDAY').type).toBe('PUSH');
    expect(day(res, 'SUNDAY').isRestDay).toBe(false);
    expect(day(res, 'MONDAY').type).toBe('REST');
  });

  it('refills a day whose type changed, with its own warm-up and cool-down', async () => {
    const user = await userWithPlan();
    const res = await request(app)
      .put('/api/v1/workout/schedule')
      .set('Cookie', user.cookies)
      .send(week({ MONDAY: 'LEGS' }))
      .expect(200);

    const monday = day(res, 'MONDAY');
    expect(monday.type).toBe('LEGS');
    // Leaving PUSH exercises on a day labelled LEGS would be incoherent.
    const names = monday.exercises.map((e: { name: string }) => e.name).join(' ');
    expect(names).not.toMatch(/Bench Press/i);
    const phases = new Set(monday.exercises.map((e: { phase: string }) => e.phase));
    expect(phases.has('WARMUP')).toBe(true);
    expect(phases.has('COOLDOWN')).toBe(true);
  });

  it('keeps edits on a day whose type did not change', async () => {
    const user = await userWithPlan();
    await request(app)
      .put('/api/v1/workout/days/MONDAY/exercises')
      .set('Cookie', user.cookies)
      .send({
        exercises: [{ phase: 'MAIN', name: 'My Custom Press', sets: 5, reps: '5', restSeconds: 180 }],
      })
      .expect(200);

    // Rearranging other days must not silently discard Monday's edits.
    const res = await request(app)
      .put('/api/v1/workout/schedule')
      .set('Cookie', user.cookies)
      .send(week({ MONDAY: 'PUSH', SATURDAY: 'LEGS' }))
      .expect(200);

    expect(day(res, 'MONDAY').exercises[0].name).toBe('My Custom Press');
  });

  it('requires all seven days so the result is unambiguous', async () => {
    const user = await userWithPlan();
    await request(app)
      .put('/api/v1/workout/schedule')
      .set('Cookie', user.cookies)
      .send({ days: [{ dayOfWeek: 'MONDAY', type: 'PUSH' }] })
      .expect(400);
  });
});

describe('ownership and preconditions', () => {
  beforeEach(resetDatabase);

  it('requires authentication', async () => {
    await request(app).get('/api/v1/workout/library').expect(401);
    await request(app).put('/api/v1/workout/schedule').send({ days: [] }).expect(401);
    await request(app)
      .put('/api/v1/workout/days/MONDAY/exercises')
      .send({ exercises: [] })
      .expect(401);
  });

  it('will not customise a plan that does not exist yet', async () => {
    const user = await createUserWithProfile();
    const res = await request(app)
      .put('/api/v1/workout/days/MONDAY/exercises')
      .set('Cookie', user.cookies)
      .send({ exercises: [] });
    expect(res.status).toBe(409);
  });

  it('edits only the caller own plan', async () => {
    const alice = await userWithPlan();
    const bob = await userWithPlan();

    await request(app)
      .put('/api/v1/workout/days/MONDAY/exercises')
      .set('Cookie', alice.cookies)
      .send({
        exercises: [{ phase: 'MAIN', name: 'Alice Only', sets: 3, reps: '8', restSeconds: 90 }],
      })
      .expect(200);

    // There is no id in the request - the plan is resolved from the session -
    // so Bob's plan cannot be reached at all.
    const bobPlan = await request(app).get('/api/v1/workout').set('Cookie', bob.cookies);
    const bobMonday = day(bobPlan, 'MONDAY');
    expect(bobMonday.exercises.map((e: { name: string }) => e.name)).not.toContain('Alice Only');
    expect(plan(bobPlan).isCustomized).toBe(false);
  });

  it('rejects an unknown weekday', async () => {
    const user = await userWithPlan();
    await request(app)
      .put('/api/v1/workout/days/FUNDAY/exercises')
      .set('Cookie', user.cookies)
      .send({ exercises: [] })
      .expect(400);
  });
});
