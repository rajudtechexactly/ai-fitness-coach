import type { RequestHandler } from 'express';
import { z } from 'zod';
import {
  progressEntrySchema,
  type ProgressEntriesResponse,
  type ProgressEntryResponse,
  type ProgressSummaryResponse,
} from '@fitness/shared';
import { progressService } from './progress.service.js';

export const listEntries: RequestHandler = async (req, res) => {
  const entries = await progressService.listEntries(req.user!.id);
  res.status(200).json({ entries } satisfies ProgressEntriesResponse);
};

export const upsertEntry: RequestHandler = async (req, res) => {
  const input = progressEntrySchema.parse(req.body);
  const entry = await progressService.upsertEntry(req.user!.id, input);
  res.status(200).json({ entry } satisfies ProgressEntryResponse);
};

const summaryQuery = z.object({ days: z.coerce.number().int().min(1).max(365).default(30) });

export const getSummary: RequestHandler = async (req, res) => {
  const { days } = summaryQuery.parse(req.query);
  const summary = await progressService.summary(req.user!.id, days);
  res.status(200).json({ summary } satisfies ProgressSummaryResponse);
};
