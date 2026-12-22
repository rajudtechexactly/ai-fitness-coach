import { Goal, GymExperience } from '@fitness/shared';
import type { RenderedPrompt } from './template.js';
import { weeklyReviewPrompt } from './templates/weekly-review.prompt.js';
import { dietExplanationPrompt } from './templates/diet-explanation.prompt.js';
import { workoutExplanationPrompt } from './templates/workout-explanation.prompt.js';
import { coachChatPrompt } from './templates/coach-chat.prompt.js';

/**
 * Representative inputs used by the dev-only prompt preview endpoint. They mirror
 * the target persona (26yo, 175cm, recomposition, 5 gym days, Bengali staples)
 * so a developer can read the exact text the model will receive.
 */
export const PROMPT_PREVIEWS: Record<string, () => RenderedPrompt> = {
  'weekly-review': () =>
    weeklyReviewPrompt.render({
      goal: Goal.RECOMPOSITION,
      proteinTargetG: 160,
      weekStartDate: '2026-07-13',
      weekEndDate: '2026-07-19',
      daysCheckedIn: 5,
      workoutsCompleted: 4,
      workoutConsistencyPct: 57,
      weightChangeKg: -0.6,
      avgProteinG: 132,
      avgSleepHours: 6.4,
    }),

  'diet-explanation': () =>
    dietExplanationPrompt.render({
      goal: Goal.RECOMPOSITION,
      targetCalories: 2100,
      targetProteinG: 160,
      targetCarbsG: 210,
      targetFatG: 60,
      planCalories: 2087,
      planProteinG: 158,
      estimatedDailyCostInr: 180,
      meals: [
        { name: 'Breakfast', items: '3 boiled eggs, 2 roti, 1 banana', calories: 520, proteinG: 26 },
        { name: 'Lunch', items: 'Rice, masoor dal, rui fish curry, salad', calories: 720, proteinG: 44 },
        { name: 'Snack', items: 'Curd with roasted chana', calories: 300, proteinG: 24 },
        { name: 'Dinner', items: 'Roti, soya chunk curry, mixed vegetables', calories: 547, proteinG: 64 },
      ],
    }),

  'workout-explanation': () =>
    workoutExplanationPrompt.render({
      goal: Goal.RECOMPOSITION,
      experienceLevel: GymExperience.BEGINNER,
      daysPerWeek: 5,
      splitName: 'Push / Pull / Legs / Upper / Lower',
      sessions: [
        { dayLabel: 'Monday', focus: 'PUSH', exercises: 'Bench press, Overhead press, Triceps pushdown' },
        { dayLabel: 'Tuesday', focus: 'PULL', exercises: 'Lat pulldown, Seated row, Biceps curl' },
        { dayLabel: 'Thursday', focus: 'LEGS', exercises: 'Squat, Leg press, Calf raise' },
      ],
    }),

  'coach-chat': () => ({
    system: coachChatPrompt.renderSystem({
      goal: Goal.RECOMPOSITION,
      experienceLevel: GymExperience.BEGINNER,
      currentWeightKg: 82.5,
      heightCm: 175,
      targetCalories: 2100,
      targetProteinG: 160,
      trainingDaysPerWeek: 5,
    }),
    prompt: '(conversational - turns are supplied by the caller)',
    templateId: coachChatPrompt.id,
    templateVersion: coachChatPrompt.version,
  }),
};
