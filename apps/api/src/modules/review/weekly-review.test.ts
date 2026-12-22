import { describe, expect, it } from 'vitest';
import { Goal } from '@fitness/shared';
import { analyzeWeek, type WeeklyCheckin } from './weekly-analyzer.js';
import { coachWeek } from './weekly-coach.js';

const week = (rows: Partial<WeeklyCheckin>[]): WeeklyCheckin[] =>
  rows.map((r, i) => ({
    date: `2026-07-${13 + i}`,
    workoutCompleted: r.workoutCompleted ?? false,
    weightKg: r.weightKg ?? null,
    proteinG: r.proteinG ?? null,
    sleepHours: r.sleepHours ?? null,
  }));

describe('analyzeWeek', () => {
  it('computes consistency against 7 days and weight change first→last', () => {
    const stats = analyzeWeek('2026-07-13', '2026-07-19', week([
      { workoutCompleted: true, weightKg: 82, proteinG: 150, sleepHours: 7 },
      { workoutCompleted: true, weightKg: 81.5, proteinG: 160, sleepHours: 8 },
      { workoutCompleted: false, weightKg: 81.2, proteinG: 140, sleepHours: 6 },
      { workoutCompleted: true, proteinG: 155, sleepHours: 7 },
    ]));
    expect(stats.daysCheckedIn).toBe(4);
    expect(stats.workoutsCompleted).toBe(3);
    expect(stats.workoutConsistencyPct).toBe(43); // 3/7
    expect(stats.startWeightKg).toBe(82);
    expect(stats.endWeightKg).toBe(81.2);
    expect(stats.weightChangeKg).toBe(-0.8);
    expect(stats.avgProteinG).toBe(151.3); // (150+160+140+155)/4
  });

  it('handles an empty week', () => {
    const stats = analyzeWeek('2026-07-13', '2026-07-19', []);
    expect(stats.daysCheckedIn).toBe(0);
    expect(stats.workoutConsistencyPct).toBeNull();
    expect(stats.weightChangeKg).toBeNull();
  });
});

describe('coachWeek', () => {
  const base = analyzeWeek('2026-07-13', '2026-07-19', week([
    { workoutCompleted: true, weightKg: 82, proteinG: 165, sleepHours: 7.5 },
    { workoutCompleted: true, weightKg: 81.6, proteinG: 160, sleepHours: 7 },
    { workoutCompleted: true, weightKg: 81.3, proteinG: 162, sleepHours: 8 },
    { workoutCompleted: true, weightKg: 81.1, proteinG: 158, sleepHours: 7 },
    { workoutCompleted: true, weightKg: 80.9, proteinG: 164, sleepHours: 7 },
    { workoutCompleted: true, proteinG: 160, sleepHours: 7 },
  ]));

  it('praises a strong week for a recomposition goal', () => {
    const r = coachWeek(base, { goal: Goal.RECOMPOSITION, proteinTargetG: 160 });
    expect(r.reportText).toMatch(/Excellent consistency/);
    expect(r.reportText).toMatch(/lost 1\.1 kg/);
    expect(r.recommendations.some((x) => x.tone === 'positive')).toBe(true);
  });

  it('recommends more protein when below target', () => {
    const low = analyzeWeek('2026-07-13', '2026-07-19', week([
      { workoutCompleted: true, weightKg: 82, proteinG: 110, sleepHours: 6 },
      { workoutCompleted: false, weightKg: 82, proteinG: 100, sleepHours: 5 },
    ]));
    const r = coachWeek(low, { goal: Goal.RECOMPOSITION, proteinTargetG: 160 });
    expect(r.recommendations.some((x) => /protein/i.test(x.title))).toBe(true);
    expect(r.recommendations.some((x) => /sleep/i.test(x.title.toLowerCase()) || /sleep/i.test(x.detail))).toBe(true);
  });

  it('handles a zero-checkin week gracefully', () => {
    const empty = analyzeWeek('2026-07-13', '2026-07-19', []);
    const r = coachWeek(empty, { goal: Goal.FAT_LOSS, proteinTargetG: 160 });
    expect(r.reportText).toMatch(/No check-ins/);
    expect(r.recommendations[0]!.title).toBe('Start logging');
  });
});
