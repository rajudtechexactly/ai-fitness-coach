import { describe, expect, it } from 'vitest';
import { Goal, GymExperience } from '@fitness/shared';
import { COACH_PERSONA } from './persona.js';
import { NOT_RECORDED, factsBlock, formatValue, listBlock } from './format.js';
import { toAscii } from './template.js';
import { PROMPT_REGISTRY } from './index.js';
import { weeklyReviewPrompt } from './templates/weekly-review.prompt.js';
import { dietExplanationPrompt } from './templates/diet-explanation.prompt.js';
import { workoutExplanationPrompt } from './templates/workout-explanation.prompt.js';
import { coachChatPrompt } from './templates/coach-chat.prompt.js';

describe('format', () => {
  it('marks null, undefined and empty values as not recorded', () => {
    expect(formatValue(null)).toBe(NOT_RECORDED);
    expect(formatValue(undefined)).toBe(NOT_RECORDED);
    expect(formatValue('')).toBe(NOT_RECORDED);
    expect(formatValue(Number.NaN)).toBe(NOT_RECORDED);
  });

  it('does not treat zero as missing', () => {
    expect(formatValue(0, 'kg')).toBe('0 kg');
    expect(formatValue(false)).toBe('no');
  });

  it('appends units and rounds float noise to one decimal', () => {
    expect(formatValue(82, 'kg')).toBe('82 kg');
    expect(formatValue(82.44444, 'kg')).toBe('82.4 kg');
  });

  it('attaches percent without a space', () => {
    expect(formatValue(57, '%')).toBe('57%');
  });

  it('renders delimited blocks', () => {
    expect(factsBlock('week_facts', [{ label: 'Days', value: 5 }])).toBe(
      '<week_facts>\n- Days: 5\n</week_facts>',
    );
    expect(listBlock('meals', [])).toBe('<meals>\n- none\n</meals>');
  });
});

describe('toAscii', () => {
  it('replaces the punctuation that caused JSON mojibake in M7', () => {
    expect(toAscii('you’re down 1 kg — nice…')).toBe("you're down 1 kg - nice...");
  });

  it('converts the rupee glyph models emit despite the persona rule', () => {
    expect(toAscii('costs ₹84.6 per day')).toBe('costs Rs 84.6 per day');
  });

  it('drops emoji and any other stray non-ASCII', () => {
    expect(toAscii('great work 💪 keep going')).toBe('great work keep going');
  });

  it('leaves plain ASCII untouched', () => {
    expect(toAscii('Aim for 168 g of protein a day.')).toBe('Aim for 168 g of protein a day.');
  });
});

describe('prompt registry invariants', () => {
  const templates = Object.values(PROMPT_REGISTRY);

  it('has unique template ids', () => {
    const ids = templates.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('versions every template', () => {
    for (const t of templates) expect(t.version).toBeGreaterThanOrEqual(1);
  });
});

/** Render every template once with representative input for cross-cutting checks. */
const rendered = [
  weeklyReviewPrompt.render({
    goal: Goal.RECOMPOSITION,
    proteinTargetG: 160,
    weekStartDate: '2026-07-13',
    weekEndDate: '2026-07-19',
    daysCheckedIn: 5,
    workoutsCompleted: 4,
    workoutConsistencyPct: 57,
    weightChangeKg: -0.6,
    avgProteinG: 132,
    avgSleepHours: 6.4,
  }),
  dietExplanationPrompt.render({
    goal: Goal.RECOMPOSITION,
    targetCalories: 2100,
    targetProteinG: 160,
    targetCarbsG: 210,
    targetFatG: 60,
    planCalories: 2087,
    planProteinG: 158,
    estimatedDailyCostInr: 180,
    meals: [{ name: 'Breakfast', items: '3 eggs, 2 roti', calories: 480, proteinG: 28 }],
  }),
  workoutExplanationPrompt.render({
    goal: Goal.RECOMPOSITION,
    experienceLevel: GymExperience.BEGINNER,
    daysPerWeek: 5,
    splitName: 'Push / Pull / Legs / Upper / Lower',
    sessions: [{ dayLabel: 'Monday', focus: 'PUSH', exercises: 'Bench press, Overhead press' }],
  }),
];

describe('every structured prompt', () => {
  it('applies the shared persona so guardrails cannot be skipped', () => {
    for (const r of rendered) {
      expect(r.system).toContain('AI Fitness Coach');
      expect(r.system).toContain('only source of truth');
      expect(r.system).toContain('not a doctor');
    }
  });

  it('tags output with template id and version for traceability', () => {
    for (const r of rendered) {
      expect(r.templateId).toBeTruthy();
      expect(r.templateVersion).toBe(1);
    }
  });

  it('emits ASCII only, per project convention', () => {
    for (const r of rendered) {
      // eslint-disable-next-line no-control-regex
      expect(r.system).toMatch(/^[\x00-\x7F]*$/);
      // eslint-disable-next-line no-control-regex
      expect(r.prompt).toMatch(/^[\x00-\x7F]*$/);
    }
  });

  it('renders deterministically - same input, same prompt', () => {
    const input = {
      goal: Goal.FAT_LOSS,
      experienceLevel: GymExperience.BEGINNER,
      daysPerWeek: 3,
      splitName: 'Full body',
      sessions: [{ dayLabel: 'Monday', focus: 'FULL_BODY', exercises: 'Squat' }],
    };
    expect(workoutExplanationPrompt.render(input)).toEqual(
      workoutExplanationPrompt.render(input),
    );
  });
});

describe('weeklyReviewPrompt', () => {
  it('passes computed numbers through verbatim so the model never recalculates', () => {
    const r = rendered[0]!;
    expect(r.prompt).toContain('Weight change over the week: -0.6 kg');
    expect(r.prompt).toContain('Average daily protein: 132 g');
    expect(r.prompt).toContain('Days checked in: 5 of 7');
  });

  it('marks missing metrics explicitly rather than omitting them', () => {
    const r = weeklyReviewPrompt.render({
      goal: Goal.FAT_LOSS,
      proteinTargetG: null,
      weekStartDate: '2026-07-13',
      weekEndDate: '2026-07-19',
      daysCheckedIn: 0,
      workoutsCompleted: 0,
      workoutConsistencyPct: null,
      weightChangeKg: null,
      avgProteinG: null,
      avgSleepHours: null,
    });
    expect(r.prompt).toContain(`Average sleep: ${NOT_RECORDED}`);
    expect(r.prompt).toContain(`Weight change over the week: ${NOT_RECORDED}`);
  });

  it('accepts output matching the schema and rejects out-of-range shapes', () => {
    const valid = {
      reportText: 'You trained four times this week, which is solid.',
      recommendations: [
        { title: 'Keep the streak', detail: 'Hold this training rhythm.', tone: 'positive' },
        { title: 'Add protein', detail: 'Add a bowl of dal at lunch.', tone: 'improve' },
      ],
    };
    expect(weeklyReviewPrompt.outputSchema.safeParse(valid).success).toBe(true);

    // Fewer than two recommendations is not useful coaching.
    expect(
      weeklyReviewPrompt.outputSchema.safeParse({
        ...valid,
        recommendations: valid.recommendations.slice(0, 1),
      }).success,
    ).toBe(false);

    // An unknown tone would break the UI's colour mapping.
    expect(
      weeklyReviewPrompt.outputSchema.safeParse({
        ...valid,
        recommendations: [{ title: 'x', detail: 'y', tone: 'urgent' }],
      }).success,
    ).toBe(false);
  });
});

describe('dietExplanationPrompt', () => {
  it('forbids the model from redesigning the plan', () => {
    const r = rendered[1]!;
    expect(r.system).toContain('Do not redesign it');
    expect(r.system).toContain('Never suggest replacing a meal');
  });

  it('includes plan totals and per-meal detail', () => {
    const r = rendered[1]!;
    expect(r.prompt).toContain('Plan calories: 2087 kcal');
    expect(r.prompt).toContain('Breakfast: 3 eggs, 2 roti (480 kcal, 28 g protein)');
  });
});

describe('coachChatPrompt', () => {
  it('builds a system prompt carrying the user snapshot', () => {
    const system = coachChatPrompt.renderSystem({
      goal: Goal.RECOMPOSITION,
      experienceLevel: GymExperience.BEGINNER,
      currentWeightKg: 82.5,
      heightCm: 175,
      targetCalories: 2100,
      targetProteinG: 160,
      trainingDaysPerWeek: 5,
    });
    expect(system).toContain('AI Fitness Coach');
    expect(system).toContain('Current weight: 82.5 kg');
    expect(system).toContain('Daily protein target: 160 g');
  });
});

describe('COACH_PERSONA', () => {
  it('states the safety guardrails the whole app depends on', () => {
    expect(COACH_PERSONA).toContain('Never invent');
    expect(COACH_PERSONA).toContain('not recorded');
    expect(COACH_PERSONA).toContain('crash diets');
  });
});
