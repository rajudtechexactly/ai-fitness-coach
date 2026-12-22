import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import type { ApiError } from '@fitness/shared';
import { AppError } from '../lib/errors.js';
import { logger } from '../lib/logger.js';

/**
 * 404 fallthrough for unmatched routes.
 *
 * The requested path is deliberately NOT echoed back. Reflecting arbitrary
 * user-controlled input into a response is a habit worth avoiding even where
 * JSON encoding makes it harmless today - the method alone is enough for a
 * client to debug, and the full path is in the logs.
 */
export const notFoundHandler: RequestHandler = (req, res) => {
  logger.debug({ method: req.method, url: req.originalUrl }, 'Route not found');
  const body: ApiError = {
    error: { code: 'NOT_FOUND', message: `Route not found for ${req.method}` },
  };
  res.status(404).json(body);
};

/** body-parser errors are plain Errors with a `type` discriminator. */
function isBodyParserError(err: unknown): err is Error & { type: string } {
  return (
    err instanceof Error &&
    'type' in err &&
    typeof (err as { type: unknown }).type === 'string' &&
    (err as { type: string }).type.startsWith('entity.')
  );
}

/**
 * Central error handler. Maps typed AppErrors, ZodErrors and body-parser
 * failures to clean responses; anything unexpected becomes a 500 without
 * leaking internals.
 */
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    const body: ApiError = {
      error: { code: err.code, message: err.message, details: err.details },
    };
    res.status(err.statusCode).json(body);
    return;
  }

  if (err instanceof ZodError) {
    const body: ApiError = {
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      },
    };
    res.status(400).json(body);
    return;
  }

  // body-parser failures arrive here as generic errors carrying a `type`.
  // Without this they became opaque 500s, which is both wrong (the client's
  // request was malformed, not our server) and unhelpful to the caller.
  if (isBodyParserError(err)) {
    const tooLarge = err.type === 'entity.too.large';
    const body: ApiError = {
      error: {
        code: tooLarge ? 'PAYLOAD_TOO_LARGE' : 'MALFORMED_JSON',
        message: tooLarge
          ? 'Request body is too large.'
          : 'Request body could not be parsed as JSON.',
      },
    };
    res.status(tooLarge ? 413 : 400).json(body);
    return;
  }

  logger.error({ err }, 'Unhandled error');
  const body: ApiError = {
    error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred' },
  };
  res.status(500).json(body);
};
