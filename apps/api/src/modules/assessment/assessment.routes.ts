import { Router } from 'express';
import { asyncHandler } from '../../middleware/async-handler.js';
import { requireAuth } from '../../middleware/require-auth.js';
import { computeAssessment, getAssessment } from './assessment.controller.js';

export const assessmentRouter = Router();

assessmentRouter.use(requireAuth);

assessmentRouter.post('/', asyncHandler(computeAssessment));
assessmentRouter.get('/', asyncHandler(getAssessment));
