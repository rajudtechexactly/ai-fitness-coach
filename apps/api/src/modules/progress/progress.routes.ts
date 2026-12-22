import { Router } from 'express';
import { asyncHandler } from '../../middleware/async-handler.js';
import { requireAuth } from '../../middleware/require-auth.js';
import { getSummary, listEntries, upsertEntry } from './progress.controller.js';

export const progressRouter = Router();

progressRouter.use(requireAuth);

progressRouter.get('/summary', asyncHandler(getSummary));
progressRouter.get('/entries', asyncHandler(listEntries));
progressRouter.post('/entries', asyncHandler(upsertEntry));
