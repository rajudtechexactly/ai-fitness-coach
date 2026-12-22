import { pino } from 'pino';
import { env, isProduction } from '../config/env.js';

/**
 * Structured application logger. In development we pretty-print; in production
 * we emit JSON for log aggregators. Every AI call and request will log through this.
 */
export const logger = pino({
  level: env.LOG_LEVEL,
  transport: isProduction
    ? undefined
    : {
        target: 'pino-pretty',
        options: { colorize: true, translateTime: 'SYS:HH:MM:ss', ignore: 'pid,hostname' },
      },
});
