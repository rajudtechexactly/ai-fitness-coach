import { describe, expect, it } from 'vitest';
import { ActivityLevel, Gender, Goal } from '@fitness/shared';
import {
  activityLevelFromDays,
  bmiCategory,
  calcBmi,
  calcBmr,
  computeAssessment,
  type AssessmentInput,
} from './fitness-math.js';

// Reference persona from prompt.md: 26y male, 175cm, 80kg, recomp, 5 days/week.
const persona: AssessmentInput = {
  weightKg: 80,
  heightCm: 175,
  age: 26,
  gender: Gender.MALE,
  goal: Goal.RECOMPOSITION,
  workoutDaysPerWeek: 5,
};

describe('calcBmi', () => {
  it('computes BMI to one decimal', () => {
    // 80 / (1.75^2) = 26.122... -> 26.1
    expect(calcBmi(80, 175)).toBe(26.1);
  });
});

describe('bmiCategory', () => {
  it('classifies boundaries correctly', () => {
    expect(bmiCategory(18.4)).toBe('Underweight');
    expect(bmiCategory(18.5)).toBe('Normal');
    expect(bmiCategory(24.9)).toBe('Normal');
    expect(bmiCategory(25)).toBe('Overweight');
    expect(bmiCategory(30)).toBe('Obese');
  });
});

describe('calcBmr (Mifflin-St Jeor)', () => {
  it('matches the male formula', () => {
    // 10*80 + 6.25*175 - 5*26 + 5 = 1768.75
    expect(calcBmr({ weightKg: 80, heightCm: 175, age: 26, gender: Gender.MALE })).toBeCloseTo(
      1768.75,
      2,
    );
  });

  it('applies the female constant', () => {
    // male - female constant difference is 166 (+5 vs -161)
    const male = calcBmr({ weightKg: 80, heightCm: 175, age: 26, gender: Gender.MALE });
    const female = calcBmr({ weightKg: 80, heightCm: 175, age: 26, gender: Gender.FEMALE });
    expect(male - female).toBe(166);
  });
});

describe('activityLevelFromDays', () => {
  it('maps workout days to activity levels', () => {
    expect(activityLevelFromDays(0)).toBe(ActivityLevel.SEDENTARY);
    expect(activityLevelFromDays(2)).toBe(ActivityLevel.LIGHT);
    expect(activityLevelFromDays(4)).toBe(ActivityLevel.MODERATE);
    expect(activityLevelFromDays(5)).toBe(ActivityLevel.ACTIVE);
    expect(activityLevelFromDays(7)).toBe(ActivityLevel.VERY_ACTIVE);
  });
});

describe('computeAssessment', () => {
  const r = computeAssessment(persona);

  it('produces the expected headline numbers for the persona', () => {
    expect(r.bmi).toBe(26.1);
    expect(r.bmiCategory).toBe('Overweight');
    expect(r.bmr).toBe(1769); // round(1768.75)
    expect(r.activityLevel).toBe(ActivityLevel.ACTIVE);
    // TDEE = 1768.75 * 1.725 = 3051.09 -> 3051
    expect(r.tdee).toBe(3051);
    // recomp offset -250 -> 2801
    expect(r.dailyCalories).toBe(2801);
    // protein 2.0 g/kg * 80 = 160
    expect(r.proteinTargetG).toBe(160);
  });

  it('keeps calories in a deficit for recomposition', () => {
    expect(r.dailyCalories).toBeLessThan(r.tdee);
  });

  it('macro calories reconcile with daily calories (within rounding)', () => {
    const macroCalories = r.proteinTargetG * 4 + r.fatTargetG * 9 + r.carbTargetG * 4;
    expect(Math.abs(macroCalories - r.dailyCalories)).toBeLessThan(15);
  });

  it('never sets calories below BMR', () => {
    const aggressiveCut = computeAssessment({
      ...persona,
      goal: Goal.FAT_LOSS,
      workoutDaysPerWeek: 0, // low TDEE + big deficit would dip under BMR without the floor
    });
    expect(aggressiveCut.dailyCalories).toBeGreaterThanOrEqual(aggressiveCut.bmr);
  });

  it('orders goals by calories: fat-loss < maintenance < muscle-gain', () => {
    const fat = computeAssessment({ ...persona, goal: Goal.FAT_LOSS });
    const maint = computeAssessment({ ...persona, goal: Goal.MAINTENANCE });
    const gain = computeAssessment({ ...persona, goal: Goal.MUSCLE_GAIN });
    expect(fat.dailyCalories).toBeLessThan(maint.dailyCalories);
    expect(maint.dailyCalories).toBeLessThan(gain.dailyCalories);
  });
});
