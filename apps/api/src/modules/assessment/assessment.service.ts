import type { Assessment } from '@prisma/client';
import type { AssessmentDto, AssessmentResponse } from '@fitness/shared';
import { ConflictError, NotFoundError } from '../../lib/errors.js';
import { profileRepository } from '../profile/profile.repository.js';
import { assessmentRepository } from './assessment.repository.js';
import { bmiCategory, computeAssessment } from './fitness-math.js';
import { explainAssessment } from './explain.js';

function toDto(a: Assessment): AssessmentDto {
  return {
    id: a.id,
    userId: a.userId,
    weightKgAtCalc: a.weightKgAtCalc,
    heightCmAtCalc: a.heightCmAtCalc,
    ageAtCalc: a.ageAtCalc,
    activityLevel: a.activityLevel,
    bmi: a.bmi,
    bmiCategory: bmiCategory(a.bmi),
    bmr: a.bmr,
    tdee: a.tdee,
    dailyCalories: a.dailyCalories,
    proteinTargetG: a.proteinTargetG,
    fatTargetG: a.fatTargetG,
    carbTargetG: a.carbTargetG,
    createdAt: a.createdAt.toISOString(),
  };
}

/** Rebuild explanations from stored values (deterministic, so this round-trips). */
function explanationFromDto(dto: AssessmentDto): AssessmentResponse['explanation'] {
  return explainAssessment({
    activityLevel: dto.activityLevel,
    bmi: dto.bmi,
    bmiCategory: dto.bmiCategory,
    bmr: dto.bmr,
    tdee: dto.tdee,
    dailyCalories: dto.dailyCalories,
    proteinTargetG: dto.proteinTargetG,
    fatTargetG: dto.fatTargetG,
    carbTargetG: dto.carbTargetG,
  });
}

export const assessmentService = {
  /** Compute from the user's current profile and persist a new historical row. */
  async compute(userId: string): Promise<AssessmentResponse> {
    const profile = await profileRepository.getByUserId(userId);
    if (!profile) {
      throw new ConflictError('Complete your profile before running an assessment');
    }

    const result = computeAssessment({
      weightKg: profile.weightKg,
      heightCm: profile.heightCm,
      age: profile.age,
      gender: profile.gender,
      goal: profile.goal,
      workoutDaysPerWeek: profile.workoutDaysPerWeek,
    });

    const saved = await assessmentRepository.create({
      userId,
      weightKgAtCalc: profile.weightKg,
      heightCmAtCalc: profile.heightCm,
      ageAtCalc: profile.age,
      activityLevel: result.activityLevel,
      bmi: result.bmi,
      bmr: result.bmr,
      tdee: result.tdee,
      dailyCalories: result.dailyCalories,
      proteinTargetG: result.proteinTargetG,
      fatTargetG: result.fatTargetG,
      carbTargetG: result.carbTargetG,
    });

    const dto = toDto(saved);
    return { assessment: dto, explanation: explanationFromDto(dto) };
  },

  async getLatest(userId: string): Promise<AssessmentResponse> {
    const latest = await assessmentRepository.findLatest(userId);
    if (!latest) {
      return { assessment: null, explanation: [] };
    }
    const dto = toDto(latest);
    return { assessment: dto, explanation: explanationFromDto(dto) };
  },

  /** Used by later milestones (e.g. diet planner) that need macro targets. */
  async requireLatest(userId: string): Promise<AssessmentDto> {
    const latest = await assessmentRepository.findLatest(userId);
    if (!latest) {
      throw new NotFoundError('No assessment found — run your fitness assessment first');
    }
    return toDto(latest);
  },
};
