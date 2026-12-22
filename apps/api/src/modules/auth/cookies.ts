import type { CookieOptions, Response } from 'express';
import { isProduction } from '../../config/env.js';
import { tokenService } from './token.service.js';

export const ACCESS_COOKIE = 'access_token';
export const REFRESH_COOKIE = 'refresh_token';

/** Refresh cookie is path-scoped so it isn't sent on every request. */
const REFRESH_PATH = '/api/v1/auth';

function baseCookie(): CookieOptions {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
  };
}

export function setAuthCookies(
  res: Response,
  tokens: { accessToken: string; refreshToken: string },
): void {
  res.cookie(ACCESS_COOKIE, tokens.accessToken, {
    ...baseCookie(),
    maxAge: tokenService.accessTtlMs(),
    path: '/',
  });
  res.cookie(REFRESH_COOKIE, tokens.refreshToken, {
    ...baseCookie(),
    maxAge: tokenService.refreshTtlMs(),
    path: REFRESH_PATH,
  });
}

export function clearAuthCookies(res: Response): void {
  res.clearCookie(ACCESS_COOKIE, { ...baseCookie(), path: '/' });
  res.clearCookie(REFRESH_COOKIE, { ...baseCookie(), path: REFRESH_PATH });
}
