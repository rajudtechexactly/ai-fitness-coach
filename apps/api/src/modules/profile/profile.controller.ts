import type { RequestHandler } from 'express';
import {
  profileSchema,
  type ProfileResponse,
} from '@fitness/shared';
import { profileService } from './profile.service.js';

export const getProfile: RequestHandler = async (req, res) => {
  const profile = await profileService.get(req.user!.id);
  res.status(200).json({ profile } satisfies ProfileResponse);
};

export const putProfile: RequestHandler = async (req, res) => {
  const input = profileSchema.parse(req.body);
  const profile = await profileService.save(req.user!.id, input);
  res.status(200).json({ profile } satisfies ProfileResponse);
};
