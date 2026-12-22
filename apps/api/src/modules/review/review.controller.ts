import type { RequestHandler } from 'express';
import { z } from 'zod';
import {
  isoDateSchema,
  type WeeklyReviewHistoryResponse,
  type WeeklyReviewResponse,
} from '@fitness/shared';
import { reviewService } from './review.service.js';

const generateBody = z.object({ date: isoDateSchema.optional() });

export const generateReview: RequestHandler = async (req, res) => {
  const { date } = generateBody.parse(req.body ?? {});
  const review = await reviewService.generate(req.user!.id, date);
  res.status(201).json({ review } satisfies WeeklyReviewResponse);
};

export const getReview: RequestHandler = async (req, res) => {
  const review = await reviewService.getLatest(req.user!.id);
  res.status(200).json({ review } satisfies WeeklyReviewResponse);
};

const historyQuery = z.object({ limit: z.coerce.number().int().min(1).max(52).default(8) });

export const getReviewHistory: RequestHandler = async (req, res) => {
  const { limit } = historyQuery.parse(req.query);
  const reviews = await reviewService.history(req.user!.id, limit);
  res.status(200).json({ reviews } satisfies WeeklyReviewHistoryResponse);
};
