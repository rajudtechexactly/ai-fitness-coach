import type { RequestHandler } from 'express';
import { healthService } from './health.service.js';

/** Controller: HTTP concern only - call the service, shape the response. */
export const getHealth: RequestHandler = async (_req, res) => {
  const result = await healthService.check();
  res.status(result.ready ? 200 : 503).json(result);
};

/**
 * Liveness probe. Never touches a dependency: a failing DB must not cause the
 * orchestrator to restart every replica, which would turn a database incident
 * into a full outage.
 */
export const getLive: RequestHandler = (_req, res) => {
  res.status(200).json(healthService.live());
};

/**
 * Readiness probe. 503 pulls this instance out of the load balancer until its
 * dependencies recover, without restarting it.
 */
export const getReady: RequestHandler = async (_req, res) => {
  const result = await healthService.check();
  res.status(result.ready ? 200 : 503).json(result);
};
