import type { RequestHandler } from 'express';
import { z } from 'zod';
import { isProduction } from '../../config/env.js';
import { NotFoundError } from '../../lib/errors.js';
import { knowledgeService } from './knowledge.service.js';
import { KNOWLEDGE_CORPUS } from './knowledge-corpus.js';

/** Corpus size and which embedding model produced it. */
export const knowledgeStats: RequestHandler = async (_req, res) => {
  res.status(200).json(await knowledgeService.stats());
};

const searchSchema = z.object({
  query: z.string().min(1).max(500),
  topK: z.number().int().min(1).max(10).optional(),
  minSimilarity: z.number().min(0).max(1).optional(),
  category: z
    .enum([
      'TRAINING',
      'NUTRITION',
      'RECOVERY',
      'SUPPLEMENTATION',
      'INJURY_PREVENTION',
      'MYTH_BUSTING',
    ])
    .optional(),
});

/**
 * Direct retrieval, exposed so relevance can be inspected without going through
 * the coach. Read-only over curated public knowledge, so it carries no
 * user-specific data - but it still requires auth, since embedding calls cost money.
 */
export const searchKnowledge: RequestHandler = async (req, res) => {
  const input = searchSchema.parse(req.body);
  const results = await knowledgeService.search(input.query, {
    topK: input.topK,
    minSimilarity: input.minSimilarity,
    category: input.category,
  });
  res.status(200).json({ query: input.query, matches: results.length, results });
};

/**
 * Re-embed and replace the corpus. Development only: ingestion is an operator
 * action, and a user-writable knowledge base would not be trustworthy knowledge.
 */
export const ingestKnowledge: RequestHandler = async (_req, res) => {
  if (isProduction) throw new NotFoundError('Not found');
  const result = await knowledgeService.ingest(KNOWLEDGE_CORPUS);
  res.status(200).json(result);
};
