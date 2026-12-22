import { Router } from 'express';
import { asyncHandler } from '../../middleware/async-handler.js';
import { requireAuth } from '../../middleware/require-auth.js';
import { generationLimiter } from '../../middleware/rate-limit.js';
import { generateReview, getReview, getReviewHistory } from './review.controller.js';

export const reviewRouter = Router();

reviewRouter.use(requireAuth);

// AI-generated narrative: costs a provider call per request.
reviewRouter.post('/', generationLimiter, asyncHandler(generateReview));
reviewRouter.get('/history', asyncHandler(getReviewHistory));
reviewRouter.get('/', asyncHandler(getReview));
