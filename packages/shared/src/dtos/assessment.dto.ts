import type { ActivityLevel } from '../domain/enums.js';

/** A single plain-language explanation of one computed metric. */
export interface ExplanationItem {
  metric: string;
  value: string;
  explanation: string;
}

export interface AssessmentDto {
  id: string;
  userId: string;

  // Inputs snapshot (reproducibility).
  weightKgAtCalc: number;
  heightCmAtCalc: number;
  ageAtCalc: number;
  activityLevel: ActivityLevel;

  // Computed.
  bmi: number;
  bmiCategory: string; // derived, not stored
  bmr: number;
  tdee: number;
  dailyCalories: number;
  proteinTargetG: number;
  fatTargetG: number;
  carbTargetG: number;

  createdAt: string;
}

export interface AssessmentResponse {
  assessment: AssessmentDto | null;
  explanation: ExplanationItem[];
}
