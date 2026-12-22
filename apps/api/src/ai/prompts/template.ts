import type { ZodType } from 'zod';

/**
 * The prompt-template primitive.
 *
 * A template is a PURE function from typed input to a rendered prompt. We
 * deliberately do NOT use LangChain's PromptTemplate: its `{var}` substitution
 * is untyped, fails at runtime, and collides with JSON braces in our prompts.
 * A typed render function gives compile-time safety, real conditionals, and
 * unit tests that need no LLM and no LangChain.
 *
 * Every template is versioned. Rendered prompts carry their id+version so any
 * persisted AI output can be traced back to the exact prompt that produced it.
 */

export interface RenderedPrompt {
  system: string;
  prompt: string;
  templateId: string;
  templateVersion: number;
}

/** A template whose response must match a schema (report/plan generation). */
export interface StructuredPromptTemplate<TInput, TOutput> {
  readonly id: string;
  readonly version: number;
  readonly description: string;
  /** The shape the model must return. Bound to the prompt, so they cannot drift apart. */
  readonly outputSchema: ZodType<TOutput>;
  render(input: TInput): RenderedPrompt;
}

/** A template that only builds a system prompt (conversational coach). */
export interface SystemPromptTemplate<TInput> {
  readonly id: string;
  readonly version: number;
  readonly description: string;
  renderSystem(input: TInput): string;
}

/**
 * Force text to ASCII.
 *
 * Project convention: user-facing text is ASCII only - smart quotes and
 * em-dashes already caused JSON mojibake once (M7). This runs on prompts AND on
 * model output, because a persona instruction is a request, not a guarantee:
 * llama3.2 returned a rupee glyph on the first live run despite being told not to.
 */
export function toAscii(text: string): string {
  return (
    text
      .replace(/[‘’‛]/g, "'")
      .replace(/[“”]/g, '"')
      .replace(/[–—]/g, '-')
      .replace(/…/g, '...')
      .replace(/ /g, ' ')
      // Currency: the app is rupee-denominated and models emit the glyph freely.
      .replace(/₹/g, 'Rs ')
      .replace(/€/g, 'EUR ')
      .replace(/£/g, 'GBP ')
      // Final net: anything still non-ASCII (emoji, stray glyphs) is dropped
      // rather than passed downstream to be mangled.
      .replace(/[^\x00-\x7F]/g, '')
      // Collapse any double space the substitutions introduced.
      .replace(/ {2,}/g, ' ')
  );
}

/** Trim each line and collapse runs of blank lines - keeps prompts token-lean. */
function tidy(text: string): string {
  return toAscii(text)
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

interface StructuredDefinition<TInput, TOutput> {
  id: string;
  version: number;
  description: string;
  outputSchema: ZodType<TOutput>;
  /** Task-specific rules, appended to the shared coach persona. */
  systemRules: string;
  buildPrompt(input: TInput): string;
}

/**
 * Build a structured template. The system prompt is always the shared persona
 * plus this task's rules, so guardrails can never be forgotten at a call site.
 */
export function defineStructuredPrompt<TInput, TOutput>(
  persona: string,
  def: StructuredDefinition<TInput, TOutput>,
): StructuredPromptTemplate<TInput, TOutput> {
  return {
    id: def.id,
    version: def.version,
    description: def.description,
    outputSchema: def.outputSchema,
    render(input: TInput): RenderedPrompt {
      return {
        system: tidy(`${persona}\n\n${def.systemRules}`),
        prompt: tidy(def.buildPrompt(input)),
        templateId: def.id,
        templateVersion: def.version,
      };
    },
  };
}

interface SystemDefinition<TInput> {
  id: string;
  version: number;
  description: string;
  systemRules: string;
  buildContext(input: TInput): string;
}

export function defineSystemPrompt<TInput>(
  persona: string,
  def: SystemDefinition<TInput>,
): SystemPromptTemplate<TInput> {
  return {
    id: def.id,
    version: def.version,
    description: def.description,
    renderSystem(input: TInput): string {
      return tidy(`${persona}\n\n${def.systemRules}\n\n${def.buildContext(input)}`);
    },
  };
}
