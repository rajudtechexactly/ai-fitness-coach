import { z } from 'zod';
import type { Goal, GymExperience } from '@fitness/shared';
import { COACH_PERSONA } from '../persona.js';
import { factsBlock, listBlock } from '../format.js';
import { defineStructuredPrompt } from '../template.js';

/**
 * Explains a training split that `workout-generator` already produced.
 * The AI does not choose exercises, sets, or reps.
 */

export interface WorkoutSessionSummary {
  dayLabel: string;
  focus: string;
  exercises: string;
}

export interface WorkoutExplanationPromptInput {
  goal: Goal;
  experienceLevel: GymExperience;
  daysPerWeek: number;
  splitName: string;
  sessions: WorkoutSessionSummary[];
}

export const workoutExplanationOutputSchema = z.object({
  summary: z
    .string()
    .describe('2 to 3 sentences on why this split suits the user goal and experience'),
  sessionNotes: z
    .array(
      z.object({
        dayLabel: z.string().describe('Must exactly match a day label from the facts'),
        why: z.string().describe('One sentence on what this session trains and why it is placed here'),
      }),
    )
    .describe('One note per session, in the same order as the facts'),
  progressionTip: z
    .string()
    .describe('One paragraph on how to progress week to week at this experience level'),
  formReminder: z
    .string()
    .describe('One short reminder on technique and training safely'),
});

export type WorkoutExplanationPromptOutput = z.infer<typeof workoutExplanationOutputSchema>;

export const workoutExplanationPrompt = defineStructuredPrompt<
  WorkoutExplanationPromptInput,
  WorkoutExplanationPromptOutput
>(COACH_PERSONA, {
  id: 'workout-explanation',
  version: 1,
  description: 'Explains an already-generated weekly training split',
  outputSchema: workoutExplanationOutputSchema,
  systemRules: `TASK
Explain a training plan that has already been generated for this user. Do not redesign it.

Never add, remove, or substitute an exercise, and never change sets or reps. Explain what is there.

Cover why the sessions are ordered and grouped as they are, and how recovery fits between them. Keep it grounded for a gym beginner: progressive overload means adding a little weight or a rep when the current one gets manageable with good form.

The form reminder must be general technique guidance, not medical advice.`,
  buildPrompt: (input) => `${factsBlock('plan_facts', [
    { label: 'Goal', value: input.goal },
    { label: 'Experience level', value: input.experienceLevel },
    { label: 'Training days per week', value: input.daysPerWeek },
    { label: 'Split', value: input.splitName },
  ])}

${listBlock(
  'sessions',
  input.sessions.map((s) => `${s.dayLabel} (${s.focus}): ${s.exercises}`),
)}

Explain this training plan.`,
});
