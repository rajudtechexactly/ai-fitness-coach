import type { Measurements, ProgressPoint, ProgressSummary } from '@fitness/shared';

/**
 * Pure progress analytics. Fuses daily check-ins (frequent: weight/protein/
 * sleep/workout) with weekly measurement entries into chart series and stats.
 * Deterministic and testable — no LLM, no I/O.
 */

export interface AnalyticsCheckin {
  date: string; // YYYY-MM-DD, ascending
  workoutCompleted: boolean;
  weightKg: number | null;
  proteinG: number | null;
  sleepHours: number | null;
}

export interface AnalyticsEntry {
  date: string; // ascending
  weightKg: number | null;
  waistCm: number | null;
  chestCm: number | null;
  armsCm: number | null;
}

export interface AnalyticsInput {
  checkins: AnalyticsCheckin[]; // ascending by date
  entries: AnalyticsEntry[]; // ascending by date
  proteinTargetG: number | null;
}

const round1 = (n: number): number => Math.round(n * 10) / 10;

function seriesFrom<T>(
  rows: T[],
  getDate: (r: T) => string,
  getValue: (r: T) => number | null,
): ProgressPoint[] {
  const out: ProgressPoint[] = [];
  for (const r of rows) {
    const v = getValue(r);
    if (v !== null) out.push({ date: getDate(r), value: v });
  }
  return out;
}

function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return round1(values.reduce((a, b) => a + b, 0) / values.length);
}

/** Latest non-null value per measurement field, and change vs the first non-null. */
function measurementSnapshot(entries: AnalyticsEntry[]): {
  latest: Measurements | null;
  changes: Measurements | null;
} {
  if (entries.length === 0) return { latest: null, changes: null };

  const fields: (keyof Measurements)[] = ['weightKg', 'waistCm', 'chestCm', 'armsCm'];
  const latest: Measurements = { weightKg: null, waistCm: null, chestCm: null, armsCm: null };
  const first: Measurements = { weightKg: null, waistCm: null, chestCm: null, armsCm: null };

  for (const field of fields) {
    const withValue = entries.filter((e) => e[field] !== null);
    if (withValue.length > 0) {
      first[field] = withValue[0]![field];
      latest[field] = withValue[withValue.length - 1]![field];
    }
  }

  const changes: Measurements = { weightKg: null, waistCm: null, chestCm: null, armsCm: null };
  for (const field of fields) {
    if (latest[field] !== null && first[field] !== null) {
      changes[field] = round1(latest[field]! - first[field]!);
    }
  }

  const hasLatest = fields.some((f) => latest[f] !== null);
  return { latest: hasLatest ? latest : null, changes: hasLatest ? changes : null };
}

export function computeSummary(input: AnalyticsInput): ProgressSummary {
  const { checkins, entries, proteinTargetG } = input;

  const weightSeries = seriesFrom(checkins, (c) => c.date, (c) => c.weightKg);
  const proteinSeries = seriesFrom(checkins, (c) => c.date, (c) => c.proteinG);
  const sleepSeries = seriesFrom(checkins, (c) => c.date, (c) => c.sleepHours);
  const workoutSeries = checkins.map((c) => ({ date: c.date, completed: c.workoutCompleted }));

  // Weight stats prefer check-in weights; fall back to measurement entries.
  const weightPoints = weightSeries.length > 0
    ? weightSeries
    : seriesFrom(entries, (e) => e.date, (e) => e.weightKg);

  const startWeightKg = weightPoints[0]?.value ?? null;
  const currentWeightKg = weightPoints[weightPoints.length - 1]?.value ?? null;
  const weightChangeKg =
    startWeightKg !== null && currentWeightKg !== null
      ? round1(currentWeightKg - startWeightKg)
      : null;

  const workoutsCompleted = checkins.filter((c) => c.workoutCompleted).length;
  const workoutConsistencyPct =
    checkins.length > 0 ? Math.round((workoutsCompleted / checkins.length) * 100) : 0;

  const avgProteinG = mean(proteinSeries.map((p) => p.value));
  const avgSleepHours = mean(sleepSeries.map((p) => p.value));

  const { latest, changes } = measurementSnapshot(entries);

  return {
    weightSeries,
    proteinSeries,
    sleepSeries,
    workoutSeries,
    latestMeasurements: latest,
    measurementChanges: changes,
    stats: {
      currentWeightKg,
      startWeightKg,
      weightChangeKg,
      workoutConsistencyPct,
      workoutsCompleted,
      avgProteinG,
      proteinTargetG,
      avgSleepHours,
      daysTracked: checkins.length,
    },
  };
}
