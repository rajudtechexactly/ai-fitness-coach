import type { RequestHandler } from 'express';
import { dietService } from './diet.service.js';

export const generateDiet: RequestHandler = async (req, res) => {
  const result = await dietService.generate(req.user!.id);
  res.status(201).json(result);
};

export const getDiet: RequestHandler = async (req, res) => {
  const result = await dietService.getActive(req.user!.id);
  res.status(200).json(result);
};
