import express, { type Express } from 'express';
import cors from 'cors';
import compression from 'compression';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { corsOrigins } from './config/env.js';
import { requestLogger } from './middleware/request-logger.js';
import { PROXY_HOPS, globalLimiter } from './middleware/rate-limit.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { apiRouter } from './routes.js';

/**
 * Builds the Express app. Kept separate from server.ts so integration tests can
 * import the configured app without binding a port.
 */
export function createApp(): Express {
  const app = express();

  // We run behind nginx, which sets X-Forwarded-For. Without this, every client
  // IP would appear as the proxy's and all IP-keyed rate limits would collapse
  // into one shared bucket. A specific hop count rather than `true`: trusting
  // all proxies lets a client spoof its own IP via the header.
  app.set('trust proxy', PROXY_HOPS);

  app.use(helmet());
  // Our JSON is highly repetitive (meals, exercises, series points) so it
  // compresses very well - a workout plan measured 7.4 kB raw against 1.3 kB
  // gzipped. The default 1 kB threshold leaves genuinely small responses alone,
  // where the CPU cost would outweigh the saving.
  app.use(compression());
  app.use(cors({ origin: corsOrigins, credentials: true }));
  // Cap the body size: the largest legitimate payload is a coach message at 4kB.
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  app.use(requestLogger);

  // Broad backstop. Per-route limiters below it are stricter where it matters.
  app.use('/api/v1', globalLimiter);
  app.use('/api/v1', apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
