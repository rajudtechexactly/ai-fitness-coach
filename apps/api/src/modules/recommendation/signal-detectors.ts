import type { Goal } from '@fitness/shared';

/**
 * Pure signal detection - the trustworthy half of the recommendation engine.
 *
 * Each detector looks for one pattern and, when it fires, emits a signal
 * carrying the actual numbers that triggered it. No I/O, no LLM, fully
 * deterministic: the same data always yields the same recommendations.
 *
 * The AI layer never decides WHAT to recommend, only how to frame it. Acting on
 * a recommendation means really changing someone's diet or training, so the
 * content cannot depend on a model's mood.
 */

export type SignalCategory = 'LOGGING' | 'NUTRITION' | 'TRAINING' | 'RECOVERY' | 'BUDGET';
export type SignalTone = 'positive' | 'improve' | 'neutral';

export interface Signal {
  code: string;
  category: SignalCategory;
  /** Lower sorts first. Blocking problems outrank optimisations. */
  priority: number;
  tone: SignalTone;
  title: string;
  detail: string;
}

export interface RecommendationInput {
  goal: Goal;
  windowDays: number;
  daysLogged: number;
  workoutsCompleted: number;
  plannedWorkoutsPerWeek: number;
  avgProteinG: number | null;
  proteinTargetG: number | null;
  avgSleepHours: number | null;
  currentWeightKg: number | null;
  weightChangeKg: number | null;
  dietCostPerDayInr: number | null;
  budgetPerDayInr: number | null;
}

const SLEEP_TARGET_HOURS = 7;
/** Below this share of the protein target, the gap is worth acting on. */
const PROTEIN_ADEQUATE_RATIO = 0.85;
/** Weekly loss above this share of bodyweight risks muscle loss - a safety flag. */
const RAPID_LOSS_WEEKLY_RATIO = 0.01;
/** Weight movement smaller than this over the window counts as a stall. */
const STALL_THRESHOLD_KG = 0.3;
const MIN_DAYS_FOR_TREND = 14;
/** Enough logging to say anything useful at all. */
const MIN_DAYS_TO_ADVISE = 3;

const round1 = (n: number): number => Math.round(n * 10) / 10;

const LOSS_GOALS: Goal[] = ['FAT_LOSS', 'RECOMPOSITION'];

/**
 * Not enough data to advise. Priority 0: every other detector would be guessing,
 * so this is the only thing worth telling the user.
 */
function detectLoggingGap(input: RecommendationInput): Signal | null {
  if (input.daysLogged >= MIN_DAYS_TO_ADVISE) return null;
  return {
    code: 'LOGGING_GAP',
    category: 'LOGGING',
    priority: 0,
    tone: 'improve',
    title: 'Log a few more days',
    detail: `You have logged ${input.daysLogged} of the last ${input.windowDays} days. A daily check-in takes 20 seconds, and with a few more days of data I can give you advice based on what you are actually doing.`,
  };
}

/** Losing faster than is safe. Ranks above every optimisation. */
function detectRapidWeightLoss(input: RecommendationInput): Signal | null {
  const { weightChangeKg, currentWeightKg, windowDays } = input;
  if (weightChangeKg === null || currentWeightKg === null || weightChangeKg >= 0) return null;
  if (windowDays < 7) return null;

  const weeklyLoss = (Math.abs(weightChangeKg) / windowDays) * 7;
  const threshold = currentWeightKg * RAPID_LOSS_WEEKLY_RATIO;
  if (weeklyLoss <= threshold) return null;

  return {
    code: 'RAPID_WEIGHT_LOSS',
    category: 'NUTRITION',
    priority: 1,
    tone: 'improve',
    title: 'Slow the rate of loss',
    detail: `You are losing about ${round1(weeklyLoss)} kg per week, which is faster than is ideal at your bodyweight. Losing this quickly costs muscle and energy. Eating a bit more, particularly around training, will protect your progress.`,
  };
}

function detectProteinShortfall(input: RecommendationInput): Signal | null {
  const { avgProteinG, proteinTargetG } = input;
  if (avgProteinG === null || proteinTargetG === null || proteinTargetG <= 0) return null;
  if (avgProteinG / proteinTargetG >= PROTEIN_ADEQUATE_RATIO) return null;

  const gap = Math.round(proteinTargetG - avgProteinG);
  return {
    code: 'PROTEIN_SHORTFALL',
    category: 'NUTRITION',
    priority: 2,
    tone: 'improve',
    title: `Add about ${gap} g of protein a day`,
    detail: `You have averaged ${avgProteinG} g against a target of ${proteinTargetG} g. Protein is what protects your muscle while you lose fat. An extra bowl of dal, two eggs, a cup of curd, or a serving of soya chunks closes most of that gap cheaply.`,
  };
}

/** Not losing while trying to. Only meaningful over a long enough window. */
function detectWeightStall(input: RecommendationInput): Signal | null {
  const { weightChangeKg, goal, windowDays, daysLogged } = input;
  if (weightChangeKg === null) return null;
  if (!LOSS_GOALS.includes(goal)) return null;
  if (windowDays < MIN_DAYS_FOR_TREND || daysLogged < MIN_DAYS_TO_ADVISE) return null;
  if (Math.abs(weightChangeKg) > STALL_THRESHOLD_KG) return null;

  return {
    code: 'WEIGHT_STALL',
    category: 'NUTRITION',
    priority: 3,
    tone: 'neutral',
    title: 'Weight has held steady',
    detail: `Your weight has moved ${Math.abs(weightChangeKg)} kg over the last ${windowDays} days. If you want the scale moving again, the usual causes are portions creeping up or under-logging rather than anything complicated. Tightening your logging for a week will show which.`,
  };
}

function detectLowConsistency(input: RecommendationInput): Signal | null {
  const { workoutsCompleted, plannedWorkoutsPerWeek, windowDays, daysLogged } = input;
  if (plannedWorkoutsPerWeek <= 0 || daysLogged < MIN_DAYS_TO_ADVISE) return null;

  const expected = (plannedWorkoutsPerWeek * windowDays) / 7;
  if (expected <= 0 || workoutsCompleted / expected >= 0.7) return null;

  return {
    code: 'LOW_CONSISTENCY',
    category: 'TRAINING',
    priority: 4,
    tone: 'improve',
    title: 'Get back to your planned sessions',
    detail: `You have trained ${workoutsCompleted} times in the last ${windowDays} days, against a plan of ${plannedWorkoutsPerWeek} a week. Consistency drives results more than any programme detail. Book the sessions into your calendar like meetings.`,
  };
}

function detectSleepDeficit(input: RecommendationInput): Signal | null {
  const { avgSleepHours } = input;
  if (avgSleepHours === null || avgSleepHours >= SLEEP_TARGET_HOURS) return null;

  return {
    code: 'SLEEP_DEFICIT',
    category: 'RECOVERY',
    priority: 5,
    tone: 'improve',
    title: 'Protect your sleep',
    detail: `You have averaged ${avgSleepHours} hours a night, under the ${SLEEP_TARGET_HOURS} hours that recovery and appetite control need. A consistent bedtime is usually easier to fix than an early alarm, and even 30 extra minutes helps.`,
  };
}

function detectBudgetOverrun(input: RecommendationInput): Signal | null {
  const { dietCostPerDayInr, budgetPerDayInr } = input;
  if (dietCostPerDayInr === null || budgetPerDayInr === null || budgetPerDayInr <= 0) return null;
  if (dietCostPerDayInr <= budgetPerDayInr) return null;

  const over = round1(dietCostPerDayInr - budgetPerDayInr);
  return {
    code: 'BUDGET_OVERRUN',
    category: 'BUDGET',
    priority: 6,
    tone: 'neutral',
    title: `Diet plan runs about Rs ${over} over budget`,
    detail: `Your plan costs about Rs ${dietCostPerDayInr} a day against a budget of Rs ${budgetPerDayInr}. Swapping some of the meat or fish for eggs, soya chunks or dal keeps the protein and lowers the cost.`,
  };
}

/** Reinforcement when things are going well - not everything should be a correction. */
function detectStrongAdherence(input: RecommendationInput): Signal | null {
  const { workoutsCompleted, plannedWorkoutsPerWeek, windowDays, avgProteinG, proteinTargetG } =
    input;
  if (plannedWorkoutsPerWeek <= 0 || avgProteinG === null || proteinTargetG === null) return null;

  const expected = (plannedWorkoutsPerWeek * windowDays) / 7;
  const trainedWell = expected > 0 && workoutsCompleted / expected >= 0.9;
  const ateWell = avgProteinG / proteinTargetG >= 0.95;
  if (!trainedWell || !ateWell) return null;

  return {
    code: 'STRONG_ADHERENCE',
    category: 'TRAINING',
    priority: 7,
    tone: 'positive',
    title: 'You are doing the hard part right',
    detail: `You have trained ${workoutsCompleted} times in ${windowDays} days and averaged ${avgProteinG} g of protein against your ${proteinTargetG} g target. That combination is exactly what drives recomposition. Keep this rhythm.`,
  };
}

const DETECTORS = [
  detectLoggingGap,
  detectRapidWeightLoss,
  detectProteinShortfall,
  detectWeightStall,
  detectLowConsistency,
  detectSleepDeficit,
  detectBudgetOverrun,
  detectStrongAdherence,
];

/** How many recommendations a person can actually act on at once. */
export const MAX_RECOMMENDATIONS = 4;

/**
 * Run every detector and return the highest-priority signals.
 *
 * When logging is too sparse to advise, that signal is returned ALONE: showing
 * it alongside conclusions drawn from the same thin data would undercut it.
 */
export function detectSignals(input: RecommendationInput): Signal[] {
  const signals = DETECTORS.map((detect) => detect(input)).filter(
    (s): s is Signal => s !== null,
  );

  const loggingGap = signals.find((s) => s.code === 'LOGGING_GAP');
  if (loggingGap) return [loggingGap];

  return signals.sort((a, b) => a.priority - b.priority).slice(0, MAX_RECOMMENDATIONS);
}

/**
 * Deterministic focus note. Used directly when the AI is unavailable, and as the
 * fallback when an AI-written note fails number validation.
 */
export function summarizeSignals(signals: Signal[]): string {
  if (signals.length === 0) {
    return 'Nothing needs changing right now. Keep logging and stay consistent.';
  }
  const top = signals[0]!;
  if (signals.length === 1) return `Your main focus right now: ${top.title.toLowerCase()}.`;
  return `Your main focus right now: ${top.title.toLowerCase()}. After that, ${signals[1]!.title.toLowerCase()}.`;
}
