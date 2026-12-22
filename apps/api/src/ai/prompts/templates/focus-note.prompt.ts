import { z } from 'zod';
import type { Goal } from '@fitness/shared';
import { COACH_PERSONA } from '../persona.js';
import { factsBlock, listBlock } from '../format.js';
import { defineStructuredPrompt } from '../template.js';

/**
 * Writes the short "what to focus on" note that sits above the recommendations.
 *
 * The recommendations themselves are produced by deterministic detectors and are
 * NOT written here - the model only frames what code already decided. It cannot
 * add, drop, or reprioritise an item.
 */

export interface FocusNotePromptInput {
  goal: Goal;
  windowDays: number;
  daysLogged: number;
  signals: Array<{ title: string; detail: string }>;
}

export const focusNoteOutputSchema = z.object({
  note: z
    .string()
    .describe(
      'Two or three encouraging sentences telling the user what to focus on, in plain English',
    ),
});

export type FocusNotePromptOutput = z.infer<typeof focusNoteOutputSchema>;

export const focusNotePrompt = defineStructuredPrompt<FocusNotePromptInput, FocusNotePromptOutput>(
  COACH_PERSONA,
  {
    id: 'focus-note',
    version: 1,
    description: 'Short framing note above the deterministic recommendation list',
    outputSchema: focusNoteOutputSchema,
    systemRules: `TASK
Write a short note telling this user what to focus on. The specific recommendations are listed below and are shown to them separately - your job is only to frame them.

Do NOT invent new advice, add recommendations that are not listed, or change which one matters most. The first item listed is the priority.

Two or three sentences. Lead with what matters most, acknowledge anything going well, and keep it warm without being falsely upbeat. Do not repeat the recommendation list back to them verbatim.

Use only the numbers that appear below, and do not calculate any new ones.`,
    buildPrompt: (input) => `${factsBlock('context', [
      { label: 'Goal', value: input.goal },
      { label: 'Window', value: input.windowDays, unit: 'days' },
      { label: 'Days logged', value: input.daysLogged },
    ])}

${listBlock(
  'recommendations_in_priority_order',
  input.signals.map((s) => `${s.title}: ${s.detail}`),
)}

Write the focus note.`,
  },
);
