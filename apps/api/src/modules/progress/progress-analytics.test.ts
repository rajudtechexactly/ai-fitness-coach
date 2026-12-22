import { describe, expect, it } from 'vitest';
import { computeSummary, type AnalyticsCheckin, type AnalyticsEntry } from './progress-analytics.js';

const checkins: AnalyticsCheckin[] = [
  { date: '2026-07-10', workoutCompleted: true, weightKg: 82, proteinG: 140, sleepHours: 7 },
  { date: '2026-07-11', workoutCompleted: false, weightKg: 81.6, proteinG: 120, sleepHours: 6 },
  { date: '2026-07-12', workoutCompleted: true, weightKg: 81.2, proteinG: 160, sleepHours: 8 },
  { date: '2026-07-13', workoutCompleted: true, weightKg: null, proteinG: null, sleepHours: null },
];

const entries: AnalyticsEntry[] = [
  { date: '2026-07-01', weightKg: 83, waistCm: 92, chestCm: 100, armsCm: 34 },
  { date: '2026-07-08', weightKg: 82, waistCm: 90, chestCm: 100, armsCm: 34.5 },
];

describe('workout count vs percentage', () => {
  it('exposes the real workout count, not one derived from the rounded percentage', () => {
    // Regression: the recommendation engine rebuilt this as
    // round(pct/100 * windowDays) and reported 4 workouts when 3 had happened.
    const tenDays: AnalyticsCheckin[] = Array.from({ length: 10 }, (_, i) => ({
      date: `2026-07-${String(10 + i).padStart(2, '0')}`,
      workoutCompleted: i < 3,
      weightKg: 84.1,
      proteinG: 112,
      sleepHours: 5.8,
    }));
    const s = computeSummary({ checkins: tenDays, entries: [], proteinTargetG: 168 });
    expect(s.stats.workoutsCompleted).toBe(3);
    expect(s.stats.workoutConsistencyPct).toBe(30);
  });
});

describe('computeSummary', () => {
  const s = computeSummary({ checkins, entries, proteinTargetG: 160 });

  it('reports the actual number of completed workouts', () => {
    expect(s.stats.workoutsCompleted).toBe(3);
  });

  it('builds weight series from non-null check-ins only', () => {
    expect(s.weightSeries).toEqual([
      { date: '2026-07-10', value: 82 },
      { date: '2026-07-11', value: 81.6 },
      { date: '2026-07-12', value: 81.2 },
    ]);
  });

  it('computes weight change from first to last check-in weight', () => {
    expect(s.stats.startWeightKg).toBe(82);
    expect(s.stats.currentWeightKg).toBe(81.2);
    expect(s.stats.weightChangeKg).toBe(-0.8);
  });

  it('computes workout consistency over tracked days', () => {
    // 3 of 4 days completed
    expect(s.stats.workoutConsistencyPct).toBe(75);
    expect(s.stats.daysTracked).toBe(4);
  });

  it('averages protein and sleep ignoring nulls', () => {
    expect(s.stats.avgProteinG).toBe(140); // (140+120+160)/3
    expect(s.stats.avgSleepHours).toBe(7); // (7+6+8)/3
    expect(s.stats.proteinTargetG).toBe(160);
  });

  it('snapshots latest measurements and change vs first entry', () => {
    expect(s.latestMeasurements).toEqual({ weightKg: 82, waistCm: 90, chestCm: 100, armsCm: 34.5 });
    expect(s.measurementChanges).toEqual({ weightKg: -1, waistCm: -2, chestCm: 0, armsCm: 0.5 });
  });

  it('falls back to entry weights when no check-in weights exist', () => {
    const s2 = computeSummary({
      checkins: [{ date: '2026-07-13', workoutCompleted: true, weightKg: null, proteinG: null, sleepHours: null }],
      entries,
      proteinTargetG: null,
    });
    expect(s2.stats.startWeightKg).toBe(83);
    expect(s2.stats.currentWeightKg).toBe(82);
  });

  it('handles empty data safely', () => {
    const s3 = computeSummary({ checkins: [], entries: [], proteinTargetG: null });
    expect(s3.stats.workoutConsistencyPct).toBe(0);
    expect(s3.stats.currentWeightKg).toBeNull();
    expect(s3.latestMeasurements).toBeNull();
  });
});
