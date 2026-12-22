import { describe, expect, it } from 'vitest';
import { DayOfWeek, ExercisePhase, WorkoutType } from '@fitness/shared';
import { generateWorkoutPlan } from './workout-generator.js';

describe('generateWorkoutPlan', () => {
  it('always returns exactly 7 days', () => {
    for (let d = 0; d <= 7; d++) {
      expect(generateWorkoutPlan(d).workouts).toHaveLength(7);
    }
  });

  it('has the right count of training vs rest days', () => {
    const plan = generateWorkoutPlan(5);
    const training = plan.workouts.filter((w) => !w.isRestDay);
    const rest = plan.workouts.filter((w) => w.isRestDay);
    expect(training).toHaveLength(5);
    expect(rest).toHaveLength(2);
  });

  it('matches the prompt example for 5 days (PPL + Upper/Lower on Mon-Wed,Fri-Sat)', () => {
    const plan = generateWorkoutPlan(5);
    const byDay = Object.fromEntries(plan.workouts.map((w) => [w.dayOfWeek, w.type]));
    expect(byDay[DayOfWeek.MONDAY]).toBe(WorkoutType.PUSH);
    expect(byDay[DayOfWeek.TUESDAY]).toBe(WorkoutType.PULL);
    expect(byDay[DayOfWeek.WEDNESDAY]).toBe(WorkoutType.LEGS);
    expect(byDay[DayOfWeek.THURSDAY]).toBe(WorkoutType.REST);
    expect(byDay[DayOfWeek.FRIDAY]).toBe(WorkoutType.UPPER);
    expect(byDay[DayOfWeek.SATURDAY]).toBe(WorkoutType.LOWER);
    expect(byDay[DayOfWeek.SUNDAY]).toBe(WorkoutType.REST);
  });

  it('rest days have no exercises; training days do', () => {
    const plan = generateWorkoutPlan(4);
    for (const w of plan.workouts) {
      if (w.isRestDay) expect(w.exercises).toHaveLength(0);
      else expect(w.exercises.length).toBeGreaterThan(0);
    }
  });

  it('training exercises carry progressive-overload guidance; cardio does not', () => {
    const plan = generateWorkoutPlan(7);
    const push = plan.workouts.find((w) => w.type === WorkoutType.PUSH)!;
    const pushMain = push.exercises.filter((e) => e.phase === ExercisePhase.MAIN);
    expect(pushMain[0]!.progressiveOverload).toBeTruthy();
    const cardio = plan.workouts.find((w) => w.type === WorkoutType.CARDIO)!;
    const cardioMain = cardio.exercises.filter((e) => e.phase === ExercisePhase.MAIN);
    expect(cardioMain[0]!.progressiveOverload).toBeNull();
  });

  it('never attaches overload guidance to a warm-up or a stretch', () => {
    // "Add 2.5 kg once you hit the top of the rep range" is meaningless advice
    // on a leg swing or a held hamstring stretch.
    const plan = generateWorkoutPlan(5);
    for (const workout of plan.workouts) {
      for (const ex of workout.exercises) {
        if (ex.phase !== ExercisePhase.MAIN) {
          expect(ex.progressiveOverload, `${ex.name} should have no overload note`).toBeNull();
        }
      }
    }
  });

  it('gives every training day a dynamic warm-up and a static cool-down', () => {
    const plan = generateWorkoutPlan(5);
    const training = plan.workouts.filter((w) => !w.isRestDay);
    expect(training.length).toBeGreaterThan(0);
    for (const day of training) {
      const phases = new Set(day.exercises.map((e) => e.phase));
      expect(phases.has(ExercisePhase.WARMUP), `${day.dayOfWeek} has no warm-up`).toBe(true);
      expect(phases.has(ExercisePhase.MAIN), `${day.dayOfWeek} has no main work`).toBe(true);
      expect(phases.has(ExercisePhase.COOLDOWN), `${day.dayOfWeek} has no cool-down`).toBe(true);
    }
  });

  it('gives rest days no exercises at all', () => {
    const plan = generateWorkoutPlan(3);
    for (const day of plan.workouts.filter((w) => w.isRestDay)) {
      expect(day.exercises).toEqual([]);
    }
  });

  it('orders every session warm-up, then main work, then cool-down', () => {
    const plan = generateWorkoutPlan(5);
    const rank = { WARMUP: 0, MAIN: 1, COOLDOWN: 2 } as const;
    for (const day of plan.workouts.filter((w) => !w.isRestDay)) {
      const sequence = day.exercises.map((e) => rank[e.phase]);
      expect([...sequence].sort((a, b) => a - b)).toEqual(sequence);
    }
  });

  it('numbers exercises from 1 within each phase', () => {
    const plan = generateWorkoutPlan(3);
    const day = plan.workouts.find((w) => !w.isRestDay)!;
    for (const phase of [ExercisePhase.WARMUP, ExercisePhase.MAIN, ExercisePhase.COOLDOWN]) {
      const inPhase = day.exercises.filter((e) => e.phase === phase);
      inPhase.forEach((ex, i) => expect(ex.order).toBe(i + 1));
    }
  });

  it('clamps out-of-range frequencies safely', () => {
    expect(generateWorkoutPlan(99).workouts.filter((w) => !w.isRestDay)).toHaveLength(7);
    expect(generateWorkoutPlan(-3).workouts.every((w) => w.isRestDay)).toBe(true);
  });
});
