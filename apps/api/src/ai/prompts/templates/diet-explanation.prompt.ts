import { z } from 'zod';
import type { Goal } from '@fitness/shared';
import { COACH_PERSONA } from '../persona.js';
import { factsBlock, listBlock } from '../format.js';
import { defineStructuredPrompt } from '../template.js';

/**
 * Explains a diet plan the deterministic `diet-composer` already built.
 * The AI never chooses foods or macros here - it only makes the existing plan
 * understandable and easier to stick to.
 */

export interface DietMealSummary {
  name: string;
  items: string;
  calories: number;
  proteinG: number;
}

export interface DietExplanationPromptInput {
  goal: Goal;
  targetCalories: number;
  targetProteinG: number;
  targetCarbsG: number;
  targetFatG: number;
  planCalories: number;
  planProteinG: number;
  estimatedDailyCostInr: number | null;
  meals: DietMealSummary[];
}

export const dietExplanationOutputSchema = z.object({
  summary: z
    .string()
    .describe('2 to 3 sentences on how this day of eating serves the user goal'),
  mealNotes: z
    .array(
      z.object({
        mealName: z.string().describe('Must exactly match a meal name from the facts'),
        why: z.string().describe('One sentence on the job this meal does'),
      }),
    )
    .describe('One note per meal, in the same order as the facts'),
  adherenceTips: z
    .array(z.string())
    .min(2)
    .max(3)
    .describe('Practical tips for sticking to this plan on a busy workday'),
});

export type DietExplanationPromptOutput = z.infer<typeof dietExplanationOutputSchema>;

export const dietExplanationPrompt = defineStructuredPrompt<
  DietExplanationPromptInput,
  DietExplanationPromptOutput
>(COACH_PERSONA, {
  id: 'diet-explanation',
  version: 1,
  description: 'Explains an already-composed daily diet plan to the user',
  outputSchema: dietExplanationOutputSchema,
  systemRules: `TASK
Explain a diet plan that has already been calculated for this user. Do not redesign it.

Never suggest replacing a meal, changing a portion, or adding a food. Do not propose supplements. If the plan lands slightly under or over a target, that is intentional rounding - do not flag it as an error.

Explain the purpose of each meal in practical terms: protein for muscle retention, carbs around training for energy, fibre and volume for fullness. Keep the food framing familiar and affordable.

Adherence tips must be logistical - prepping, timing, eating out, hunger management - not changes to the food itself.`,
  buildPrompt: (input) => `${factsBlock('targets', [
    { label: 'Goal', value: input.goal },
    { label: 'Target calories', value: input.targetCalories, unit: 'kcal' },
    { label: 'Target protein', value: input.targetProteinG, unit: 'g' },
    { label: 'Target carbs', value: input.targetCarbsG, unit: 'g' },
    { label: 'Target fat', value: input.targetFatG, unit: 'g' },
  ])}

${factsBlock('plan_totals', [
  { label: 'Plan calories', value: input.planCalories, unit: 'kcal' },
  { label: 'Plan protein', value: input.planProteinG, unit: 'g' },
  { label: 'Estimated daily cost', value: input.estimatedDailyCostInr, unit: 'INR' },
])}

${listBlock(
  'meals',
  input.meals.map(
    (m) => `${m.name}: ${m.items} (${m.calories} kcal, ${m.proteinG} g protein)`,
  ),
)}

Explain this plan.`,
});
