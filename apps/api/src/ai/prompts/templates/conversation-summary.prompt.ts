import { z } from 'zod';
import { COACH_PERSONA } from '../persona.js';
import { defineStructuredPrompt } from '../template.js';

/**
 * Compresses older conversation turns into a rolling summary (M16).
 *
 * The summary is what survives when raw turns age out of the replay window, so
 * it must preserve durable facts the user stated - an injury, a schedule
 * constraint, a food they cannot eat - rather than pleasantries.
 */

export interface ConversationSummaryPromptInput {
  /** Existing summary being extended, if this is not the first compression. */
  previousSummary: string | null;
  /** Older turns to fold in, oldest first. */
  transcript: Array<{ role: 'USER' | 'ASSISTANT'; content: string }>;
}

export const conversationSummaryOutputSchema = z.object({
  summary: z
    .string()
    .describe(
      'A compact third-person summary of the conversation so far, at most 200 words, preserving durable facts and open questions',
    ),
});

export type ConversationSummaryPromptOutput = z.infer<typeof conversationSummaryOutputSchema>;

export const conversationSummaryPrompt = defineStructuredPrompt<
  ConversationSummaryPromptInput,
  ConversationSummaryPromptOutput
>(COACH_PERSONA, {
  id: 'conversation-summary',
  version: 1,
  description: 'Compresses older coach conversation turns into a rolling summary',
  outputSchema: conversationSummaryOutputSchema,
  systemRules: `TASK
Summarise a coaching conversation so it can be remembered after the raw turns are dropped.

Write in the third person about "the user". Keep it under 200 words.

PRESERVE, because these change how you coach them later:
- constraints they stated: injuries, pain, allergies, foods they will not eat, equipment they lack, schedule limits
- preferences and dislikes they expressed
- goals or targets they mentioned that differ from their profile
- advice you already gave, so you stay consistent
- questions left unanswered

DROP: greetings, small talk, and anything already stored in their profile, plans, or check-ins - that data is re-read fresh each turn and does not belong in a summary.

Do not carry over specific numbers unless the user themselves stated them. Never invent detail that is not in the transcript. If the transcript contains nothing durable, say so briefly.`,
  buildPrompt: (input) => {
    const previous = input.previousSummary
      ? `<previous_summary>\n${input.previousSummary}\n</previous_summary>\n\n`
      : '';
    const turns = input.transcript
      .map((m) => `${m.role === 'USER' ? 'User' : 'Coach'}: ${m.content}`)
      .join('\n');
    return `${previous}<transcript>\n${turns}\n</transcript>

Produce the updated summary, incorporating the previous summary if one is present.`;
  },
});
