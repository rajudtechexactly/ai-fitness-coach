import { Router } from 'express';
import { healthRouter } from './modules/health/health.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { profileRouter } from './modules/profile/profile.routes.js';
import { assessmentRouter } from './modules/assessment/assessment.routes.js';
import { workoutRouter } from './modules/workout/workout.routes.js';
import { dietRouter } from './modules/diet/diet.routes.js';
import { checkinRouter } from './modules/checkin/checkin.routes.js';
import { progressRouter } from './modules/progress/progress.routes.js';
import { reviewRouter } from './modules/review/review.routes.js';
import { aiRouter } from './modules/ai/ai.routes.js';
import { knowledgeRouter } from './modules/knowledge/knowledge.routes.js';
import { recommendationRouter } from './modules/recommendation/recommendation.routes.js';

/**
 * API v1 router aggregator. Each milestone mounts its module router here:
 *   auth (M5), profile (M6), assessment (M7), workout (M8), diet (M9), ...
 */
export const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/profile', profileRouter);
apiRouter.use('/assessment', assessmentRouter);
apiRouter.use('/workout', workoutRouter);
apiRouter.use('/diet', dietRouter);
apiRouter.use('/checkin', checkinRouter);
apiRouter.use('/progress', progressRouter);
apiRouter.use('/review', reviewRouter);
apiRouter.use('/knowledge', knowledgeRouter);
apiRouter.use('/recommendations', recommendationRouter);
apiRouter.use('/ai', aiRouter);
