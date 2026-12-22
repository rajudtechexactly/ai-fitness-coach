import { z } from 'zod';
import { isoDateSchema } from '../common/primitives.js';

/** Daily check-in input. Only workoutCompleted is required; the rest are optional. */
export const checkinSchema = z.object({
  date: isoDateSchema.optional(), // defaults to today (user's timezone) on the server
  workoutCompleted: z.boolean(),
  weightKg: z.number().min(30).max(300).optional(),
  waterLiters: z.number().min(0).max(20).optional(),
  proteinG: z.number().min(0).max(500).optional(),
  calories: z.number().min(0).max(10000).optional(),
  sleepHours: z.number().min(0).max(24).optional(),
  energyLevel: z.number().int().min(1).max(5).optional(),
  note: z.string().max(1000).optional(),
});

export type CheckinInput = z.infer<typeof checkinSchema>;

export interface CheckinDto {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  workoutCompleted: boolean;
  weightKg: number | null;
  waterLiters: number | null;
  proteinG: number | null;
  calories: number | null;
  sleepHours: number | null;
  energyLevel: number | null;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CheckinResponse {
  checkin: CheckinDto | null;
}

export interface CheckinHistoryResponse {
  checkins: CheckinDto[];
}
