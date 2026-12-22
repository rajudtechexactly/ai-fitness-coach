import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  app,
  createUser,
  createUserWithProfile,
  prisma,
  request,
  resetDatabase,
} from '../../../test/helpers.js';
import { NUTRITION_SEED } from '../../../../../prisma/seed-data.js';

/**
 * The core loop end to end: profile -> assessment -> plans -> check-in ->
 * progress -> recommendations.
 *
 * These are the guarantees that only exist in the database - compound unique
 * constraints, cascade deletes, transactional integrity - plus the per-user
 * scoping of every read. No unit test can cover any of it.
 */
describe('core loop', () => {
  beforeAll(async () => {
    // The diet planner cannot compose a meal without the nutrition staples;
    // this is reference data, exactly as in a real deployment.
    await prisma.nutritionItem.createMany({ data: NUTRITION_SEED, skipDuplicates: true });
  });

  beforeEach(async () => {
    await resetDatabase();
    await prisma.nutritionItem.createMany({ data: NUTRITION_SEED, skipDuplicates: true });
  });

  describe('profile and assessment', () => {
    it('runs the full chain and derives targets from the profile', async () => {
      const user = await createUserWithProfile();

      const assessment = await request(app)
        .post('/api/v1/assessment')
        .set('Cookie', user.cookies)
        .expect(201);

      // Mifflin-St Jeor for a 26yo male, 175cm, 84kg is ~1837 BMR; the exact
      // maths is unit-tested, so here we only assert the values are sane and
      // actually persisted.
      expect(assessment.body.assessment.bmr).toBeGreaterThan(1500);
      expect(assessment.body.assessment.proteinTargetG).toBeGreaterThan(100);
      expect(await prisma.assessment.count({ where: { userId: user.userId } })).toBe(1);
    });

    it('rejects a profile with impossible values', async () => {
      const user = await createUser();
      await request(app)
        .put('/api/v1/profile')
        .set('Cookie', user.cookies)
        .send({
          age: 5,
          heightCm: 175,
          weightKg: 84,
          gender: 'MALE',
          goal: 'RECOMPOSITION',
          gymExperience: 'BEGINNER',
          foodPreference: 'NONVEG',
          budgetPerDayInr: 250,
          workoutDaysPerWeek: 5,
          wakeUpTime: '07:00',
          sleepTime: '23:00',
          timezone: 'Asia/Kolkata',
        })
        .expect(400);
    });

    it('keeps assessment history rather than overwriting it', async () => {
      const user = await createUserWithProfile();
      await request(app).post('/api/v1/assessment').set('Cookie', user.cookies).expect(201);
      await request(app).post('/api/v1/assessment').set('Cookie', user.cookies).expect(201);

      // Historical rows are retained so progress charts stay meaningful.
      expect(await prisma.assessment.count({ where: { userId: user.userId } })).toBe(2);
    });
  });

  describe('diet plan', () => {
    it('composes a plan whose totals match the sum of its meals', async () => {
      const user = await createUserWithProfile();
      await request(app).post('/api/v1/assessment').set('Cookie', user.cookies).expect(201);

      const res = await request(app).post('/api/v1/diet').set('Cookie', user.cookies).expect(201);
      const plan = res.body.plan;

      // Traceability: plan totals must be the sum of the meals, which are in
      // turn sums of real NutritionItem rows. Nothing is invented.
      const mealCalories = plan.meals.reduce(
        (sum: number, m: { totalCalories: number }) => sum + m.totalCalories,
        0,
      );
      expect(Math.abs(plan.totalCalories - mealCalories)).toBeLessThanOrEqual(1);
      expect(plan.meals.length).toBeGreaterThan(0);
    });

    it('marks only the newest plan active when regenerated', async () => {
      const user = await createUserWithProfile();
      await request(app).post('/api/v1/assessment').set('Cookie', user.cookies).expect(201);
      await request(app).post('/api/v1/diet').set('Cookie', user.cookies).expect(201);
      await request(app).post('/api/v1/diet').set('Cookie', user.cookies).expect(201);

      const active = await prisma.dietPlan.count({
        where: { userId: user.userId, isActive: true },
      });
      expect(active).toBe(1);
    });
  });

  describe('daily check-in', () => {
    it('enforces one check-in per day per user via upsert', async () => {
      const user = await createUserWithProfile();

      await request(app)
        .post('/api/v1/checkin')
        .set('Cookie', user.cookies)
        .send({ date: '2026-07-15', workoutCompleted: true, weightKg: 84 })
        .expect(200);

      await request(app)
        .post('/api/v1/checkin')
        .set('Cookie', user.cookies)
        .send({ date: '2026-07-15', workoutCompleted: false, weightKg: 83.5 })
        .expect(200);

      // The compound unique key is a business rule: one row per user per day.
      const rows = await prisma.dailyCheckin.findMany({ where: { userId: user.userId } });
      expect(rows).toHaveLength(1);
      expect(rows[0]!.weightKg).toBe(83.5);
      expect(rows[0]!.workoutCompleted).toBe(false);
    });

    it('does not let one user overwrite another user check-in for the same date', async () => {
      const alice = await createUserWithProfile();
      const bob = await createUserWithProfile();

      await request(app)
        .post('/api/v1/checkin')
        .set('Cookie', alice.cookies)
        .send({ date: '2026-07-15', workoutCompleted: true, weightKg: 84 })
        .expect(200);

      await request(app)
        .post('/api/v1/checkin')
        .set('Cookie', bob.cookies)
        .send({ date: '2026-07-15', workoutCompleted: false, weightKg: 61 })
        .expect(200);

      // Same date, two users, two independent rows.
      expect(await prisma.dailyCheckin.count()).toBe(2);
      const aliceRow = await prisma.dailyCheckin.findFirst({ where: { userId: alice.userId } });
      expect(aliceRow?.weightKg).toBe(84);
    });

    it('rejects out-of-range values', async () => {
      const user = await createUserWithProfile();
      await request(app)
        .post('/api/v1/checkin')
        .set('Cookie', user.cookies)
        .send({ workoutCompleted: true, weightKg: 900 })
        .expect(400);
    });
  });

  describe('progress and recommendations', () => {
    it('summarises only the requesting user data', async () => {
      const alice = await createUserWithProfile();
      const bob = await createUserWithProfile();

      await request(app)
        .post('/api/v1/checkin')
        .set('Cookie', alice.cookies)
        .send({ date: '2026-07-15', workoutCompleted: true, weightKg: 84, proteinG: 130 })
        .expect(200);
      await request(app)
        .post('/api/v1/checkin')
        .set('Cookie', bob.cookies)
        .send({ date: '2026-07-15', workoutCompleted: true, weightKg: 61, proteinG: 200 })
        .expect(200);

      const res = await request(app)
        .get('/api/v1/progress/summary')
        .set('Cookie', alice.cookies)
        .expect(200);

      expect(res.body.summary.stats.currentWeightKg).toBe(84);
      expect(res.body.summary.stats.avgProteinG).toBe(130);
    });

    it('reports the real workout count, not one derived from a rounded percentage', async () => {
      // Regression: the recommendation engine rebuilt this as
      // round(pct/100 * windowDays) and reported 4 workouts when 3 happened.
      const user = await createUserWithProfile();
      for (let i = 0; i < 10; i += 1) {
        await request(app)
          .post('/api/v1/checkin')
          .set('Cookie', user.cookies)
          .send({
            date: `2026-07-${String(10 + i).padStart(2, '0')}`,
            workoutCompleted: i < 3,
            weightKg: 84,
          })
          .expect(200);
      }

      const res = await request(app)
        .get('/api/v1/progress/summary')
        .set('Cookie', user.cookies)
        .expect(200);

      expect(res.body.summary.stats.workoutsCompleted).toBe(3);
    });

    it('returns deterministic recommendations even with the LLM unavailable', async () => {
      // RAG and the AI focus note both fail in tests; the actionable items must
      // still be produced, because they are computed, not generated.
      const user = await createUserWithProfile();
      await request(app).post('/api/v1/assessment').set('Cookie', user.cookies).expect(201);

      const res = await request(app)
        .get('/api/v1/recommendations')
        .set('Cookie', user.cookies)
        .expect(200);

      expect(res.body.noteGeneratedBy).toBe('RULES');
      expect(res.body.focusNote).toBeTruthy();
      expect(res.body.items[0].code).toBe('LOGGING_GAP');
    });
  });

  describe('account deletion cascade', () => {
    it('removes every dependent row when a user is deleted', async () => {
      const user = await createUserWithProfile();
      await request(app).post('/api/v1/assessment').set('Cookie', user.cookies).expect(201);
      await request(app).post('/api/v1/diet').set('Cookie', user.cookies).expect(201);
      await request(app)
        .post('/api/v1/checkin')
        .set('Cookie', user.cookies)
        .send({ workoutCompleted: true, weightKg: 84 })
        .expect(200);

      await prisma.user.delete({ where: { id: user.userId } });

      // Orphaned personal data after account deletion would be a privacy issue.
      expect(await prisma.profile.count()).toBe(0);
      expect(await prisma.assessment.count()).toBe(0);
      expect(await prisma.dietPlan.count()).toBe(0);
      expect(await prisma.dailyCheckin.count()).toBe(0);
      expect(await prisma.refreshToken.count()).toBe(0);
    });
  });
});
