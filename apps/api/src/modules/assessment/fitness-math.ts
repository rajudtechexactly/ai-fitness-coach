import { ActivityLevel, Gender, Goal } from '@fitness/shared';

/**
 * Pure fitness calculations. No side effects, no I/O — fully unit-testable.
 * These numbers must be trustworthy, so they are computed here (never by the LLM).
 * References: Mifflin-St Jeor (1990) for BMR; standard activity multipliers.
 */

export interface AssessmentInput {
  weightKg: number;
  heightCm: number;
  age: number;
  gender: Gender;
  goal: Goal;
  workoutDaysPerWeek: number;
}

export interface AssessmentResult {
  activityLevel: ActivityLevel;
  bmi: number;
  bmiCategory: string;
  bmr: number;
  tdee: number;
  dailyCalories: number;
  proteinTargetG: number;
  fatTargetG: number;
  carbTargetG: number;
}

const ACTIVITY_FACTOR: Record<ActivityLevel, number> = {
  SEDENTARY: 1.2,
  LIGHT: 1.375,
  MODERATE: 1.55,
  ACTIVE: 1.725,
  VERY_ACTIVE: 1.9,
};

/** Calorie adjustment applied to TDEE, by goal. */
const GOAL_CALORIE_OFFSET: Record<Goal, number> = {
  FAT_LOSS: -500,
  RECOMPOSITION: -250,
  MUSCLE_GAIN: +300,
  MAINTENANCE: 0,
};

/** Protein grams per kg bodyweight, by goal (high & muscle-sparing). */
const PROTEIN_G_PER_KG: Record<Goal, number> = {
  FAT_LOSS: 1.8,
  RECOMPOSITION: 2.0,
  MUSCLE_GAIN: 2.0,
  MAINTENANCE: 1.6,
};

const round = (n: number): number => Math.round(n);
const round1 = (n: number): number => Math.round(n * 10) / 10;

export function calcBmi(weightKg: number, heightCm: number): number {
  const heightM = heightCm / 100;
  return round1(weightKg / (heightM * heightM));
}

export function bmiCategory(bmi: number): string {
  if (bmi < 18.5) return 'Underweight';
  if (bmi < 25) return 'Normal';
  if (bmi < 30) return 'Overweight';
  return 'Obese';
}

/** Mifflin-St Jeor. For OTHER we use the midpoint of the male/female constants. */
export function calcBmr(input: {
  weightKg: number;
  heightCm: number;
  age: number;
  gender: Gender;
}): number {
  const base = 10 * input.weightKg + 6.25 * input.heightCm - 5 * input.age;
  const genderConstant =
    input.gender === Gender.MALE ? 5 : input.gender === Gender.FEMALE ? -161 : -78;
  return base + genderConstant;
}

export function activityLevelFromDays(workoutDaysPerWeek: number): ActivityLevel {
  if (workoutDaysPerWeek <= 0) return ActivityLevel.SEDENTARY;
  if (workoutDaysPerWeek <= 2) return ActivityLevel.LIGHT;
  if (workoutDaysPerWeek <= 4) return ActivityLevel.MODERATE;
  if (workoutDaysPerWeek <= 6) return ActivityLevel.ACTIVE;
  return ActivityLevel.VERY_ACTIVE;
}

/** Full assessment from profile inputs. Intermediate precision kept; outputs rounded. */
export function computeAssessment(input: AssessmentInput): AssessmentResult {
  const activityLevel = activityLevelFromDays(input.workoutDaysPerWeek);
  const bmiRaw = input.weightKg / ((input.heightCm / 100) * (input.heightCm / 100));
  const bmrRaw = calcBmr(input);
  const tdeeRaw = bmrRaw * ACTIVITY_FACTOR[activityLevel];

  // Goal-adjusted calories, never below BMR (safety floor).
  const caloriesRaw = Math.max(bmrRaw, tdeeRaw + GOAL_CALORIE_OFFSET[input.goal]);

  // Macros: protein from bodyweight, fat = 25% of calories, carbs fill remainder.
  const proteinRaw = PROTEIN_G_PER_KG[input.goal] * input.weightKg;
  const fatRaw = (caloriesRaw * 0.25) / 9;
  const carbsRaw = Math.max(0, (caloriesRaw - proteinRaw * 4 - fatRaw * 9) / 4);

  return {
    activityLevel,
    bmi: round1(bmiRaw),
    bmiCategory: bmiCategory(round1(bmiRaw)),
    bmr: round(bmrRaw),
    tdee: round(tdeeRaw),
    dailyCalories: round(caloriesRaw),
    proteinTargetG: round(proteinRaw),
    fatTargetG: round(fatRaw),
    carbTargetG: round(carbsRaw),
  };
}
