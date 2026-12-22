import { z } from 'zod';

/** "HH:mm" 24-hour time-of-day (used for wake/sleep preferences). */
export const timeOfDaySchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Expected time in HH:mm (24h) format');

/** ISO date string (YYYY-MM-DD). */
export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected date in YYYY-MM-DD format');

export const emailSchema = z.string().trim().toLowerCase().email();

/** Password policy — reused by auth in Milestone 5. */
export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters'); // bcrypt input ceiling
