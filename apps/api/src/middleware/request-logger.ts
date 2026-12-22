import { pinoHttp } from 'pino-http';
import { logger } from '../lib/logger.js';

/**
 * Request-scoped structured logging with an auto-generated correlation id.
 * Quiets the health check to avoid log noise.
 */
export const requestLogger = pinoHttp({
  logger,
  autoLogging: {
    ignore: (req) => req.url === '/api/v1/health',
  },
  customLogLevel: (_req, res, err) => {
    if (res.statusCode >= 500 || err) return 'error';
    if (res.statusCode >= 400) return 'warn';
    return 'info';
  },
});
