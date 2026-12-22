import { createApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';
import { prisma } from './lib/prisma.js';

/**
 * How long to let in-flight requests finish before forcing exit. Must sit
 * comfortably below the orchestrator's termination grace period (Kubernetes
 * defaults to 30s) so we exit on our own terms rather than being SIGKILLed.
 */
const SHUTDOWN_TIMEOUT_MS = 15_000;

async function bootstrap(): Promise<void> {
  const app = createApp();

  const server = app.listen(env.API_PORT, () => {
    logger.info(`API listening on port ${env.API_PORT} (${env.NODE_ENV})`);
  });

  let shuttingDown = false;

  const shutdown = async (signal: string): Promise<void> => {
    // A second signal during shutdown must not start a second teardown.
    if (shuttingDown) {
      logger.warn(`${signal} received again; shutdown already in progress`);
      return;
    }
    shuttingDown = true;
    logger.info(`${signal} received, shutting down gracefully`);

    // Never hang a deploy: if draining stalls, exit non-zero so the failure is
    // visible rather than waiting to be killed.
    const forceExit = setTimeout(() => {
      logger.error('Shutdown timed out; forcing exit');
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS);
    forceExit.unref();

    try {
      // Stop accepting new connections, then WAIT for in-flight requests. The
      // previous version did not await this, so every deploy dropped whatever
      // was mid-flight - including a 2-minute coach generation.
      await new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
      logger.info('HTTP server closed; no requests in flight');

      await prisma.$disconnect();
      logger.info('Database connections closed');

      clearTimeout(forceExit);
      process.exit(0);
    } catch (err) {
      logger.error({ err }, 'Error during graceful shutdown');
      clearTimeout(forceExit);
      process.exit(1);
    }
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  // A rejection nobody handled leaves the process in an unknown state. Log it
  // loudly and shut down cleanly rather than continuing to serve traffic.
  process.on('unhandledRejection', (reason) => {
    logger.error({ reason }, 'Unhandled promise rejection');
    void shutdown('unhandledRejection');
  });

  process.on('uncaughtException', (err) => {
    logger.fatal({ err }, 'Uncaught exception');
    void shutdown('uncaughtException');
  });
}

bootstrap().catch((err) => {
  logger.error({ err }, 'Fatal error during startup');
  process.exit(1);
});
