import type { RequestHandler } from 'express';
import {
  DayOfWeek,
  updateDayExercisesSchema,
  updateScheduleSchema,
  type WorkoutPlanResponse,
} from '@fitness/shared';
import { z } from 'zod';
import { workoutService } from './workout.service.js';

export const generateWorkout: RequestHandler = async (req, res) => {
  const plan = await workoutService.generate(req.user!.id);
  res.status(201).json({ plan } satisfies WorkoutPlanResponse);
};

export const getWorkout: RequestHandler = async (req, res) => {
  const plan = await workoutService.getActive(req.user!.id);
  res.status(200).json({ plan } satisfies WorkoutPlanResponse);
};

/** Curated exercises available for swaps and additions. */
export const getExerciseLibrary: RequestHandler = (_req, res) => {
  res.status(200).json(workoutService.library());
};

const dayParamSchema = z.object({ day: z.nativeEnum(DayOfWeek) });

/** Replace one day's exercises - covers add, remove, reorder and edit. */
export const putDayExercises: RequestHandler = async (req, res) => {
  const { day } = dayParamSchema.parse(req.params);
  const input = updateDayExercisesSchema.parse(req.body);
  const plan = await workoutService.updateDayExercises(req.user!.id, day, input);
  res.status(200).json({ plan } satisfies WorkoutPlanResponse);
};

/** Rewrite which session type sits on which weekday. */
export const putSchedule: RequestHandler = async (req, res) => {
  const input = updateScheduleSchema.parse(req.body);
  const plan = await workoutService.updateSchedule(req.user!.id, input);
  res.status(200).json({ plan } satisfies WorkoutPlanResponse);
};
