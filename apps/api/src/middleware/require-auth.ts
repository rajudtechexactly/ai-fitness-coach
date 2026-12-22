import type { RequestHandler } from 'express';
import { AuthError } from '../lib/errors.js';
import { tokenService } from '../modules/auth/token.service.js';
import { ACCESS_COOKIE } from '../modules/auth/cookies.js';

/**
 * Gate for protected routes. Reads the access token from the httpOnly cookie
 * (primary) or an `Authorization: Bearer` header (for API clients/tests),
 * verifies it, and attaches `req.user`. Throws AuthError on any failure.
 */
export const requireAuth: RequestHandler = (req, _res, next) => {
  const fromCookie = req.cookies?.[ACCESS_COOKIE] as string | undefined;
  const header = req.headers.authorization;
  const fromHeader = header?.startsWith('Bearer ') ? header.slice(7) : undefined;

  const token = fromCookie ?? fromHeader;
  if (!token) {
    throw new AuthError('Authentication required');
  }

  const userId = tokenService.verifyAccessToken(token);
  req.user = { id: userId };
  next();
};
