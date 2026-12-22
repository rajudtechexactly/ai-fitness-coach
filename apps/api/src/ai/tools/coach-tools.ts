import { z } from 'zod';
import { profileService } from '../../modules/profile/profile.service.js';
import { dietService } from '../../modules/diet/diet.service.js';
import { workoutService } from '../../modules/workout/workout.service.js';
import { checkinService } from '../../modules/checkin/checkin.service.js';
import { progressService } from '../../modules/progress/progress.service.js';
import { reviewService } from '../../modules/review/review.service.js';
import { defineTool, type CoachTool } from './tool.js';

/**
 * The coach's read-only toolset.
 *
 * WHY READ-ONLY: every number these tools expose is computed by deterministic
 * code and trusted by the rest of the app. A write tool would let the model
 * mutate that data on its own inference - a misread message could log a workout
 * that never happened and silently corrupt every downstream calculation.
 * Writes will arrive as confirmation-gated proposals the user approves, routed
 * through the normal validated services.
 *
 * PAYLOAD SIZE: tools return compact summaries, not raw DTOs. Every field goes
 * into the model's context and is paid for on each subsequent turn, so ids,
 * timestamps and internal bookkeeping are stripped.
 */

const noArgs = z.object({});

export const getUserProfile = defineTool<Record<string, never>>({
  name: 'get_user_profile',
  description:
    "Get the user's profile: age, height, current weight, gender, goal, gym experience, food preference, daily food budget in INR, and how many days a week they train. Call this when you need their basic context.",
  schema: noArgs,
  async execute(_input, ctx) {
    const profile = await profileService.get(ctx.userId);
    if (!profile) return { found: false, note: 'This user has not completed onboarding yet.' };
    return {
      found: true,
      age: profile.age,
      heightCm: profile.heightCm,
      weightKg: profile.weightKg,
      gender: profile.gender,
      goal: profile.goal,
      gymExperience: profile.gymExperience,
      foodPreference: profile.foodPreference,
      budgetPerDayInr: profile.budgetPerDayInr,
      workoutDaysPerWeek: profile.workoutDaysPerWeek,
    };
  },
});

export const getActiveDietPlan = defineTool<Record<string, never>>({
  name: 'get_active_diet_plan',
  description:
    "Get the user's current daily diet plan: calorie and macro targets, what the plan actually totals, estimated daily cost, and every meal with its foods and macros. Call this before answering any question about what they should eat.",
  schema: noArgs,
  async execute(_input, ctx) {
    const { plan, budgetPerDayInr, withinBudget } = await dietService.getActive(ctx.userId);
    if (!plan) return { found: false, note: 'No active diet plan has been generated yet.' };
    return {
      found: true,
      targets: {
        calories: plan.targetCalories,
        proteinG: plan.targetProteinG,
        carbsG: plan.targetCarbsG,
        fatG: plan.targetFatG,
      },
      planTotals: {
        calories: plan.totalCalories,
        proteinG: plan.totalProteinG,
        carbsG: plan.totalCarbsG,
        fatG: plan.totalFatG,
        estimatedDailyCostInr: plan.estimatedDailyCostInr,
      },
      budgetPerDayInr,
      withinBudget,
      meals: plan.meals.map((m) => ({
        name: m.name,
        type: m.type,
        calories: m.totalCalories,
        proteinG: m.totalProteinG,
        estimatedCostInr: m.estimatedCostInr,
        items: m.items.map((i) => `${i.name} (${i.quantityGrams}g)`),
      })),
    };
  },
});

export const getActiveWorkoutPlan = defineTool<Record<string, never>>({
  name: 'get_active_workout_plan',
  description:
    "Get the user's current weekly training plan: each day, what it trains, and the exercises with sets, reps and rest. Call this before answering any question about their training.",
  schema: noArgs,
  async execute(_input, ctx) {
    const plan = await workoutService.getActive(ctx.userId);
    if (!plan) return { found: false, note: 'No active workout plan has been generated yet.' };
    return {
      found: true,
      planName: plan.name,
      days: plan.workouts.map((w) => ({
        day: w.dayOfWeek,
        type: w.type,
        isRestDay: w.isRestDay,
        exercises: w.exercises.map((e) => ({
          name: e.name,
          sets: e.sets,
          reps: e.reps,
          restSeconds: e.restSeconds,
        })),
      })),
    };
  },
});

const recentCheckinsSchema = z.object({
  days: z
    .number()
    .int()
    .min(1)
    .max(30)
    .default(7)
    .describe('How many of the most recent daily check-ins to return, 1 to 30'),
});

export const getRecentCheckins = defineTool<z.infer<typeof recentCheckinsSchema>>({
  name: 'get_recent_checkins',
  description:
    "Get the user's recent daily check-ins: whether they trained, and their logged weight, protein, calories, water, sleep and energy. Call this when you need to know what they have actually been doing recently.",
  schema: recentCheckinsSchema,
  async execute(input, ctx) {
    const checkins = await checkinService.history(ctx.userId, input.days ?? 7);
    return {
      count: checkins.length,
      checkins: checkins.map((c) => ({
        date: c.date,
        workoutCompleted: c.workoutCompleted,
        weightKg: c.weightKg,
        proteinG: c.proteinG,
        calories: c.calories,
        sleepHours: c.sleepHours,
        energyLevel: c.energyLevel,
      })),
    };
  },
});

const progressSummarySchema = z.object({
  days: z
    .number()
    .int()
    .min(7)
    .max(365)
    .default(30)
    .describe('Size of the look-back window in days, 7 to 365'),
});

export const getProgressSummary = defineTool<z.infer<typeof progressSummarySchema>>({
  name: 'get_progress_summary',
  description:
    "Get the user's computed progress statistics over a window of days: weight change, workout consistency, average protein against target, and average sleep. These numbers are already calculated - use them as-is.",
  schema: progressSummarySchema,
  async execute(input, ctx) {
    const summary = await progressService.summary(ctx.userId, input.days ?? 30);
    return summary.stats;
  },
});

export const getLatestWeeklyReview = defineTool<Record<string, never>>({
  name: 'get_latest_weekly_review',
  description:
    "Get the user's most recent weekly review, including the coaching recommendations they were already given. Call this to stay consistent with previous advice instead of contradicting it.",
  schema: noArgs,
  async execute(_input, ctx) {
    const review = await reviewService.getLatest(ctx.userId);
    if (!review) return { found: false, note: 'No weekly review has been generated yet.' };
    return {
      found: true,
      week: `${review.weekStartDate} to ${review.weekEndDate}`,
      daysCheckedIn: review.daysCheckedIn,
      weightChangeKg: review.weightChangeKg,
      workoutConsistencyPct: review.workoutConsistencyPct,
      avgProteinG: review.avgProteinG,
      avgSleepHours: review.avgSleepHours,
      recommendations: review.recommendations.map((r) => `${r.title}: ${r.detail}`),
    };
  },
});

/** Every tool available to the coach. Read-only by design. */
export const COACH_TOOLS: ReadonlyArray<CoachTool<never>> = [
  getUserProfile,
  getActiveDietPlan,
  getActiveWorkoutPlan,
  getRecentCheckins,
  getProgressSummary,
  getLatestWeeklyReview,
] as ReadonlyArray<CoachTool<never>>;
