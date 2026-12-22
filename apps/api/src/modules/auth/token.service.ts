import crypto from 'node:crypto';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { durationToMs } from '../../lib/duration.js';
import { AuthError } from '../../lib/errors.js';

interface AccessPayload {
  sub: string; // userId
}

/**
 * Access tokens: stateless JWTs (fast to verify, short-lived).
 * Refresh tokens: opaque 256-bit random strings — never a JWT — stored only as
 * a SHA-256 hash, so a DB leak yields nothing usable.
 */
export const tokenService = {
  signAccessToken(userId: string): string {
    const options: SignOptions = { expiresIn: env.JWT_ACCESS_TTL as SignOptions['expiresIn'] };
    return jwt.sign({ sub: userId } satisfies AccessPayload, env.JWT_ACCESS_SECRET, options);
  },

  verifyAccessToken(token: string): string {
    try {
      const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessPayload;
      if (!decoded.sub) throw new Error('missing sub');
      return decoded.sub;
    } catch {
      throw new AuthError('Invalid or expired access token');
    }
  },

  /** Raw token is returned to the client; only its hash is persisted. */
  generateRefreshToken(): { raw: string; hash: string; expiresAt: Date } {
    const raw = crypto.randomBytes(32).toString('hex');
    return {
      raw,
      hash: this.hashRefreshToken(raw),
      expiresAt: new Date(Date.now() + durationToMs(env.JWT_REFRESH_TTL)),
    };
  },

  hashRefreshToken(raw: string): string {
    return crypto.createHash('sha256').update(raw).digest('hex');
  },

  accessTtlMs(): number {
    return durationToMs(env.JWT_ACCESS_TTL);
  },

  refreshTtlMs(): number {
    return durationToMs(env.JWT_REFRESH_TTL);
  },
};
