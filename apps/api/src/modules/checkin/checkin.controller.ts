import type { RequestHandler } from 'express';
import { z } from 'zod';
import {
  checkinSchema,
  isoDateSchema,
  type CheckinHistoryResponse,
  type CheckinResponse,
} from '@fitness/shared';
import { checkinService } from './checkin.service.js';

export const upsertCheckin: RequestHandler = async (req, res) => {
  const input = checkinSchema.parse(req.body);
  const checkin = await checkinService.upsert(req.user!.id, input);
  res.status(200).json({ checkin } satisfies CheckinResponse);
};

const dateQuery = z.object({ date: isoDateSchema.optional() });

export const getCheckin: RequestHandler = async (req, res) => {
  const { date } = dateQuery.parse(req.query);
  const checkin = await checkinService.getForDate(req.user!.id, date);
  res.status(200).json({ checkin } satisfies CheckinResponse);
};

const historyQuery = z.object({ limit: z.coerce.number().int().min(1).max(90).default(14) });

export const getHistory: RequestHandler = async (req, res) => {
  const { limit } = historyQuery.parse(req.query);
  const checkins = await checkinService.history(req.user!.id, limit);
  res.status(200).json({ checkins } satisfies CheckinHistoryResponse);
};
