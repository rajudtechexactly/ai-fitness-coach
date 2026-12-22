import type { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';

const entryInclude = { photos: true } satisfies Prisma.ProgressEntryInclude;

export type ProgressEntryWithPhotos = Prisma.ProgressEntryGetPayload<{
  include: typeof entryInclude;
}>;

export interface UpsertEntryData {
  weightKg: number | null;
  waistCm: number | null;
  chestCm: number | null;
  armsCm: number | null;
  photos: Array<{ url: string; angle: string }>;
}

export const progressRepository = {
  list(userId: string, limit: number): Promise<ProgressEntryWithPhotos[]> {
    return prisma.progressEntry.findMany({
      where: { userId },
      orderBy: { date: 'desc' },
      take: limit,
      include: entryInclude,
    });
  },

  listAscForAnalytics(userId: string) {
    return prisma.progressEntry.findMany({
      where: { userId },
      orderBy: { date: 'asc' },
    });
  },

  /**
   * Upsert the entry for (user, date). Photos are fully replaced to match the
   * submission (delete + recreate) inside a transaction.
   */
  async upsert(userId: string, date: Date, data: UpsertEntryData): Promise<ProgressEntryWithPhotos> {
    return prisma.$transaction(async (tx) => {
      const entry = await tx.progressEntry.upsert({
        where: { userId_date: { userId, date } },
        create: {
          userId,
          date,
          weightKg: data.weightKg,
          waistCm: data.waistCm,
          chestCm: data.chestCm,
          armsCm: data.armsCm,
        },
        update: {
          weightKg: data.weightKg,
          waistCm: data.waistCm,
          chestCm: data.chestCm,
          armsCm: data.armsCm,
        },
      });

      await tx.progressPhoto.deleteMany({ where: { entryId: entry.id } });
      if (data.photos.length > 0) {
        await tx.progressPhoto.createMany({
          data: data.photos.map((p) => ({ entryId: entry.id, url: p.url, angle: p.angle })),
        });
      }

      return tx.progressEntry.findUniqueOrThrow({
        where: { id: entry.id },
        include: entryInclude,
      });
    });
  },
};
