import type { DailyCheckin, Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';

export const checkinRepository = {
  findByDate(userId: string, date: Date): Promise<DailyCheckin | null> {
    return prisma.dailyCheckin.findUnique({
      where: { userId_date: { userId, date } },
    });
  },

  /** One row per (user, date) — enforced by the DB unique constraint. */
  upsert(
    userId: string,
    date: Date,
    data: Omit<Prisma.DailyCheckinUncheckedCreateInput, 'userId' | 'date'>,
  ): Promise<DailyCheckin> {
    return prisma.dailyCheckin.upsert({
      where: { userId_date: { userId, date } },
      create: { userId, date, ...data },
      update: data,
    });
  },

  history(userId: string, limit: number): Promise<DailyCheckin[]> {
    return prisma.dailyCheckin.findMany({
      where: { userId },
      orderBy: { date: 'desc' },
      take: limit,
    });
  },
};
