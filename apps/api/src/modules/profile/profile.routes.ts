import { Router } from 'express';
import { asyncHandler } from '../../middleware/async-handler.js';
import { requireAuth } from '../../middleware/require-auth.js';
import { getProfile, putProfile } from './profile.controller.js';

export const profileRouter = Router();

profileRouter.use(requireAuth); // every profile route requires auth

profileRouter.get('/', asyncHandler(getProfile));
profileRouter.put('/', asyncHandler(putProfile));
