import type { LlmProvider } from '../provider/llm-provider.interface.js';
import type { StructuredPromptTemplate } from './template.js';
import { weeklyReviewPrompt } from './templates/weekly-review.prompt.js';
import { dietExplanationPrompt } from './templates/diet-explanation.prompt.js';
import { workoutExplanationPrompt } from './templates/workout-explanation.prompt.js';
import { coachChatPrompt } from './templates/coach-chat.prompt.js';
import { conversationSummaryPrompt } from './templates/conversation-summary.prompt.js';
import { focusNotePrompt } from './templates/focus-note.prompt.js';

export * from './template.js';
export * from './format.js';
export { COACH_PERSONA } from './persona.js';
export * from './templates/weekly-review.prompt.js';
export * from './templates/diet-explanation.prompt.js';
export * from './templates/workout-explanation.prompt.js';
export * from './templates/coach-chat.prompt.js';
export * from './templates/conversation-summary.prompt.js';
export * from './templates/focus-note.prompt.js';
export * from './knowledge-context.js';

/**
 * Registry of every prompt in the app. Exists so tests can assert
 * cross-cutting invariants (unique ids, persona applied, ASCII-only) over the
 * whole set - a new template is covered the moment it is registered here.
 */
export const PROMPT_REGISTRY = {
  weeklyReview: weeklyReviewPrompt,
  dietExplanation: dietExplanationPrompt,
  workoutExplanation: workoutExplanationPrompt,
  coachChat: coachChatPrompt,
  conversationSummary: conversationSummaryPrompt,
  focusNote: focusNotePrompt,
} as const;

/**
 * Render a template and run it through the provider in one step. Keeps the
 * prompt and its output schema bound together at the call site - callers
 * cannot accidentally pair one template with another template's schema.
 */
export async function runStructuredPrompt<TInput, TOutput>(
  provider: LlmProvider,
  template: StructuredPromptTemplate<TInput, TOutput>,
  input: TInput,
): Promise<TOutput> {
  const rendered = template.render(input);
  return provider.generateStructured<TOutput>({
    system: rendered.system,
    prompt: rendered.prompt,
    schema: template.outputSchema,
  });
}
