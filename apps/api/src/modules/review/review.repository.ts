import type { Prisma, WeeklyReview } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';

export const reviewRepository = {
  upsert(
    userId: string,
    weekStart: Date,
    data: Omit<Prisma.WeeklyReviewUncheckedCreateInput, 'userId' | 'weekStartDate'>,
  ): Promise<WeeklyReview> {
    return prisma.weeklyReview.upsert({
      where: { userId_weekStartDate: { userId, weekStartDate: weekStart } },
      create: { userId, weekStartDate: weekStart, ...data },
      update: data,
    });
  },

  findLatest(userId: string): Promise<WeeklyReview | null> {
    return prisma.weeklyReview.findFirst({
      where: { userId },
      orderBy: { weekStartDate: 'desc' },
    });
  },

  history(userId: string, limit: number): Promise<WeeklyReview[]> {
    return prisma.weeklyReview.findMany({
      where: { userId },
      orderBy: { weekStartDate: 'desc' },
      take: limit,
    });
  },
};
