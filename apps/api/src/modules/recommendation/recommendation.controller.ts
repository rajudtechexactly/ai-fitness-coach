import type { RequestHandler } from 'express';
import { recommendationService } from './recommendation.service.js';

/** Proactive recommendations for the authenticated user. */
export const getRecommendations: RequestHandler = async (req, res) => {
  res.status(200).json(await recommendationService.getFor(req.user!.id));
};
