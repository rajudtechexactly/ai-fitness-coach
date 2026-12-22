import type { ProgressEntryDto, ProgressEntryInput, ProgressSummary } from '@fitness/shared';
import { dateToIso, isoToUtcMidnight, todayIso } from '../../lib/date.js';
import { prisma } from '../../lib/prisma.js';
import { profileRepository } from '../profile/profile.repository.js';
import {
  progressRepository,
  type ProgressEntryWithPhotos,
} from './progress.repository.js';
import { computeSummary } from './progress-analytics.js';

const DEFAULT_TZ = 'Asia/Kolkata';

function toDto(e: ProgressEntryWithPhotos): ProgressEntryDto {
  return {
    id: e.id,
    userId: e.userId,
    date: dateToIso(e.date),
    weightKg: e.weightKg,
    waistCm: e.waistCm,
    chestCm: e.chestCm,
    armsCm: e.armsCm,
    photos: e.photos.map((p) => ({ id: p.id, url: p.url, angle: p.angle })),
    createdAt: e.createdAt.toISOString(),
  };
}

export const progressService = {
  async listEntries(userId: string, limit = 30): Promise<ProgressEntryDto[]> {
    const rows = await progressRepository.list(userId, limit);
    return rows.map(toDto);
  },

  async upsertEntry(userId: string, input: ProgressEntryInput): Promise<ProgressEntryDto> {
    const profile = await profileRepository.getByUserId(userId);
    const date = input.date
      ? isoToUtcMidnight(input.date)
      : isoToUtcMidnight(todayIso(profile?.timezone ?? DEFAULT_TZ));

    const saved = await progressRepository.upsert(userId, date, {
      weightKg: input.weightKg ?? null,
      waistCm: input.waistCm ?? null,
      chestCm: input.chestCm ?? null,
      armsCm: input.armsCm ?? null,
      photos: input.photos ?? [],
    });
    return toDto(saved);
  },

  async summary(userId: string, days: number): Promise<ProgressSummary> {
    const since = new Date();
    since.setUTCDate(since.getUTCDate() - days);

    const [checkins, entries, assessment] = await Promise.all([
      prisma.dailyCheckin.findMany({
        where: { userId, date: { gte: since } },
        orderBy: { date: 'asc' },
      }),
      progressRepository.listAscForAnalytics(userId),
      prisma.assessment.findFirst({ where: { userId }, orderBy: { createdAt: 'desc' } }),
    ]);

    return computeSummary({
      checkins: checkins.map((c) => ({
        date: dateToIso(c.date),
        workoutCompleted: c.workoutCompleted,
        weightKg: c.weightKg,
        proteinG: c.proteinG,
        sleepHours: c.sleepHours,
      })),
      entries: entries.map((e) => ({
        date: dateToIso(e.date),
        weightKg: e.weightKg,
        waistCm: e.waistCm,
        chestCm: e.chestCm,
        armsCm: e.armsCm,
      })),
      proteinTargetG: assessment?.proteinTargetG ?? null,
    });
  },
};
