import type { RequestHandler } from 'express';
import { assessmentService } from './assessment.service.js';

export const computeAssessment: RequestHandler = async (req, res) => {
  const result = await assessmentService.compute(req.user!.id);
  res.status(201).json(result);
};

export const getAssessment: RequestHandler = async (req, res) => {
  const result = await assessmentService.getLatest(req.user!.id);
  res.status(200).json(result);
};
