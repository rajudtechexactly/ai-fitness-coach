/**
 * Pure weekly analyzer. Reduces a week's check-ins to the numbers a coach needs.
 * Deterministic, no I/O — the trustworthy half of the review (see weekly-coach).
 */

export interface WeeklyCheckin {
  date: string; // within the week, ascending
  workoutCompleted: boolean;
  weightKg: number | null;
  proteinG: number | null;
  sleepHours: number | null;
}

export interface WeekStats {
  weekStartDate: string;
  weekEndDate: string;
  daysCheckedIn: number;
  workoutsCompleted: number;
  workoutConsistencyPct: number | null;
  startWeightKg: number | null;
  endWeightKg: number | null;
  weightChangeKg: number | null;
  avgProteinG: number | null;
  avgSleepHours: number | null;
}

const round1 = (n: number): number => Math.round(n * 10) / 10;

function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return round1(values.reduce((a, b) => a + b, 0) / values.length);
}

export function analyzeWeek(
  weekStartDate: string,
  weekEndDate: string,
  checkins: WeeklyCheckin[],
): WeekStats {
  const daysCheckedIn = checkins.length;
  const workoutsCompleted = checkins.filter((c) => c.workoutCompleted).length;

  const weights = checkins.filter((c) => c.weightKg !== null).map((c) => c.weightKg!);
  const startWeightKg = weights[0] ?? null;
  const endWeightKg = weights.length > 0 ? weights[weights.length - 1]! : null;
  const weightChangeKg =
    startWeightKg !== null && endWeightKg !== null ? round1(endWeightKg - startWeightKg) : null;

  return {
    weekStartDate,
    weekEndDate,
    daysCheckedIn,
    workoutsCompleted,
    // Consistency measured against the 7 days of the week.
    workoutConsistencyPct: daysCheckedIn > 0 ? Math.round((workoutsCompleted / 7) * 100) : null,
    startWeightKg,
    endWeightKg,
    weightChangeKg,
    avgProteinG: mean(checkins.filter((c) => c.proteinG !== null).map((c) => c.proteinG!)),
    avgSleepHours: mean(checkins.filter((c) => c.sleepHours !== null).map((c) => c.sleepHours!)),
  };
}
