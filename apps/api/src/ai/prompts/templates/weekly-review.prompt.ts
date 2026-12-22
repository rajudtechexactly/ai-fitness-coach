import { z } from 'zod';
import type { Goal } from '@fitness/shared';
import type { Recommendation } from '@fitness/shared';
import { COACH_PERSONA } from '../persona.js';
import { factsBlock } from '../format.js';
import { defineStructuredPrompt } from '../template.js';

/**
 * Weekly review narrative. This is the AI counterpart to the rule-based
 * `weekly-coach.ts` - it consumes the SAME already-computed WeekStats and
 * produces only text, so swapping it in (M19) never touches the numbers.
 */

export interface WeeklyReviewPromptInput {
  goal: Goal;
  proteinTargetG: number | null;
  weekStartDate: string;
  weekEndDate: string;
  daysCheckedIn: number;
  workoutsCompleted: number;
  workoutConsistencyPct: number | null;
  weightChangeKg: number | null;
  avgProteinG: number | null;
  avgSleepHours: number | null;
}

export const weeklyReviewOutputSchema = z.object({
  reportText: z
    .string()
    .describe(
      'A 3 to 5 sentence review of the week, written directly to the user. Interpret the facts; do not list them.',
    ),
  recommendations: z
    .array(
      z.object({
        title: z.string().describe('A short action label, at most 6 words'),
        detail: z.string().describe('One or two sentences on exactly what to do next week'),
        tone: z
          .enum(['positive', 'improve', 'neutral'])
          .describe(
            'positive = reinforce something already working; improve = something to fix; neutral = informational',
          ),
      }),
    )
    .min(2)
    .max(4)
    .describe('Two to four prioritised recommendations, most important first'),
});

export type WeeklyReviewPromptOutput = z.infer<typeof weeklyReviewOutputSchema>;

// Compile-time proof the AI output stays compatible with the existing DTO,
// so the rule-based and AI coaches remain interchangeable.
type _AssertCompatible = WeeklyReviewPromptOutput['recommendations'][number] extends Recommendation
  ? true
  : never;

export const weeklyReviewPrompt = defineStructuredPrompt<
  WeeklyReviewPromptInput,
  WeeklyReviewPromptOutput
>(COACH_PERSONA, {
  id: 'weekly-review',
  version: 1,
  description: "Narrative + recommendations for a user's weekly progress review",
  outputSchema: weeklyReviewOutputSchema,
  systemRules: `TASK
Write this user's weekly review.

Cover, in this order of importance: training consistency, weight trend against their goal, protein intake against target, then sleep. Skip anything that is not recorded rather than mentioning its absence repeatedly.

Weight moves for many reasons in a single week - water, salt, and food timing included. Do not over-read one week of weight change.

Recommendations must be specific and doable next week. Prefer "add a bowl of dal at lunch" over "eat more protein". Include at least one positive recommendation whenever the facts support one.`,
  buildPrompt: (input) => `${factsBlock('week_facts', [
    { label: 'Week', value: `${input.weekStartDate} to ${input.weekEndDate}` },
    { label: 'Goal', value: input.goal },
    { label: 'Days checked in', value: `${input.daysCheckedIn} of 7` },
    { label: 'Workouts completed', value: input.workoutsCompleted },
    { label: 'Workout consistency', value: input.workoutConsistencyPct, unit: '%' },
    { label: 'Weight change over the week', value: input.weightChangeKg, unit: 'kg' },
    { label: 'Average daily protein', value: input.avgProteinG, unit: 'g' },
    { label: 'Daily protein target', value: input.proteinTargetG, unit: 'g' },
    { label: 'Average sleep', value: input.avgSleepHours, unit: 'h' },
  ])}

Write the review and the recommendations.`,
});
