import type { DailyCheckin } from '@prisma/client';
import type { CheckinDto, CheckinInput } from '@fitness/shared';
import { dateToIso, isoToUtcMidnight, todayIso } from '../../lib/date.js';
import { profileRepository } from '../profile/profile.repository.js';
import { checkinRepository } from './checkin.repository.js';

const DEFAULT_TZ = 'Asia/Kolkata';

function toDto(c: DailyCheckin): CheckinDto {
  return {
    id: c.id,
    userId: c.userId,
    date: dateToIso(c.date),
    workoutCompleted: c.workoutCompleted,
    weightKg: c.weightKg,
    waterLiters: c.waterLiters,
    proteinG: c.proteinG,
    calories: c.calories,
    sleepHours: c.sleepHours,
    energyLevel: c.energyLevel,
    note: c.note,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  };
}

/** Resolve the effective date: explicit ISO, else today in the user's timezone. */
async function resolveDate(userId: string, iso?: string): Promise<Date> {
  if (iso) return isoToUtcMidnight(iso);
  const profile = await profileRepository.getByUserId(userId);
  return isoToUtcMidnight(todayIso(profile?.timezone ?? DEFAULT_TZ));
}

export const checkinService = {
  async upsert(userId: string, input: CheckinInput): Promise<CheckinDto> {
    const date = await resolveDate(userId, input.date);
    // Full-replace: undefined optional fields become null so the row reflects
    // the latest submission exactly.
    const saved = await checkinRepository.upsert(userId, date, {
      workoutCompleted: input.workoutCompleted,
      weightKg: input.weightKg ?? null,
      waterLiters: input.waterLiters ?? null,
      proteinG: input.proteinG ?? null,
      calories: input.calories ?? null,
      sleepHours: input.sleepHours ?? null,
      energyLevel: input.energyLevel ?? null,
      note: input.note ?? null,
    });
    return toDto(saved);
  },

  async getForDate(userId: string, iso?: string): Promise<CheckinDto | null> {
    const date = await resolveDate(userId, iso);
    const found = await checkinRepository.findByDate(userId, date);
    return found ? toDto(found) : null;
  },

  async history(userId: string, limit: number): Promise<CheckinDto[]> {
    const rows = await checkinRepository.history(userId, limit);
    return rows.map(toDto);
  },
};
