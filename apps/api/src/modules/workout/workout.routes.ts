import { Router } from 'express';
import { asyncHandler } from '../../middleware/async-handler.js';
import { requireAuth } from '../../middleware/require-auth.js';
import { generationLimiter } from '../../middleware/rate-limit.js';
import {
  generateWorkout,
  getExerciseLibrary,
  getWorkout,
  putDayExercises,
  putSchedule,
} from './workout.controller.js';

export const workoutRouter = Router();

workoutRouter.use(requireAuth);

workoutRouter.post('/', generationLimiter, asyncHandler(generateWorkout));
workoutRouter.get('/', asyncHandler(getWorkout));

// Customisation. Not rate-limited as generation: these are cheap local writes
// with no model call, and a user reordering their week should not be throttled.
workoutRouter.get('/library', asyncHandler(getExerciseLibrary));
workoutRouter.put('/schedule', asyncHandler(putSchedule));
workoutRouter.put('/days/:day/exercises', asyncHandler(putDayExercises));
