import { Goal } from '@fitness/shared';
import type { Recommendation } from '@fitness/shared';
import type { WeekStats } from './weekly-analyzer.js';

/**
 * Rule-based weekly coach. Turns week stats into a narrative + recommendations.
 *
 * IMPORTANT: this is the ONLY layer the Phase-3 LangChain coach (M19) replaces.
 * It consumes already-computed stats and produces text - so swapping it for an
 * LLM never touches the trustworthy numbers from weekly-analyzer.
 */

export interface CoachContext {
  goal: Goal;
  proteinTargetG: number | null;
}

export interface CoachedReview {
  reportText: string;
  recommendations: Recommendation[];
}

const SLEEP_TARGET = 7;
/** Losing weight is desirable for these goals. */
const WEIGHT_LOSS_GOALS = new Set<Goal>([Goal.FAT_LOSS, Goal.RECOMPOSITION]);

export function coachWeek(stats: WeekStats, ctx: CoachContext): CoachedReview {
  const lines: string[] = [];
  const recs: Recommendation[] = [];

  if (stats.daysCheckedIn === 0) {
    return {
      reportText:
        'No check-ins logged this week, so there is nothing to review yet. Log your daily check-ins and I can coach you properly next week.',
      recommendations: [
        {
          title: 'Start logging',
          detail: 'Do a quick daily check-in - even 20 seconds a day gives me the data to guide you.',
          tone: 'improve',
        },
      ],
    };
  }

  // - Workout consistency -
  const consistency = stats.workoutConsistencyPct ?? 0;
  if (consistency >= 80) {
    lines.push(`Excellent consistency - you trained ${stats.workoutsCompleted} days this week.`);
    recs.push({ title: 'Keep the streak', detail: 'Your training frequency is on point. Hold this rhythm.', tone: 'positive' });
  } else if (consistency >= 50) {
    lines.push(`Solid effort with ${stats.workoutsCompleted} workouts, though there is room to be more consistent.`);
    recs.push({ title: 'Tighten consistency', detail: 'Aim to hit every planned session next week - schedule them like appointments.', tone: 'improve' });
  } else {
    lines.push(`Only ${stats.workoutsCompleted} workouts this week. Consistency is where results come from.`);
    recs.push({ title: 'Rebuild the habit', detail: 'Commit to just your planned training days next week. Showing up beats intensity.', tone: 'improve' });
  }

  // - Weight change vs goal -
  if (stats.weightChangeKg !== null) {
    const change = stats.weightChangeKg;
    const wantsLoss = WEIGHT_LOSS_GOALS.has(ctx.goal);
    const magnitude = Math.abs(change);
    if (change < 0) {
      lines.push(`You lost ${magnitude} kg.`);
      if (wantsLoss) {
        recs.push({ title: 'Great direction', detail: `Down ${magnitude} kg - a healthy rate. Stay the course.`, tone: 'positive' });
      }
    } else if (change > 0) {
      lines.push(`Your weight went up ${magnitude} kg.`);
      if (wantsLoss) {
        recs.push({ title: 'Watch the trend', detail: 'A single week can fluctuate with water and food timing. If it continues, tighten your calories.', tone: 'improve' });
      }
    } else {
      lines.push('Your weight held steady this week.');
    }
  }

  // - Protein -
  if (stats.avgProteinG !== null && ctx.proteinTargetG) {
    const ratio = stats.avgProteinG / ctx.proteinTargetG;
    if (ratio >= 0.95) {
      lines.push(`Protein intake was on target (avg ${stats.avgProteinG}g).`);
      recs.push({ title: 'Protein dialled in', detail: 'You are hitting your protein - this protects muscle while you lean out.', tone: 'positive' });
    } else {
      const gap = Math.round(ctx.proteinTargetG - stats.avgProteinG);
      lines.push(`Protein averaged ${stats.avgProteinG}g, below your ${ctx.proteinTargetG}g target.`);
      recs.push({ title: `Add ~${gap}g protein/day`, detail: 'Add an extra egg, a bowl of dal, or a cup of curd to close the gap affordably.', tone: 'improve' });
    }
  }

  // - Sleep -
  if (stats.avgSleepHours !== null) {
    if (stats.avgSleepHours >= SLEEP_TARGET) {
      lines.push(`Sleep averaged ${stats.avgSleepHours}h - great for recovery.`);
    } else {
      lines.push(`Sleep averaged ${stats.avgSleepHours}h, under the ${SLEEP_TARGET}h you need to recover.`);
      recs.push({ title: 'Improve sleep', detail: 'Aim for a consistent bedtime; even 30 extra minutes boosts recovery and appetite control.', tone: 'improve' });
    }
  }

  // - Logging completeness -
  if (stats.daysCheckedIn < 5) {
    recs.push({ title: 'Log more days', detail: `You checked in ${stats.daysCheckedIn}/7 days. More data means sharper coaching.`, tone: 'neutral' });
  }

  return { reportText: lines.join(' '), recommendations: recs };
}
