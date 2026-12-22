import { describe, expect, it } from 'vitest';
import { ExercisePhase, type ExerciseInput } from '@fitness/shared';
import { countMainExercises, isEffectivelyRestDay, orderByPhase } from './workout-editor.js';

const ex = (name: string, phase: ExercisePhase = ExercisePhase.MAIN): ExerciseInput => ({
  phase,
  name,
  sets: 3,
  reps: '8-10',
  restSeconds: 90,
});

describe('orderByPhase', () => {
  it('numbers each phase from 1 independently', () => {
    const result = orderByPhase([
      ex('Leg Swings', ExercisePhase.WARMUP),
      ex('Squat'),
      ex('Leg Press'),
      ex('Quad Stretch', ExercisePhase.COOLDOWN),
    ]);
    expect(result.map((e) => [e.phase, e.order, e.name])).toEqual([
      [ExercisePhase.WARMUP, 1, 'Leg Swings'],
      [ExercisePhase.MAIN, 1, 'Squat'],
      [ExercisePhase.MAIN, 2, 'Leg Press'],
      [ExercisePhase.COOLDOWN, 1, 'Quad Stretch'],
    ]);
  });

  it('forces warm-up first and cool-down last however the list arrives', () => {
    // Static stretching between working sets is not something to allow through,
    // even if a client submits it that way.
    const result = orderByPhase([
      ex('Quad Stretch', ExercisePhase.COOLDOWN),
      ex('Squat'),
      ex('Leg Swings', ExercisePhase.WARMUP),
    ]);
    expect(result.map((e) => e.phase)).toEqual([
      ExercisePhase.WARMUP,
      ExercisePhase.MAIN,
      ExercisePhase.COOLDOWN,
    ]);
  });

  it('preserves the submitted order within a phase - that is the user reordering', () => {
    const result = orderByPhase([ex('B'), ex('A'), ex('C')]);
    expect(result.map((e) => e.name)).toEqual(['B', 'A', 'C']);
  });

  it('derives order rather than trusting the client', () => {
    // Anything the client sent as a position is ignored; duplicates and gaps
    // therefore cannot reach the database.
    const hostile = [
      { ...ex('A'), order: 99 },
      { ...ex('B'), order: 99 },
    ] as unknown as ExerciseInput[];
    expect(orderByPhase(hostile).map((e) => e.order)).toEqual([1, 2]);
  });

  it('handles an empty session', () => {
    expect(orderByPhase([])).toEqual([]);
  });

  it('handles a session with only warm-up and cool-down', () => {
    const result = orderByPhase([
      ex('Cat-Cow', ExercisePhase.WARMUP),
      ex('Child\'s Pose', ExercisePhase.COOLDOWN),
    ]);
    expect(result).toHaveLength(2);
    expect(countMainExercises(result)).toBe(0);
  });
});

describe('countMainExercises', () => {
  it('ignores warm-ups and stretches', () => {
    const session = orderByPhase([
      ex('Leg Swings', ExercisePhase.WARMUP),
      ex('Squat'),
      ex('Quad Stretch', ExercisePhase.COOLDOWN),
    ]);
    expect(countMainExercises(session)).toBe(1);
  });
});

describe('isEffectivelyRestDay', () => {
  it('treats a session with no main work as a rest day', () => {
    expect(isEffectivelyRestDay([])).toBe(true);
    expect(
      isEffectivelyRestDay([ex('Cat-Cow', ExercisePhase.WARMUP)]),
    ).toBe(true);
  });

  it('is not a rest day once there is real work', () => {
    expect(isEffectivelyRestDay([ex('Squat')])).toBe(false);
  });
});
