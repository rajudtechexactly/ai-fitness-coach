import type { Prisma, WeeklyReview } from '@prisma/client';
import type { Recommendation, WeeklyReviewDto } from '@fitness/shared';
import {
  addDaysIso,
  dateToIso,
  isoToUtcMidnight,
  startOfIsoWeek,
  todayIso,
} from '../../lib/date.js';
import { prisma } from '../../lib/prisma.js';
import { profileRepository } from '../profile/profile.repository.js';
import { reviewRepository } from './review.repository.js';
import { analyzeWeek, type WeeklyCheckin } from './weekly-analyzer.js';
import { coachWeekWithAi } from './ai-weekly-coach.js';

const DEFAULT_TZ = 'Asia/Kolkata';

function toDto(r: WeeklyReview): WeeklyReviewDto {
  return {
    id: r.id,
    userId: r.userId,
    weekStartDate: dateToIso(r.weekStartDate),
    weekEndDate: dateToIso(r.weekEndDate),
    weightChangeKg: r.weightChangeKg,
    workoutConsistencyPct: r.workoutConsistencyPct,
    avgProteinG: r.avgProteinG,
    avgSleepHours: r.avgSleepHours,
    // daysCheckedIn + recommendations live in the JSON payload.
    daysCheckedIn: (r.recommendations as { daysCheckedIn?: number } | null)?.daysCheckedIn ?? 0,
    reportText: r.reportText,
    recommendations:
      (r.recommendations as { items?: Recommendation[] } | null)?.items ?? [],
    generatedBy: r.generatedBy === 'AI' ? 'AI' : 'RULES',
    createdAt: r.createdAt.toISOString(),
  };
}

export const reviewService = {
  /** Generate (or regenerate) the review for the ISO week containing `refDateIso`. */
  async generate(userId: string, refDateIso?: string): Promise<WeeklyReviewDto> {
    const profile = await profileRepository.getByUserId(userId);
    const tz = profile?.timezone ?? DEFAULT_TZ;

    const ref = refDateIso ?? todayIso(tz);
    const weekStartIso = startOfIsoWeek(ref);
    const weekEndIso = addDaysIso(weekStartIso, 6);

    // The profile had to be read first (its timezone determines the week
    // boundaries), but these two are independent of each other.
    const [checkinRows, assessment] = await Promise.all([
      prisma.dailyCheckin.findMany({
        where: {
          userId,
          date: { gte: isoToUtcMidnight(weekStartIso), lte: isoToUtcMidnight(weekEndIso) },
        },
        orderBy: { date: 'asc' },
      }),
      prisma.assessment.findFirst({ where: { userId }, orderBy: { createdAt: 'desc' } }),
    ]);

    const checkins: WeeklyCheckin[] = checkinRows.map((c) => ({
      date: dateToIso(c.date),
      workoutCompleted: c.workoutCompleted,
      weightKg: c.weightKg,
      proteinG: c.proteinG,
      sleepHours: c.sleepHours,
    }));

    const stats = analyzeWeek(weekStartIso, weekEndIso, checkins);


    // AI writes the narrative; the stats above are untouched by it. Falls back
    // to the rule-based coach if the AI is unavailable or states a number the
    // analyzer did not produce.
    const coached = await coachWeekWithAi(stats, {
      goal: profile?.goal ?? 'RECOMPOSITION',
      proteinTargetG: assessment?.proteinTargetG ?? null,
    });

    const saved = await reviewRepository.upsert(userId, isoToUtcMidnight(weekStartIso), {
      weekEndDate: isoToUtcMidnight(weekEndIso),
      weightChangeKg: stats.weightChangeKg,
      workoutConsistencyPct: stats.workoutConsistencyPct,
      avgProteinG: stats.avgProteinG,
      avgSleepHours: stats.avgSleepHours,
      reportText: coached.reportText,
      generatedBy: coached.generatedBy,
      promptVersion: coached.promptVersion,
      // Store recommendations + daysCheckedIn together in the JSON column.
      recommendations: {
        items: coached.recommendations,
        daysCheckedIn: stats.daysCheckedIn,
      } as unknown as Prisma.InputJsonValue,
    });

    return toDto(saved);
  },

  async getLatest(userId: string): Promise<WeeklyReviewDto | null> {
    const r = await reviewRepository.findLatest(userId);
    return r ? toDto(r) : null;
  },

  async history(userId: string, limit: number): Promise<WeeklyReviewDto[]> {
    const rows = await reviewRepository.history(userId, limit);
    return rows.map(toDto);
  },
};
