import type { Prisma, Profile } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';

export const profileRepository = {
  getByUserId(userId: string): Promise<Profile | null> {
    return prisma.profile.findUnique({ where: { userId } });
  },

  upsert(userId: string, data: Prisma.ProfileCreateWithoutUserInput): Promise<Profile> {
    return prisma.profile.upsert({
      where: { userId },
      create: { ...data, user: { connect: { id: userId } } },
      update: data,
    });
  },
};
