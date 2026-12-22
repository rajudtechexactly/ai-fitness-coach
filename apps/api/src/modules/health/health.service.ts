import type { HealthResponse } from '@fitness/shared';
import { prisma } from '../../lib/prisma.js';
import { logger } from '../../lib/logger.js';

/**
 * Health service. Framework-agnostic: no req/res in sight.
 *
 * Liveness and readiness answer genuinely different questions, and conflating
 * them causes real outages:
 *   liveness  - is this process healthy enough to keep running? If the DATABASE
 *               is down, restarting this container does NOT help, so liveness
 *               must still pass or the orchestrator will crash-loop every
 *               replica during a database incident.
 *   readiness - can this instance serve a request right now? With the database
 *               down the answer is no, so it must fail and be pulled out of the
 *               load balancer until the dependency recovers.
 */
export class HealthService {
  /** Process is up. Deliberately checks NO dependencies. */
  live(): { status: 'ok'; uptimeSeconds: number } {
    return { status: 'ok', uptimeSeconds: Math.round(process.uptime()) };
  }

  /** Full check including dependencies. `ready` drives the HTTP status code. */
  async check(): Promise<HealthResponse & { ready: boolean }> {
    let db: HealthResponse['db'] = 'up';
    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch (err) {
      db = 'down';
      logger.error({ err }, 'Health check: database unreachable');
    }

    const ready = db === 'up';
    return {
      // Reflects real state. This previously reported 'ok' even with the
      // database down, so a load balancer kept routing to a broken instance.
      status: ready ? 'ok' : 'degraded',
      service: 'ai-fitness-coach-api',
      timestamp: new Date().toISOString(),
      db,
      ready,
    };
  }
}

export const healthService = new HealthService();
