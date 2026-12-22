import { Router } from 'express';
import { asyncHandler } from '../../middleware/async-handler.js';
import { requireAuth } from '../../middleware/require-auth.js';
import { llmLimiter } from '../../middleware/rate-limit.js';
import {
  aiPing,
  aiStatus,
  askCoach,
  deleteConversation,
  getConversation,
  listConversations,
  listPrompts,
  listTools,
  previewPrompt,
  runTool,
} from './ai.controller.js';

export const aiRouter = Router();

aiRouter.use(requireAuth);

aiRouter.get('/status', aiStatus);
aiRouter.get('/prompts', listPrompts);
aiRouter.get('/prompts/:id/preview', previewPrompt);
aiRouter.get('/tools', listTools);
aiRouter.post('/tools/:name/run', asyncHandler(runTool));
// Every call below spends money at the provider, so these are capped per user.
aiRouter.post('/ping', llmLimiter, asyncHandler(aiPing));
aiRouter.post('/coach/ask', llmLimiter, asyncHandler(askCoach));
aiRouter.get('/coach/conversations', asyncHandler(listConversations));
aiRouter.get('/coach/conversations/:id', asyncHandler(getConversation));
aiRouter.delete('/coach/conversations/:id', asyncHandler(deleteConversation));
