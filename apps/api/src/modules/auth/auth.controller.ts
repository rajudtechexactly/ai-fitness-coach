import type { RequestHandler } from 'express';
import { loginSchema, registerSchema, type AuthResponse } from '@fitness/shared';
import { AuthError } from '../../lib/errors.js';
import { authService } from './auth.service.js';
import { REFRESH_COOKIE, clearAuthCookies, setAuthCookies } from './cookies.js';

export const register: RequestHandler = async (req, res) => {
  const input = registerSchema.parse(req.body);
  const session = await authService.register(input);
  setAuthCookies(res, session);
  res.status(201).json({ user: session.user } satisfies AuthResponse);
};

export const login: RequestHandler = async (req, res) => {
  const input = loginSchema.parse(req.body);
  const session = await authService.login(input);
  setAuthCookies(res, session);
  res.status(200).json({ user: session.user } satisfies AuthResponse);
};

export const refresh: RequestHandler = async (req, res) => {
  const raw = req.cookies?.[REFRESH_COOKIE] as string | undefined;
  if (!raw) throw new AuthError('Missing refresh token');
  const session = await authService.refresh(raw);
  setAuthCookies(res, session);
  res.status(200).json({ user: session.user } satisfies AuthResponse);
};

export const logout: RequestHandler = async (req, res) => {
  const raw = req.cookies?.[REFRESH_COOKIE] as string | undefined;
  await authService.logout(raw);
  clearAuthCookies(res);
  res.status(204).send();
};

export const me: RequestHandler = async (req, res) => {
  // requireAuth guarantees req.user is set.
  const user = await authService.me(req.user!.id);
  res.status(200).json({ user } satisfies AuthResponse);
};
