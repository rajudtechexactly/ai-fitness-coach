import type { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import type { DayOfWeek, ExerciseInput, WorkoutType } from '@fitness/shared';
import type { GeneratedPlan } from './workout-generator.js';

/** Active plan with its sessions and exercises, ordered for display. */
const planInclude = {
  workouts: {
    orderBy: { dayOfWeek: 'asc' },
    // Phase first so a session always reads warm-up -> main -> cool-down.
    include: { exercises: { orderBy: [{ phase: 'asc' }, { order: 'asc' }] } },
  },
} satisfies Prisma.WorkoutPlanInclude;

export type WorkoutPlanWithRelations = Prisma.WorkoutPlanGetPayload<{
  include: typeof planInclude;
}>;

export const workoutRepository = {
  findActive(userId: string): Promise<WorkoutPlanWithRelations | null> {
    return prisma.workoutPlan.findFirst({
      where: { userId, isActive: true },
      orderBy: { createdAt: 'desc' },
      include: planInclude,
    });
  },

  /**
   * Deactivate any existing active plan and create the new one atomically,
   * so a user never ends up with two active plans (or none on failure).
   */
  async replaceActive(
    userId: string,
    plan: GeneratedPlan,
  ): Promise<WorkoutPlanWithRelations> {
    return prisma.$transaction(async (tx) => {
      await tx.workoutPlan.updateMany({
        where: { userId, isActive: true },
        data: { isActive: false },
      });

      return tx.workoutPlan.create({
        data: {
          userId,
          name: plan.name,
          isActive: true,
          workouts: {
            create: plan.workouts.map((w) => ({
              dayOfWeek: w.dayOfWeek,
              type: w.type,
              isRestDay: w.isRestDay,
              exercises: {
                create: w.exercises.map((e) => ({
                  phase: e.phase,
                  order: e.order,
                  name: e.name,
                  sets: e.sets,
                  reps: e.reps,
                  restSeconds: e.restSeconds,
                  notes: e.notes,
                  progressiveOverload: e.progressiveOverload,
                })),
              },
            })),
          },
        },
        include: planInclude,
      });
    });
  },
};

/**
 * Customisation writes.
 *
 * Both operations REPLACE rather than patch. A whole-day (or whole-week) write
 * makes add, remove, reorder and edit a single atomic change: there is no
 * intermediate state where two exercises share an `order`, and no way for a
 * partially-applied update to leave a session malformed.
 */
export const workoutEditRepository = {
  /** Replace one day's exercises. Marks the plan customised. */
  async replaceDayExercises(
    planId: string,
    dayOfWeek: DayOfWeek,
    exercises: Array<ExerciseInput & { order: number; progressiveOverload: string | null }>,
  ): Promise<void> {
    await prisma.$transaction(async (tx) => {
      const workout = await tx.workout.findUnique({
        where: { planId_dayOfWeek: { planId, dayOfWeek } },
        select: { id: true },
      });
      if (!workout) throw new Error(`No session for ${dayOfWeek} on plan ${planId}`);

      await tx.exercise.deleteMany({ where: { workoutId: workout.id } });
      if (exercises.length > 0) {
        await tx.exercise.createMany({
          data: exercises.map((e) => ({
            workoutId: workout.id,
            phase: e.phase,
            order: e.order,
            name: e.name,
            sets: e.sets,
            reps: e.reps,
            restSeconds: e.restSeconds,
            notes: e.notes ?? null,
            progressiveOverload: e.progressiveOverload,
          })),
        });
      }

      // An empty session is a rest day in practice; keep the flag honest so the
      // UI and the coach tools agree with what is actually there.
      await tx.workout.update({
        where: { id: workout.id },
        data: { isRestDay: exercises.length === 0 },
      });

      await tx.workoutPlan.update({ where: { id: planId }, data: { isCustomized: true } });
    });
  },

  /**
   * Rewrite the week's day -> session-type mapping.
   *
   * A day whose type changed is refilled from the library for its new type -
   * leaving the old exercises would give you a session labelled LEGS full of
   * bench pressing. A day whose type is unchanged keeps its exercises, so
   * reordering the week does not silently discard edits.
   */
  async replaceSchedule(
    planId: string,
    days: Array<{
      dayOfWeek: DayOfWeek;
      type: WorkoutType;
      /** Supplied only when the type changed and the day needs refilling. */
      exercises: Array<ExerciseInput & { order: number; progressiveOverload: string | null }> | null;
    }>,
  ): Promise<void> {
    await prisma.$transaction(async (tx) => {
      for (const day of days) {
        const workout = await tx.workout.findUnique({
          where: { planId_dayOfWeek: { planId, dayOfWeek: day.dayOfWeek } },
          select: { id: true },
        });
        if (!workout) continue;

        await tx.workout.update({
          where: { id: workout.id },
          data: { type: day.type, isRestDay: day.exercises !== null && day.exercises.length === 0 },
        });

        if (day.exercises === null) continue; // type unchanged - leave it alone

        await tx.exercise.deleteMany({ where: { workoutId: workout.id } });
        if (day.exercises.length > 0) {
          await tx.exercise.createMany({
            data: day.exercises.map((e) => ({
              workoutId: workout.id,
              phase: e.phase,
              order: e.order,
              name: e.name,
              sets: e.sets,
              reps: e.reps,
              restSeconds: e.restSeconds,
              notes: e.notes ?? null,
              progressiveOverload: e.progressiveOverload,
            })),
          });
        }
      }

      await tx.workoutPlan.update({ where: { id: planId }, data: { isCustomized: true } });
    });
  },
};
