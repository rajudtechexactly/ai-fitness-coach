import { Router } from 'express';
import { asyncHandler } from '../../middleware/async-handler.js';
import { requireAuth } from '../../middleware/require-auth.js';
import { generationLimiter } from '../../middleware/rate-limit.js';
import { generateDiet, getDiet } from './diet.controller.js';

export const dietRouter = Router();

dietRouter.use(requireAuth);

dietRouter.post('/', generationLimiter, asyncHandler(generateDiet));
dietRouter.get('/', asyncHandler(getDiet));
