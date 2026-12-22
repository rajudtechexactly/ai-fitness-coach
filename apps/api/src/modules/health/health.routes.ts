import { Router } from 'express';
import { asyncHandler } from '../../middleware/async-handler.js';
import { getHealth, getLive, getReady } from './health.controller.js';

export const healthRouter = Router();

healthRouter.get('/', asyncHandler(getHealth));
healthRouter.get('/live', getLive);
healthRouter.get('/ready', asyncHandler(getReady));
