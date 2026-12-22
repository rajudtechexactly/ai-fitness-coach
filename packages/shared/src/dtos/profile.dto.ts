import { z } from 'zod';
import {
  FoodPreference,
  Gender,
  Goal,
  GymExperience,
} from '../domain/enums.js';
import { timeOfDaySchema } from '../common/primitives.js';

/**
 * Onboarding profile input. Bounds are deliberately generous but guard against
 * nonsense that would break the downstream fitness calculations (M7).
 */
export const profileSchema = z.object({
  age: z.number().int().min(13).max(100),
  heightCm: z.number().min(100).max(250),
  weightKg: z.number().min(30).max(300),
  gender: z.nativeEnum(Gender),
  goal: z.nativeEnum(Goal),
  gymExperience: z.nativeEnum(GymExperience),
  foodPreference: z.nativeEnum(FoodPreference),
  budgetPerDayInr: z.number().min(0).max(100000),
  workoutDaysPerWeek: z.number().int().min(0).max(7),
  wakeUpTime: timeOfDaySchema,
  sleepTime: timeOfDaySchema,
  timezone: z.string().min(1).default('Asia/Kolkata'),
});

export type ProfileInput = z.infer<typeof profileSchema>;

/** API response shape — budget is a plain number, timestamps are ISO strings. */
export interface ProfileDto {
  id: string;
  userId: string;
  age: number;
  heightCm: number;
  weightKg: number;
  gender: Gender;
  goal: Goal;
  gymExperience: GymExperience;
  foodPreference: FoodPreference;
  budgetPerDayInr: number;
  workoutDaysPerWeek: number;
  wakeUpTime: string;
  sleepTime: string;
  timezone: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProfileResponse {
  profile: ProfileDto | null;
}
