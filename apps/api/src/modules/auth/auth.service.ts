import type { User } from '@prisma/client';
import type { AuthUser, LoginInput, RegisterInput } from '@fitness/shared';
import { AuthError, ConflictError } from '../../lib/errors.js';
import { authRepository } from './auth.repository.js';
import { hashPassword, verifyPassword } from './password.js';
import { tokenService } from './token.service.js';

export interface IssuedSession {
  user: AuthUser;
  accessToken: string;
  refreshToken: string; // raw — set as a cookie by the controller, never stored raw
}

function toAuthUser(user: User): AuthUser {
  return { id: user.id, email: user.email, createdAt: user.createdAt.toISOString() };
}

/**
 * Framework-agnostic auth use-cases. No req/res here — the controller handles
 * cookies. Services return raw tokens for the controller to transport.
 */
export const authService = {
  async register(input: RegisterInput): Promise<IssuedSession> {
    const existing = await authRepository.findUserByEmail(input.email);
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }
    const passwordHash = await hashPassword(input.password);
    const user = await authRepository.createUser({ email: input.email, passwordHash });
    return this.issueSession(user);
  },

  async login(input: LoginInput): Promise<IssuedSession> {
    const user = await authRepository.findUserByEmail(input.email);
    // Verify against the found hash, or a decoy compare to reduce timing signal.
    const ok = user
      ? await verifyPassword(input.password, user.passwordHash)
      : await verifyPassword(input.password, '$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinva');
    if (!user || !ok) {
      throw new AuthError('Invalid email or password');
    }
    return this.issueSession(user);
  },

  /** Rotation: the presented refresh token is consumed and replaced. */
  async refresh(rawRefreshToken: string): Promise<IssuedSession> {
    const hash = tokenService.hashRefreshToken(rawRefreshToken);
    const stored = await authRepository.findRefreshToken(hash);
    if (!stored) {
      throw new AuthError('Invalid refresh token');
    }
    // Consume it regardless of validity (single-use).
    await authRepository.deleteRefreshToken(hash);
    if (stored.expiresAt.getTime() < Date.now()) {
      throw new AuthError('Refresh token expired');
    }
    const user = await authRepository.findUserById(stored.userId);
    if (!user) {
      throw new AuthError('User no longer exists');
    }
    return this.issueSession(user);
  },

  async logout(rawRefreshToken: string | undefined): Promise<void> {
    if (!rawRefreshToken) return;
    await authRepository.deleteRefreshToken(tokenService.hashRefreshToken(rawRefreshToken));
  },

  async me(userId: string): Promise<AuthUser> {
    const user = await authRepository.findUserById(userId);
    if (!user) throw new AuthError('User not found');
    return toAuthUser(user);
  },

  async issueSession(user: User): Promise<IssuedSession> {
    const accessToken = tokenService.signAccessToken(user.id);
    const refresh = tokenService.generateRefreshToken();
    await authRepository.createRefreshToken({
      userId: user.id,
      tokenHash: refresh.hash,
      expiresAt: refresh.expiresAt,
    });
    return { user: toAuthUser(user), accessToken, refreshToken: refresh.raw };
  },
};
