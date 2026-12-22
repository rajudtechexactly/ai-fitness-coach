import type { ZodType } from 'zod';
import type { CoachTool, ToolContext } from '../tools/tool.js';

/**
 * The contract every part of the app depends on. Feature code and the AI coach
 * talk to this interface — never to a vendor SDK — so the provider is swappable
 * via one env var (LLM_PROVIDER). LangChain is an implementation detail behind it.
 */

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface GenerateStructuredArgs<T> {
  system: string;
  prompt: string;
  /** Zod schema; the response is validated/coerced to T. */
  schema: ZodType<T>;
}

export interface ChatArgs {
  system: string;
  messages: ChatMessage[];
}

export interface ChatResult {
  content: string;
}

export interface ChatWithToolsArgs extends ChatArgs {
  tools: ReadonlyArray<CoachTool<never>>;
  /** Server-supplied identity. Never sourced from the model. */
  toolContext: ToolContext;
  maxIterations?: number;
}

export interface ChatWithToolsResult extends ChatResult {
  toolsUsed: string[];
  iterations: number;
  hitLimit: boolean;
}

export interface LlmProvider {
  readonly name: string;
  readonly model: string;

  /** Deterministic, schema-validated output for plan/report generation. */
  generateStructured<T>(args: GenerateStructuredArgs<T>): Promise<T>;

  /** Conversational output, no tools. */
  chat(args: ChatArgs): Promise<ChatResult>;

  /**
   * Conversational output where the model may call read-only tools to fetch the
   * user's real data before answering. Bounded by maxIterations.
   */
  chatWithTools(args: ChatWithToolsArgs): Promise<ChatWithToolsResult>;
}
