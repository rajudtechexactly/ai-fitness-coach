import { z } from 'zod';
import { isoDateSchema } from '../common/primitives.js';

export const progressPhotoSchema = z.object({
  url: z.string().url(),
  angle: z.enum(['front', 'side', 'back']),
});

export const progressEntrySchema = z
  .object({
    date: isoDateSchema.optional(),
    weightKg: z.number().min(30).max(300).optional(),
    waistCm: z.number().min(30).max(200).optional(),
    chestCm: z.number().min(30).max(200).optional(),
    armsCm: z.number().min(10).max(100).optional(),
    photos: z.array(progressPhotoSchema).max(6).optional(),
  })
  .refine(
    (v) =>
      v.weightKg !== undefined ||
      v.waistCm !== undefined ||
      v.chestCm !== undefined ||
      v.armsCm !== undefined ||
      (v.photos && v.photos.length > 0),
    { message: 'Provide at least one measurement or photo' },
  );

export type ProgressEntryInput = z.infer<typeof progressEntrySchema>;

export interface ProgressPhotoDto {
  id: string;
  url: string;
  angle: string;
}

export interface ProgressEntryDto {
  id: string;
  userId: string;
  date: string;
  weightKg: number | null;
  waistCm: number | null;
  chestCm: number | null;
  armsCm: number | null;
  photos: ProgressPhotoDto[];
  createdAt: string;
}

export interface ProgressPoint {
  date: string;
  value: number;
}

export interface ProgressStats {
  currentWeightKg: number | null;
  startWeightKg: number | null;
  weightChangeKg: number | null;
  workoutConsistencyPct: number;
  /**
   * Actual count of completed workouts in the window. Exposed because callers
   * were otherwise tempted to reconstruct it from the rounded percentage, which
   * silently produces a wrong number.
   */
  workoutsCompleted: number;
  avgProteinG: number | null;
  proteinTargetG: number | null;
  avgSleepHours: number | null;
  daysTracked: number;
}

export interface Measurements {
  weightKg: number | null;
  waistCm: number | null;
  chestCm: number | null;
  armsCm: number | null;
}

export interface ProgressSummary {
  weightSeries: ProgressPoint[];
  proteinSeries: ProgressPoint[];
  sleepSeries: ProgressPoint[];
  workoutSeries: Array<{ date: string; completed: boolean }>;
  latestMeasurements: Measurements | null;
  measurementChanges: Measurements | null;
  stats: ProgressStats;
}

export interface ProgressEntriesResponse {
  entries: ProgressEntryDto[];
}

export interface ProgressEntryResponse {
  entry: ProgressEntryDto;
}

export interface ProgressSummaryResponse {
  summary: ProgressSummary;
}
