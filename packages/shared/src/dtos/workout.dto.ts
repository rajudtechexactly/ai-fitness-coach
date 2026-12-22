import { z } from 'zod';
import { DayOfWeek, ExercisePhase, WorkoutType } from '../domain/enums.js';

export interface ExerciseDto {
  id: string;
  /** Warm-up (dynamic), main work, or cool-down (static). */
  phase: ExercisePhase;
  order: number;
  name: string;
  sets: number;
  reps: string;
  restSeconds: number;
  notes: string | null;
  progressiveOverload: string | null;
}

export interface WorkoutDto {
  id: string;
  dayOfWeek: DayOfWeek;
  type: WorkoutType;
  isRestDay: boolean;
  exercises: ExerciseDto[];
}

export interface WorkoutPlanDto {
  id: string;
  userId: string;
  name: string;
  isActive: boolean;
  /**
   * True once the user has edited the schedule or any session. Drives the
   * confirmation prompt before regenerating, which would discard those edits.
   */
  isCustomized: boolean;
  createdAt: string;
  workouts: WorkoutDto[];
}

export interface WorkoutPlanResponse {
  plan: WorkoutPlanDto | null;
}

// ─────────────────────────────────────────────────────────────
// Customization (user editing of a generated plan)
// ─────────────────────────────────────────────────────────────

/**
 * Rep schemes are genuinely varied in real programming: ranges ("8-10"), fixed
 * counts ("5"), open sets ("AMRAP"), and durations for cardio and stretching
 * ("30 min", "30 s each side"). A tight pattern would have rejected the app's
 * own generated cardio and warm-up entries.
 *
 * So this validates the SHAPE loosely - it must contain a digit or be AMRAP,
 * and may only use characters that appear in rep schemes - which blocks prose
 * and injected markup without pretending we can enumerate every valid form.
 */
const repsPattern = /^(AMRAP|[0-9][0-9\s\-/a-z]*)$/i;

export const exerciseInputSchema = z.object({
  phase: z.nativeEnum(ExercisePhase).default(ExercisePhase.MAIN),
  name: z.string().trim().min(1, 'Exercise name is required').max(80),
  sets: z.number().int().min(1).max(10),
  reps: z
    .string()
    .trim()
    .min(1)
    .max(20)
    .regex(repsPattern, 'Use a number, a range like 8-10, or AMRAP'),
  // 0 is legitimate - cardio and stretching have no inter-set rest. The upper
  // bound just stops nonsense.
  restSeconds: z.number().int().min(0).max(600),
  notes: z.string().trim().max(300).nullable().optional(),
});

export type ExerciseInput = z.infer<typeof exerciseInputSchema>;

/**
 * Replaces a day's exercises wholesale rather than patching individual rows.
 * Add, remove, reorder and edit all become one atomic write, so a half-applied
 * reorder is impossible and `order` is simply the array index.
 */
export const updateDayExercisesSchema = z
  .object({
    exercises: z.array(exerciseInputSchema).max(30),
  })
  .refine(
    (v) => v.exercises.filter((e) => e.phase === ExercisePhase.MAIN).length <= 12,
    { message: 'A session with more than 12 main exercises is not productive', path: ['exercises'] },
  );

export type UpdateDayExercisesInput = z.infer<typeof updateDayExercisesSchema>;

export const scheduleDaySchema = z.object({
  dayOfWeek: z.nativeEnum(DayOfWeek),
  type: z.nativeEnum(WorkoutType),
});

/** The full week, always sent as seven days so the result is unambiguous. */
export const updateScheduleSchema = z.object({
  days: z.array(scheduleDaySchema).length(7, 'Send all seven days'),
});

export type UpdateScheduleInput = z.infer<typeof updateScheduleSchema>;

/** A selectable exercise from the curated library, for swap menus. */
export interface LibraryExerciseDto {
  name: string;
  sets: number;
  reps: string;
  restSeconds: number;
  notes: string | null;
}

export interface ExerciseLibraryResponse {
  /** Main-work exercises, keyed by WorkoutType. */
  library: Record<string, LibraryExerciseDto[]>;
  /** Dynamic stretches / movement prep, keyed by WorkoutType. */
  warmups: Record<string, LibraryExerciseDto[]>;
  /** Static stretches, keyed by WorkoutType. */
  cooldowns: Record<string, LibraryExerciseDto[]>;
}
