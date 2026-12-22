import { DayOfWeek, ExercisePhase, WorkoutType } from '@fitness/shared';
import {
  COOLDOWN_LIBRARY,
  EXERCISE_LIBRARY,
  WARMUP_LIBRARY,
  overloadNote,
} from './exercise-library.js';

/**
 * Deterministic weekly-split generator. Given how many days the user trains,
 * it picks a proven split, assigns it to sensible weekdays, and fills the rest
 * as rest days. Pure and testable — the LLM plays no part in v1.
 */

export interface GeneratedExercise {
  phase: ExercisePhase;
  order: number;
  name: string;
  sets: number;
  reps: string;
  restSeconds: number;
  notes: string | null;
  progressiveOverload: string | null;
}

export interface GeneratedWorkout {
  dayOfWeek: DayOfWeek;
  type: WorkoutType;
  isRestDay: boolean;
  exercises: GeneratedExercise[];
}

export interface GeneratedPlan {
  name: string;
  workouts: GeneratedWorkout[];
}

const ALL_DAYS: DayOfWeek[] = [
  DayOfWeek.MONDAY,
  DayOfWeek.TUESDAY,
  DayOfWeek.WEDNESDAY,
  DayOfWeek.THURSDAY,
  DayOfWeek.FRIDAY,
  DayOfWeek.SATURDAY,
  DayOfWeek.SUNDAY,
];

/** Which weekdays to train, by weekly frequency (spread for recovery). */
const TRAINING_DAYS: Record<number, DayOfWeek[]> = {
  0: [],
  1: [DayOfWeek.WEDNESDAY],
  2: [DayOfWeek.MONDAY, DayOfWeek.THURSDAY],
  3: [DayOfWeek.MONDAY, DayOfWeek.WEDNESDAY, DayOfWeek.FRIDAY],
  4: [DayOfWeek.MONDAY, DayOfWeek.TUESDAY, DayOfWeek.THURSDAY, DayOfWeek.FRIDAY],
  5: [DayOfWeek.MONDAY, DayOfWeek.TUESDAY, DayOfWeek.WEDNESDAY, DayOfWeek.FRIDAY, DayOfWeek.SATURDAY],
  6: [
    DayOfWeek.MONDAY,
    DayOfWeek.TUESDAY,
    DayOfWeek.WEDNESDAY,
    DayOfWeek.THURSDAY,
    DayOfWeek.FRIDAY,
    DayOfWeek.SATURDAY,
  ],
  7: ALL_DAYS,
};

/** The training split (session types in order), by weekly frequency. */
const SPLIT: Record<number, WorkoutType[]> = {
  0: [],
  1: [WorkoutType.FULL_BODY],
  2: [WorkoutType.FULL_BODY, WorkoutType.FULL_BODY],
  3: [WorkoutType.FULL_BODY, WorkoutType.FULL_BODY, WorkoutType.FULL_BODY],
  4: [WorkoutType.UPPER, WorkoutType.LOWER, WorkoutType.UPPER, WorkoutType.LOWER],
  5: [WorkoutType.PUSH, WorkoutType.PULL, WorkoutType.LEGS, WorkoutType.UPPER, WorkoutType.LOWER],
  6: [
    WorkoutType.PUSH,
    WorkoutType.PULL,
    WorkoutType.LEGS,
    WorkoutType.PUSH,
    WorkoutType.PULL,
    WorkoutType.LEGS,
  ],
  7: [
    WorkoutType.PUSH,
    WorkoutType.PULL,
    WorkoutType.LEGS,
    WorkoutType.PUSH,
    WorkoutType.PULL,
    WorkoutType.LEGS,
    WorkoutType.CARDIO,
  ],
};

const PLAN_NAME: Record<number, string> = {
  0: 'Recovery Week',
  1: '1-Day Full Body',
  2: '2-Day Full Body',
  3: '3-Day Full Body',
  4: '4-Day Upper/Lower',
  5: '5-Day Push/Pull/Legs + Upper/Lower',
  6: '6-Day Push/Pull/Legs',
  7: '7-Day Push/Pull/Legs + Cardio',
};

/**
 * Build one session: dynamic warm-up, the main work, then a static cool-down.
 *
 * `order` restarts at 1 within each phase, so a phase can be reordered or
 * edited without renumbering the rest of the session.
 */
function buildExercises(type: WorkoutType): GeneratedExercise[] {
  const isResistance = type !== WorkoutType.REST && type !== WorkoutType.CARDIO;

  const phase = (
    library: typeof EXERCISE_LIBRARY,
    exercisePhase: ExercisePhase,
    withOverload: boolean,
  ): GeneratedExercise[] =>
    library[type].map((ex, i) => ({
      phase: exercisePhase,
      order: i + 1,
      name: ex.name,
      sets: ex.sets,
      reps: ex.reps,
      restSeconds: ex.restSeconds,
      notes: ex.notes ?? null,
      // Overload guidance applies to resistance work only - it is meaningless
      // on a warm-up round or a held stretch.
      progressiveOverload: withOverload ? overloadNote() : null,
    }));

  return [
    ...phase(WARMUP_LIBRARY, ExercisePhase.WARMUP, false),
    ...phase(EXERCISE_LIBRARY, ExercisePhase.MAIN, isResistance),
    ...phase(COOLDOWN_LIBRARY, ExercisePhase.COOLDOWN, false),
  ];
}

export function generateWorkoutPlan(workoutDaysPerWeek: number): GeneratedPlan {
  const days = Math.max(0, Math.min(7, Math.round(workoutDaysPerWeek)));
  const trainingDays = TRAINING_DAYS[days] ?? [];
  const split = SPLIT[days] ?? [];

  // Map each training weekday to its split session (in order).
  const typeByDay = new Map<DayOfWeek, WorkoutType>();
  trainingDays.forEach((day, i) => {
    typeByDay.set(day, split[i] ?? WorkoutType.FULL_BODY);
  });

  const workouts: GeneratedWorkout[] = ALL_DAYS.map((day) => {
    const type = typeByDay.get(day);
    if (!type) {
      return { dayOfWeek: day, type: WorkoutType.REST, isRestDay: true, exercises: [] };
    }
    return {
      dayOfWeek: day,
      type,
      isRestDay: false,
      exercises: buildExercises(type),
    };
  });

  return { name: PLAN_NAME[days] ?? `${days}-Day Plan`, workouts };
}
