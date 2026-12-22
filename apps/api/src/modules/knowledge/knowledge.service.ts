import type { KnowledgeCategory } from '@prisma/client';
import { logger } from '../../lib/logger.js';
import { ConflictError } from '../../lib/errors.js';
import { getEmbeddingProvider, isEmbeddingProviderConfigured } from '../../ai/embeddings/index.js';
import { env } from '../../config/env.js';
import {
  knowledgeRepository,
  type KnowledgeChunkInput,
  type RetrievedChunk,
} from './knowledge.repository.js';

/** Retrieval defaults, tuned in M18 once there is a real corpus to measure against. */
export const DEFAULT_TOP_K = 4;

/**
 * Absolute relevance floor.
 *
 * MEASURED with nomic-embed-text, not guessed. Re-measured in M18 on the full
 * 40-chunk corpus:
 *   off-topic queries (plumbing, geography, films)  0.35 - 0.46
 *   correct top hits                                0.62 - 0.83
 *
 * On the 12-chunk starter corpus these ranges OVERLAPPED (correct hits fell to
 * 0.577 while in-domain noise reached 0.64), which is why no single threshold
 * worked then. Growing the corpus fixed most of it: "should I take creatine"
 * went 0.577 -> 0.716 once a dedicated creatine chunk existed. The lesson is
 * that weak retrieval scores usually mean a GAP IN THE CORPUS, not a bad
 * threshold - reach for better coverage before tuning this number.
 *
 * 0.55 sits in the current gap with margin on both sides. Overlap can still
 * recur for questions the corpus does not cover, so two further layers back it
 * up: RELATIVE_DROPOFF below, and the prompt instruction (M18) telling the model
 * to ignore retrieved context that does not answer the question.
 * Re-measure whenever the corpus grows or the embedding model changes.
 */
export const DEFAULT_MIN_SIMILARITY = 0.55;

/**
 * Keep only chunks scoring within this much of the best match.
 *
 * A query either has a clearly-best answer or it does not. When the top hit is
 * strong, trailing chunks are usually noise; this drops them without needing an
 * absolute cutoff that the data above shows cannot exist.
 */
export const RELATIVE_DROPOFF = 0.08;

/**
 * Apply the relative cutoff. Pure and exported so the ranking rule is unit
 * tested rather than only observed through a live embedding call.
 */
export function applyRelativeDropoff<T extends { similarity: number }>(
  results: T[],
  dropoff: number = RELATIVE_DROPOFF,
): T[] {
  const top = results[0];
  if (!top) return [];
  return results.filter((r) => top.similarity - r.similarity <= dropoff);
}

export const knowledgeService = {
  /**
   * Embed and store a curated corpus, replacing whatever is there.
   * Ingestion is an admin/seed operation, never user-driven - users cannot add
   * to the knowledge base, which is what makes it trustworthy.
   */
  async ingest(chunks: KnowledgeChunkInput[]): Promise<{ ingested: number; model: string }> {
    if (!isEmbeddingProviderConfigured()) {
      throw new ConflictError(
        `Embedding provider "${env.EMBEDDING_PROVIDER}" is not configured. Check .env.`,
      );
    }
    if (chunks.length === 0) throw new ConflictError('No chunks supplied to ingest.');

    const provider = await getEmbeddingProvider();
    // Embed the title alongside the content: a heading like "Protein timing"
    // carries signal the body may only imply.
    const texts = chunks.map((c) => `${c.title}\n\n${c.content}`);
    const embeddings = await provider.embedDocuments(texts);

    const withEmbeddings = chunks.map((chunk, i) => ({ ...chunk, embedding: embeddings[i]! }));
    const ingested = await knowledgeRepository.replaceAll(withEmbeddings, provider.model);

    logger.info({ ingested, model: provider.model }, 'Knowledge base ingested');
    return { ingested, model: provider.model };
  },

  /**
   * Retrieve relevant knowledge for a query. Returns [] when nothing clears the
   * similarity threshold - callers must treat that as "no context", not as an error.
   */
  async search(
    query: string,
    options: { topK?: number; minSimilarity?: number; category?: KnowledgeCategory } = {},
  ): Promise<RetrievedChunk[]> {
    if (!isEmbeddingProviderConfigured()) {
      throw new ConflictError(
        `Embedding provider "${env.EMBEDDING_PROVIDER}" is not configured. Check .env.`,
      );
    }
    const trimmed = query.trim();
    if (!trimmed) return [];

    const provider = await getEmbeddingProvider();
    const queryEmbedding = await provider.embedQuery(trimmed);

    const candidates = await knowledgeRepository.search(
      queryEmbedding,
      options.topK ?? DEFAULT_TOP_K,
      options.minSimilarity ?? DEFAULT_MIN_SIMILARITY,
      options.category,
    );
    const results = applyRelativeDropoff(candidates);

    logger.debug(
      {
        query: trimmed.slice(0, 80),
        candidates: candidates.length,
        kept: results.length,
        topScore: results[0]?.similarity,
      },
      'Knowledge search',
    );
    return results;
  },

  async stats() {
    return knowledgeRepository.stats();
  },
};
