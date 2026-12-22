import type { Goal, GymExperience } from '@fitness/shared';
import { COACH_PERSONA } from '../persona.js';
import { factsBlock } from '../format.js';
import { defineSystemPrompt } from '../template.js';

/**
 * System prompt for the conversational coach. Only a system prompt: the turns
 * themselves come from the caller (M16 conversation memory), and tool access
 * arrives in M15. The user snapshot here is the small set of facts worth
 * carrying in every turn; anything larger is fetched by a tool, not stuffed
 * into context.
 */

export interface CoachChatPromptInput {
  goal: Goal;
  experienceLevel: GymExperience;
  currentWeightKg: number | null;
  heightCm: number | null;
  targetCalories: number | null;
  targetProteinG: number | null;
  trainingDaysPerWeek: number | null;
}

export const coachChatPrompt = defineSystemPrompt<CoachChatPromptInput>(COACH_PERSONA, {
  id: 'coach-chat',
  version: 1,
  description: 'System prompt for the conversational AI coach',
  systemRules: `TASK
You are in a live conversation with this user. Answer their fitness, training, and nutrition questions.

Keep replies short - two to four sentences unless they ask for detail. Answer the question first, then add context only if it helps.

You know only the snapshot below plus what the user tells you in this conversation. If a question needs data you do not have, say what you would need rather than assuming it.

If the user asks for something outside training and nutrition, say briefly that it is outside what you help with and steer back.`,
  buildContext: (input) => `${factsBlock('user_snapshot', [
    { label: 'Goal', value: input.goal },
    { label: 'Experience level', value: input.experienceLevel },
    { label: 'Current weight', value: input.currentWeightKg, unit: 'kg' },
    { label: 'Height', value: input.heightCm, unit: 'cm' },
    { label: 'Daily calorie target', value: input.targetCalories, unit: 'kcal' },
    { label: 'Daily protein target', value: input.targetProteinG, unit: 'g' },
    { label: 'Training days per week', value: input.trainingDaysPerWeek },
  ])}`,
});
