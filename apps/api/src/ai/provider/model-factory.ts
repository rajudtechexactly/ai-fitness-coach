import type { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { env } from '../../config/env.js';

/**
 * How a provider should be asked for schema-conforming output.
 *
 * LangChain defaults to 'functionCalling', which hosted models handle well. A
 * small local model does NOT: llama3.2:3b managed a two-field schema but failed
 * the nested weekly-review schema with "No tool calls found in the response".
 * Ollama supports native JSON-schema constrained decoding, which cannot produce
 * malformed output at all, so it gets 'jsonSchema'.
 */
export type StructuredOutputMethod = 'functionCalling' | 'jsonSchema';

export function structuredOutputMethodFor(
  provider: typeof env.LLM_PROVIDER,
): StructuredOutputMethod {
  return provider === 'ollama' ? 'jsonSchema' : 'functionCalling';
}

/**
 * Builds a LangChain chat model from environment config. This is the ONLY place
 * that knows about specific vendor SDKs. Adding a provider = one case here.
 * Uses dynamic imports so we only load the SDK for the configured provider.
 */
export async function createChatModel(): Promise<BaseChatModel> {
  switch (env.LLM_PROVIDER) {
    case 'gemini': {
      const { ChatGoogleGenerativeAI } = await import('@langchain/google-genai');
      return new ChatGoogleGenerativeAI({
        apiKey: env.GEMINI_API_KEY,
        model: env.LLM_MODEL,
        temperature: 0.4,
        maxRetries: 2,
      });
    }
    case 'openai': {
      const { ChatOpenAI } = await import('@langchain/openai');
      return new ChatOpenAI({
        apiKey: env.OPENAI_API_KEY,
        model: env.LLM_MODEL,
        temperature: 0.4,
        maxRetries: 2,
      });
    }
    case 'claude': {
      const { ChatAnthropic } = await import('@langchain/anthropic');
      return new ChatAnthropic({
        apiKey: env.ANTHROPIC_API_KEY,
        model: env.LLM_MODEL,
        temperature: 0.4,
        maxRetries: 2,
      });
    }
    case 'ollama': {
      const { ChatOllama } = await import('@langchain/ollama');
      return new ChatOllama({
        baseUrl: env.OLLAMA_BASE_URL,
        model: env.LLM_MODEL,
        temperature: 0.4,
        maxRetries: 2,
      });
    }
    default: {
      // Exhaustiveness guard — env validation should prevent reaching here.
      const never: never = env.LLM_PROVIDER;
      throw new Error(`Unsupported LLM_PROVIDER: ${String(never)}`);
    }
  }
}
