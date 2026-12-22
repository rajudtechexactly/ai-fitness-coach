import { Router } from 'express';
import { asyncHandler } from '../../middleware/async-handler.js';
import { requireAuth } from '../../middleware/require-auth.js';
import { authLimiter, registerLimiter } from '../../middleware/rate-limit.js';
import { login, logout, me, refresh, register } from './auth.controller.js';

export const authRouter = Router();

// Account farming and credential brute force are the two pre-auth abuse paths.
authRouter.post('/register', registerLimiter, asyncHandler(register));
authRouter.post('/login', authLimiter, asyncHandler(login));
authRouter.post('/refresh', authLimiter, asyncHandler(refresh));
authRouter.post('/logout', asyncHandler(logout));
authRouter.get('/me', requireAuth, asyncHandler(me));
