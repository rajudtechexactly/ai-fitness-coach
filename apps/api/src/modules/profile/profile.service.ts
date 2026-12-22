import type { Profile } from '@prisma/client';
import type { ProfileDto, ProfileInput } from '@fitness/shared';
import { profileRepository } from './profile.repository.js';

/** Map the Prisma row (Decimal budget) to the plain-number API DTO. */
function toProfileDto(p: Profile): ProfileDto {
  return {
    id: p.id,
    userId: p.userId,
    age: p.age,
    heightCm: p.heightCm,
    weightKg: p.weightKg,
    gender: p.gender,
    goal: p.goal,
    gymExperience: p.gymExperience,
    foodPreference: p.foodPreference,
    budgetPerDayInr: Number(p.budgetPerDayInr),
    workoutDaysPerWeek: p.workoutDaysPerWeek,
    wakeUpTime: p.wakeUpTime,
    sleepTime: p.sleepTime,
    timezone: p.timezone,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}

export const profileService = {
  async get(userId: string): Promise<ProfileDto | null> {
    const profile = await profileRepository.getByUserId(userId);
    return profile ? toProfileDto(profile) : null;
  },

  async save(userId: string, input: ProfileInput): Promise<ProfileDto> {
    const profile = await profileRepository.upsert(userId, input);
    return toProfileDto(profile);
  },
};
