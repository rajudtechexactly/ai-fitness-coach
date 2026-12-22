import type { Embeddings } from '@langchain/core/embeddings';
import { env } from '../../config/env.js';
import { logger } from '../../lib/logger.js';
import { LlmError } from '../../lib/errors.js';
import type { EmbeddingProvider } from './embedding-provider.interface.js';

export type { EmbeddingProvider } from './embedding-provider.interface.js';

/**
 * The dimension of the `embedding vector(768)` column.
 *
 * Embeddings from different models are NOT comparable, and a dimension mismatch
 * is the loudest, easiest-to-catch form of that problem - so we assert on it at
 * startup rather than discovering silently-meaningless similarity scores later.
 * Changing this requires a migration AND re-embedding the whole corpus.
 */
export const EMBEDDING_DIMENSIONS = 768;

/** Models known to produce 768 dimensions. */
const KNOWN_768_MODELS = ['nomic-embed-text', 'text-embedding-004', 'embed-english-v3.0'];

async function createEmbeddings(): Promise<{ embeddings: Embeddings; model: string }> {
  const model = env.EMBEDDING_MODEL;
  switch (env.EMBEDDING_PROVIDER) {
    case 'ollama': {
      const { OllamaEmbeddings } = await import('@langchain/ollama');
      return {
        embeddings: new OllamaEmbeddings({ model, baseUrl: env.OLLAMA_BASE_URL }),
        model,
      };
    }
    case 'gemini': {
      const { GoogleGenerativeAIEmbeddings } = await import('@langchain/google-genai');
      return {
        embeddings: new GoogleGenerativeAIEmbeddings({ apiKey: env.GEMINI_API_KEY, model }),
        model,
      };
    }
    case 'openai': {
      const { OpenAIEmbeddings } = await import('@langchain/openai');
      return {
        embeddings: new OpenAIEmbeddings({ apiKey: env.OPENAI_API_KEY, model }),
        model,
      };
    }
    default: {
      const never: never = env.EMBEDDING_PROVIDER;
      throw new Error(`Unsupported EMBEDDING_PROVIDER: ${String(never)}`);
    }
  }
}

function toEmbeddingError(err: unknown): LlmError {
  const raw = err instanceof Error ? err.message : String(err);
  if (/quota|RESOURCE_EXHAUSTED|rate limit|429/i.test(raw)) {
    return new LlmError('Embedding provider quota exceeded. Please try again shortly.');
  }
  if (/abort|timeout/i.test(raw)) {
    return new LlmError('Embedding provider timed out. Please try again.');
  }
  return new LlmError('Embedding provider is temporarily unavailable.');
}

class LangchainEmbeddingProvider implements EmbeddingProvider {
  readonly dimensions = EMBEDDING_DIMENSIONS;

  constructor(
    private readonly embeddings: Embeddings,
    public readonly name: string,
    public readonly model: string,
  ) {}

  async embedQuery(text: string): Promise<number[]> {
    const start = Date.now();
    try {
      const vector = await this.embeddings.embedQuery(text);
      this.assertDimensions(vector);
      logger.debug(
        { embedding: { provider: this.name, model: this.model, latencyMs: Date.now() - start } },
        'Embedded query',
      );
      return vector;
    } catch (err) {
      logger.error({ err, provider: this.name, model: this.model }, 'Embedding failed');
      throw err instanceof LlmError ? err : toEmbeddingError(err);
    }
  }

  async embedDocuments(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];
    const start = Date.now();
    try {
      const vectors = await this.embeddings.embedDocuments(texts);
      vectors.forEach((v) => this.assertDimensions(v));
      logger.info(
        {
          embedding: {
            provider: this.name,
            model: this.model,
            count: texts.length,
            latencyMs: Date.now() - start,
          },
        },
        'Embedded documents',
      );
      return vectors;
    } catch (err) {
      logger.error({ err, provider: this.name, model: this.model }, 'Batch embedding failed');
      throw err instanceof LlmError ? err : toEmbeddingError(err);
    }
  }

  /**
   * A wrong-dimension vector cannot be stored (Postgres rejects it), but a
   * clear error here beats a raw driver error from deep inside a bulk insert.
   */
  private assertDimensions(vector: number[]): void {
    if (vector.length !== EMBEDDING_DIMENSIONS) {
      throw new LlmError(
        `Embedding model "${this.model}" returned ${vector.length} dimensions, ` +
          `but the knowledge_chunks.embedding column is vector(${EMBEDDING_DIMENSIONS}). ` +
          'Use a 768-dimension model, or migrate the column and re-embed everything.',
      );
    }
  }
}

let cached: EmbeddingProvider | null = null;

export async function getEmbeddingProvider(): Promise<EmbeddingProvider> {
  if (cached) return cached;
  const { embeddings, model } = await createEmbeddings();
  cached = new LangchainEmbeddingProvider(embeddings, env.EMBEDDING_PROVIDER, model);
  if (!KNOWN_768_MODELS.some((m) => model.includes(m))) {
    // Not fatal - the dimension assertion above is the real guard - but worth
    // flagging, since an unexpected model usually means a misconfiguration.
    logger.warn(
      { model },
      `Embedding model "${model}" is not a known 768-dimension model; verify it matches the column.`,
    );
  }
  return cached;
}

export function isEmbeddingProviderConfigured(): boolean {
  switch (env.EMBEDDING_PROVIDER) {
    case 'ollama':
      return Boolean(env.OLLAMA_BASE_URL);
    case 'gemini':
      return Boolean(env.GEMINI_API_KEY);
    case 'openai':
      return Boolean(env.OPENAI_API_KEY);
    default:
      return false;
  }
}
