import { describe, expect, it } from 'vitest';
import {
  MAX_RECOMMENDATIONS,
  detectSignals,
  summarizeSignals,
  type RecommendationInput,
} from './signal-detectors.js';

/** A healthy baseline: nothing should fire unless a test changes something. */
const BASE: RecommendationInput = {
  goal: 'RECOMPOSITION',
  windowDays: 14,
  daysLogged: 12,
  workoutsCompleted: 10,
  plannedWorkoutsPerWeek: 5,
  avgProteinG: 165,
  proteinTargetG: 168,
  avgSleepHours: 7.5,
  currentWeightKg: 84,
  weightChangeKg: -0.8,
  dietCostPerDayInr: 230,
  budgetPerDayInr: 250,
};

const codes = (input: Partial<RecommendationInput>) =>
  detectSignals({ ...BASE, ...input }).map((s) => s.code);

describe('logging gap', () => {
  it('fires when there is too little data to advise', () => {
    expect(codes({ daysLogged: 2 })).toEqual(['LOGGING_GAP']);
  });

  it('suppresses all other signals - thin data cannot support conclusions', () => {
    // Sleep and protein look terrible, but with 1 logged day they are noise.
    const result = codes({ daysLogged: 1, avgSleepHours: 4, avgProteinG: 40 });
    expect(result).toEqual(['LOGGING_GAP']);
  });

  it('does not fire once enough days are logged', () => {
    expect(codes({ daysLogged: 3 })).not.toContain('LOGGING_GAP');
  });
});

describe('rapid weight loss', () => {
  it('fires above one percent of bodyweight per week', () => {
    // 3 kg over 14 days = 1.5 kg/week on an 84 kg user (threshold 0.84).
    expect(codes({ weightChangeKg: -3 })).toContain('RAPID_WEIGHT_LOSS');
  });

  it('outranks every optimisation, because it is a safety issue', () => {
    const result = codes({ weightChangeKg: -3, avgProteinG: 100, avgSleepHours: 5 });
    expect(result[0]).toBe('RAPID_WEIGHT_LOSS');
  });

  it('does not fire at a healthy rate', () => {
    expect(codes({ weightChangeKg: -1 })).not.toContain('RAPID_WEIGHT_LOSS');
  });

  it('never fires on weight gain', () => {
    expect(codes({ weightChangeKg: 3 })).not.toContain('RAPID_WEIGHT_LOSS');
  });

  it('stays silent when weight was never recorded', () => {
    expect(codes({ weightChangeKg: null, currentWeightKg: null })).not.toContain(
      'RAPID_WEIGHT_LOSS',
    );
  });
});

describe('protein shortfall', () => {
  it('fires below 85 percent of target', () => {
    expect(codes({ avgProteinG: 120 })).toContain('PROTEIN_SHORTFALL');
  });

  it('does not fire just under target', () => {
    expect(codes({ avgProteinG: 160 })).not.toContain('PROTEIN_SHORTFALL');
  });

  it('states the actual gap so the advice is concrete', () => {
    const signal = detectSignals({ ...BASE, avgProteinG: 120 }).find(
      (s) => s.code === 'PROTEIN_SHORTFALL',
    );
    expect(signal?.title).toContain('48');
  });

  it('stays silent when protein was never logged', () => {
    expect(codes({ avgProteinG: null })).not.toContain('PROTEIN_SHORTFALL');
  });

  it('stays silent when there is no target to compare against', () => {
    expect(codes({ proteinTargetG: null })).not.toContain('PROTEIN_SHORTFALL');
  });
});

describe('weight stall', () => {
  it('fires when weight barely moves on a fat-loss goal', () => {
    expect(codes({ weightChangeKg: 0.1 })).toContain('WEIGHT_STALL');
  });

  it('does not fire for a muscle-gain goal, where holding weight is not a stall', () => {
    expect(codes({ weightChangeKg: 0.1, goal: 'MUSCLE_GAIN' })).not.toContain('WEIGHT_STALL');
  });

  it('does not fire over too short a window to read a trend', () => {
    expect(codes({ weightChangeKg: 0.1, windowDays: 7 })).not.toContain('WEIGHT_STALL');
  });
});

describe('training consistency', () => {
  it('fires when sessions fall well short of the plan', () => {
    // 3 sessions against 10 expected.
    expect(codes({ workoutsCompleted: 3 })).toContain('LOW_CONSISTENCY');
  });

  it('does not fire on a small shortfall', () => {
    expect(codes({ workoutsCompleted: 8 })).not.toContain('LOW_CONSISTENCY');
  });

  it('stays silent when no training days are planned', () => {
    expect(codes({ plannedWorkoutsPerWeek: 0, workoutsCompleted: 0 })).not.toContain(
      'LOW_CONSISTENCY',
    );
  });
});

describe('sleep and budget', () => {
  it('flags sleep under seven hours', () => {
    expect(codes({ avgSleepHours: 6.2 })).toContain('SLEEP_DEFICIT');
  });

  it('does not flag adequate sleep', () => {
    expect(codes({ avgSleepHours: 7 })).not.toContain('SLEEP_DEFICIT');
  });

  it('flags a diet plan that costs more than the budget', () => {
    expect(codes({ dietCostPerDayInr: 300 })).toContain('BUDGET_OVERRUN');
  });

  it('does not flag a plan within budget', () => {
    expect(codes({ dietCostPerDayInr: 250 })).not.toContain('BUDGET_OVERRUN');
  });
});

describe('positive reinforcement', () => {
  it('recognises strong adherence rather than only correcting', () => {
    expect(codes({})).toContain('STRONG_ADHERENCE');
  });

  it('does not congratulate someone who is missing sessions', () => {
    expect(codes({ workoutsCompleted: 4 })).not.toContain('STRONG_ADHERENCE');
  });

  it('does not congratulate someone well under their protein target', () => {
    expect(codes({ avgProteinG: 120 })).not.toContain('STRONG_ADHERENCE');
  });
});

describe('prioritisation', () => {
  it('caps the list at what a person can actually act on', () => {
    const result = codes({
      avgProteinG: 90,
      avgSleepHours: 5,
      workoutsCompleted: 2,
      weightChangeKg: -3,
      dietCostPerDayInr: 400,
    });
    expect(result.length).toBeLessThanOrEqual(MAX_RECOMMENDATIONS);
  });

  it('orders by severity, keeping the safety issue first', () => {
    const result = codes({ avgProteinG: 90, avgSleepHours: 5, weightChangeKg: -3 });
    expect(result[0]).toBe('RAPID_WEIGHT_LOSS');
    expect(result.indexOf('PROTEIN_SHORTFALL')).toBeLessThan(result.indexOf('SLEEP_DEFICIT'));
  });

  it('is deterministic - same input, same recommendations', () => {
    expect(detectSignals(BASE)).toEqual(detectSignals(BASE));
  });

  it('handles a brand new user with almost no data', () => {
    const result = detectSignals({
      goal: 'FAT_LOSS',
      windowDays: 14,
      daysLogged: 0,
      workoutsCompleted: 0,
      plannedWorkoutsPerWeek: 5,
      avgProteinG: null,
      proteinTargetG: null,
      avgSleepHours: null,
      currentWeightKg: null,
      weightChangeKg: null,
      dietCostPerDayInr: null,
      budgetPerDayInr: null,
    });
    expect(result.map((s) => s.code)).toEqual(['LOGGING_GAP']);
  });
});

describe('summarizeSignals', () => {
  it('handles having nothing to flag', () => {
    expect(summarizeSignals([])).toMatch(/nothing needs changing/i);
  });

  it('leads with the top priority', () => {
    const signals = detectSignals({ ...BASE, avgProteinG: 120, avgSleepHours: 5 });
    expect(summarizeSignals(signals)).toContain(signals[0]!.title.toLowerCase());
  });
});
