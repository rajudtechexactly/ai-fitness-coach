import { Router } from 'express';
import { asyncHandler } from '../../middleware/async-handler.js';
import { requireAuth } from '../../middleware/require-auth.js';
import { getCheckin, getHistory, upsertCheckin } from './checkin.controller.js';

export const checkinRouter = Router();

checkinRouter.use(requireAuth);

checkinRouter.post('/', asyncHandler(upsertCheckin));
checkinRouter.get('/history', asyncHandler(getHistory));
checkinRouter.get('/', asyncHandler(getCheckin));
