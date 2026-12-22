import type { Prisma, RefreshToken, User } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';

/** All auth-related DB access. The only layer that knows Prisma exists. */
export const authRepository = {
  findUserByEmail(email: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { email } });
  },

  findUserById(id: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { id } });
  },

  createUser(data: Prisma.UserCreateInput): Promise<User> {
    return prisma.user.create({ data });
  },

  createRefreshToken(data: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<RefreshToken> {
    return prisma.refreshToken.create({ data });
  },

  findRefreshToken(tokenHash: string): Promise<RefreshToken | null> {
    return prisma.refreshToken.findUnique({ where: { tokenHash } });
  },

  /** Delete by hash; returns whether a row existed (idempotent logout). */
  async deleteRefreshToken(tokenHash: string): Promise<boolean> {
    const result = await prisma.refreshToken.deleteMany({ where: { tokenHash } });
    return result.count > 0;
  },

  deleteExpiredForUser(userId: string): Promise<Prisma.BatchPayload> {
    return prisma.refreshToken.deleteMany({
      where: { userId, expiresAt: { lt: new Date() } },
    });
  },
};
