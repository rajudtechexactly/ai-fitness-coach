import {
  ExercisePhase,
  WorkoutType,
  type DayOfWeek,
  type ExerciseInput,
  type ExerciseLibraryResponse,
  type UpdateDayExercisesInput,
  type UpdateScheduleInput,
  type WorkoutPlanDto,
} from '@fitness/shared';
import { ConflictError, NotFoundError } from '../../lib/errors.js';
import { profileRepository } from '../profile/profile.repository.js';
import {
  workoutEditRepository,
  workoutRepository,
  type WorkoutPlanWithRelations,
} from './workout.repository.js';
import { generateWorkoutPlan } from './workout-generator.js';
import {
  COOLDOWN_LIBRARY,
  EXERCISE_LIBRARY,
  WARMUP_LIBRARY,
  overloadNote,
} from './exercise-library.js';
import { orderByPhase } from './workout-editor.js';

function toDto(plan: WorkoutPlanWithRelations): WorkoutPlanDto {
  return {
    id: plan.id,
    userId: plan.userId,
    name: plan.name,
    isActive: plan.isActive,
    isCustomized: plan.isCustomized,
    createdAt: plan.createdAt.toISOString(),
    workouts: plan.workouts.map((w) => ({
      id: w.id,
      dayOfWeek: w.dayOfWeek,
      type: w.type,
      isRestDay: w.isRestDay,
      exercises: w.exercises.map((e) => ({
        id: e.id,
        phase: e.phase,
        order: e.order,
        name: e.name,
        sets: e.sets,
        reps: e.reps,
        restSeconds: e.restSeconds,
        notes: e.notes,
        progressiveOverload: e.progressiveOverload,
      })),
    })),
  };
}

export const workoutService = {
  async generate(userId: string): Promise<WorkoutPlanDto> {
    const profile = await profileRepository.getByUserId(userId);
    if (!profile) {
      throw new ConflictError('Complete your profile before generating a workout plan');
    }
    const generated = generateWorkoutPlan(profile.workoutDaysPerWeek);
    const saved = await workoutRepository.replaceActive(userId, generated);
    return toDto(saved);
  },

  async getActive(userId: string): Promise<WorkoutPlanDto | null> {
    const plan = await workoutRepository.findActive(userId);
    return plan ? toDto(plan) : null;
  },

  /** The curated library, so the UI can offer swaps and additions. */
  library(): ExerciseLibraryResponse {
    const toDtoMap = (source: typeof EXERCISE_LIBRARY) =>
      Object.fromEntries(
        Object.entries(source).map(([type, list]) => [
          type,
          list.map((e) => ({
            name: e.name,
            sets: e.sets,
            reps: e.reps,
            restSeconds: e.restSeconds,
            notes: e.notes ?? null,
          })),
        ]),
      );
    return {
      library: toDtoMap(EXERCISE_LIBRARY),
      warmups: toDtoMap(WARMUP_LIBRARY),
      cooldowns: toDtoMap(COOLDOWN_LIBRARY),
    };
  },

  /** Replace one day's exercises (covers add, remove, reorder and edit). */
  async updateDayExercises(
    userId: string,
    dayOfWeek: DayOfWeek,
    input: UpdateDayExercisesInput,
  ): Promise<WorkoutPlanDto> {
    const plan = await requireActivePlan(userId);
    const session = plan.workouts.find((w) => w.dayOfWeek === dayOfWeek);
    if (!session) throw new NotFoundError(`No session scheduled for ${dayOfWeek}`);

    await workoutEditRepository.replaceDayExercises(
      plan.id,
      dayOfWeek,
      withOverload(orderByPhase(input.exercises), session.type),
    );
    return reload(userId);
  },

  /** Rewrite which session type sits on which weekday. */
  async updateSchedule(userId: string, input: UpdateScheduleInput): Promise<WorkoutPlanDto> {
    const plan = await requireActivePlan(userId);
    const currentType = new Map(plan.workouts.map((w) => [w.dayOfWeek, w.type]));

    const days = input.days.map((day) => {
      // Unchanged days keep their exercises, so rearranging the week does not
      // discard edits the user made to a session.
      if (currentType.get(day.dayOfWeek) === day.type) {
        return { dayOfWeek: day.dayOfWeek, type: day.type, exercises: null };
      }
      return {
        dayOfWeek: day.dayOfWeek,
        type: day.type,
        exercises: withOverload(defaultsFor(day.type), day.type),
      };
    });

    await workoutEditRepository.replaceSchedule(plan.id, days);
    return reload(userId);
  },
};

async function requireActivePlan(userId: string): Promise<WorkoutPlanWithRelations> {
  const plan = await workoutRepository.findActive(userId);
  if (!plan) throw new ConflictError('Generate a workout plan before customising it');
  return plan;
}

async function reload(userId: string): Promise<WorkoutPlanDto> {
  const plan = await workoutRepository.findActive(userId);
  if (!plan) throw new NotFoundError('Workout plan not found');
  return toDto(plan);
}

/** Library defaults for a type, as a full session with warm-up and cool-down. */
function defaultsFor(type: WorkoutType): Array<ExerciseInput & { order: number }> {
  const phase = (source: typeof EXERCISE_LIBRARY, p: ExercisePhase) =>
    source[type].map((e, i) => ({
      phase: p,
      order: i + 1,
      name: e.name,
      sets: e.sets,
      reps: e.reps,
      restSeconds: e.restSeconds,
      notes: e.notes ?? null,
    }));
  return [
    ...phase(WARMUP_LIBRARY, ExercisePhase.WARMUP),
    ...phase(EXERCISE_LIBRARY, ExercisePhase.MAIN),
    ...phase(COOLDOWN_LIBRARY, ExercisePhase.COOLDOWN),
  ];
}

/**
 * Progressive-overload guidance is attached server-side, not accepted from the
 * client: it is coaching content, and it applies only to main resistance work -
 * never to a warm-up round or a held stretch.
 */
function withOverload(
  exercises: Array<ExerciseInput & { order: number }>,
  type: WorkoutType,
): Array<ExerciseInput & { order: number; progressiveOverload: string | null }> {
  const isResistance = type !== WorkoutType.REST && type !== WorkoutType.CARDIO;
  return exercises.map((e) => ({
    ...e,
    progressiveOverload:
      isResistance && e.phase === ExercisePhase.MAIN ? overloadNote() : null,
  }));
}
