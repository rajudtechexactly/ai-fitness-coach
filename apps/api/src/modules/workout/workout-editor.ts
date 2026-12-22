import { ExercisePhase, type ExerciseInput } from '@fitness/shared';

/**
 * Pure helpers for editing a session. No I/O, so the ordering rules can be
 * tested exhaustively without a database.
 */

/** Warm-up, then main work, then cool-down. Never any other sequence. */
const PHASE_SEQUENCE: ExercisePhase[] = [
  ExercisePhase.WARMUP,
  ExercisePhase.MAIN,
  ExercisePhase.COOLDOWN,
];

/**
 * Group a submitted list into phase order and renumber within each phase.
 *
 * The client sends a flat list; position within a phase is whatever order the
 * items arrive in, and `order` is derived here rather than trusted from the
 * request. That means a client cannot submit duplicate or negative positions,
 * and it makes reordering a plain array move on the front end.
 *
 * Phase sequence is enforced regardless of how the list was submitted: a
 * cool-down stretch sent before the main work still ends up after it, because
 * static stretching mid-session is not something we want to let through.
 */
export function orderByPhase(
  exercises: ExerciseInput[],
): Array<ExerciseInput & { order: number }> {
  return PHASE_SEQUENCE.flatMap((phase) =>
    exercises
      .filter((e) => e.phase === phase)
      .map((e, index) => ({ ...e, order: index + 1 })),
  );
}

/** Count only real training work - warm-ups and stretches are not "exercises". */
export function countMainExercises(exercises: Array<{ phase: ExercisePhase }>): number {
  return exercises.filter((e) => e.phase === ExercisePhase.MAIN).length;
}

/**
 * A session with no main work is a rest day, whatever it is labelled.
 * Warm-up or stretching alone does not make it a training day.
 */
export function isEffectivelyRestDay(exercises: Array<{ phase: ExercisePhase }>): boolean {
  return countMainExercises(exercises) === 0;
}
