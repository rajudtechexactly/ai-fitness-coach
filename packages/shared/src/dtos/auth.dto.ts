import { z } from 'zod';
import { emailSchema, passwordSchema } from '../common/primitives.js';

/** Request bodies — validated on the backend, reused to type frontend forms. */
export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
});
export type LoginInput = z.infer<typeof loginSchema>;

/** The authenticated user shape returned to the client (never includes secrets). */
export interface AuthUser {
  id: string;
  email: string;
  createdAt: string;
}

export interface AuthResponse {
  user: AuthUser;
}
