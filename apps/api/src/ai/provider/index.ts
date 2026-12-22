import { env } from '../../config/env.js';
import { createChatModel, structuredOutputMethodFor } from './model-factory.js';
import { LangchainProvider } from './langchain-provider.js';
import type { LlmProvider } from './llm-provider.interface.js';

export type { LlmProvider, ChatMessage } from './llm-provider.interface.js';

let cached: LlmProvider | null = null;

/** Lazily build and cache the configured provider. */
export async function getLlmProvider(): Promise<LlmProvider> {
  if (cached) return cached;
  const model = await createChatModel();
  cached = new LangchainProvider(
    model,
    env.LLM_PROVIDER,
    env.LLM_MODEL,
    structuredOutputMethodFor(env.LLM_PROVIDER),
  );
  return cached;
}

/** Whether the configured provider has the credentials it needs (no call made). */
export function isProviderConfigured(): boolean {
  switch (env.LLM_PROVIDER) {
    case 'gemini':
      return Boolean(env.GEMINI_API_KEY);
    case 'openai':
      return Boolean(env.OPENAI_API_KEY);
    case 'claude':
      return Boolean(env.ANTHROPIC_API_KEY);
    case 'ollama':
      return Boolean(env.OLLAMA_BASE_URL);
    default:
      return false;
  }
}
