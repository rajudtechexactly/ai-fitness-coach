import { Router } from 'express';
import { asyncHandler } from '../../middleware/async-handler.js';
import { requireAuth } from '../../middleware/require-auth.js';
import { llmLimiter } from '../../middleware/rate-limit.js';
import { ingestKnowledge, knowledgeStats, searchKnowledge } from './knowledge.controller.js';

export const knowledgeRouter = Router();

knowledgeRouter.use(requireAuth);

knowledgeRouter.get('/stats', asyncHandler(knowledgeStats));
// Retrieval costs an embedding call per query.
knowledgeRouter.post('/search', llmLimiter, asyncHandler(searchKnowledge));
knowledgeRouter.post('/ingest', llmLimiter, asyncHandler(ingestKnowledge));
