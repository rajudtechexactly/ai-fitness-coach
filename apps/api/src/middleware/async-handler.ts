import type { RequestHandler } from 'express';

/**
 * Wraps async route handlers so rejected promises flow to the error middleware
 * instead of crashing the process. Keeps controllers free of try/catch.
 */
export const asyncHandler =
  (handler: RequestHandler): RequestHandler =>
  (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
