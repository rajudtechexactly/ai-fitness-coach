import { Router } from 'express';
import { asyncHandler } from '../../middleware/async-handler.js';
import { requireAuth } from '../../middleware/require-auth.js';
import { generationLimiter } from '../../middleware/rate-limit.js';
import { getRecommendations } from './recommendation.controller.js';

export const recommendationRouter = Router();

recommendationRouter.use(requireAuth);
// Runs an embedding + focus-note generation per call.
recommendationRouter.get('/', generationLimiter, asyncHandler(getRecommendations));
