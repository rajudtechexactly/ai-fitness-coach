import { describe, expect, it } from 'vitest';
import { app, request } from '../test/helpers.js';
import { apiRouter } from './routes.js';

/**
 * Systematic authentication sweep.
 *
 * Rather than trusting that each router remembered `requireAuth`, this walks
 * the ACTUAL Express route table and asserts every endpoint rejects an
 * unauthenticated request - except a small, explicitly listed set of public
 * routes. A new route added without auth fails this test automatically, which
 * is the point: the guard should not depend on anyone remembering to write a
 * test for it.
 */

/** Endpoints that are public by design. Anything else must require a session. */
const PUBLIC_ROUTES = new Set([
  'GET /health',
  'GET /health/live',
  'GET /health/ready',
  'POST /auth/register',
  'POST /auth/login',
  // Refresh authenticates via the refresh cookie, not the access token.
  'POST /auth/refresh',
  'POST /auth/logout',
]);

interface DiscoveredRoute {
  method: string;
  path: string;
}

/** Walk the mounted router tree and collect every concrete route. */
function discoverRoutes(): DiscoveredRoute[] {
  const found: DiscoveredRoute[] = [];

  const walk = (layer: any, prefix: string): void => {
    if (layer.route) {
      // A mounted router's root route yields '/health/'; normalise the trailing
      // slash so paths match the allowlist and read naturally.
      const raw = prefix + layer.route.path;
      const routePath = raw.length > 1 ? raw.replace(/\/$/, '') : raw;
      for (const [method, enabled] of Object.entries(layer.route.methods)) {
        if (enabled && method !== '_all') {
          found.push({ method: method.toUpperCase(), path: routePath });
        }
      }
      return;
    }
    if (layer.name === 'router' && layer.handle?.stack) {
      // Recover the mount path from the layer's regexp source.
      const source: string = layer.regexp?.source ?? '';
      const match = /^\^\\\/([^\\]+)/.exec(source);
      const mount = match?.[1] ? `/${match[1]}` : '';
      for (const child of layer.handle.stack) walk(child, prefix + mount);
    }
  };

  for (const layer of (apiRouter as any).stack) walk(layer, '');
  return found;
}

/** A body that passes basic shape checks, so a 400 does not mask a missing 401. */
function sampleBody(path: string): Record<string, unknown> {
  if (path.includes('coach/ask')) return { message: 'hello' };
  if (path.includes('knowledge/search')) return { query: 'protein' };
  if (path.includes('checkin')) return { workoutCompleted: true };
  return {};
}

describe('authentication coverage', () => {
  const routes = discoverRoutes();

  it('discovers the mounted route table', () => {
    // Guards the walker itself: if this ever returns nothing, the sweep below
    // would vacuously pass and prove nothing.
    expect(routes.length).toBeGreaterThan(20);
  });

  it('has no unexpected public routes', () => {
    // Every entry in PUBLIC_ROUTES must correspond to a real route, so the
    // allowlist cannot quietly rot as routes are renamed.
    const actual = new Set(routes.map((r) => `${r.method} ${r.path}`));
    for (const declared of PUBLIC_ROUTES) {
      expect(actual, `${declared} is allowlisted but does not exist`).toContain(declared);
    }
  });

  it.each(
    discoverRoutes()
      .filter((r) => !PUBLIC_ROUTES.has(`${r.method} ${r.path}`))
      .map((r) => [r.method, r.path] as const),
  )('%s %s requires authentication', async (method, path) => {
    // Concrete value for any :param so the route actually matches.
    const url = `/api/v1${path.replace(/:[^/]+/g, 'placeholder')}`;
    const verb = method.toLowerCase() as 'get' | 'post' | 'put' | 'delete' | 'patch';

    const res = await (verb === 'get' || verb === 'delete'
      ? request(app)[verb](url)
      : request(app)[verb](url).send(sampleBody(path)));

    expect(res.status, `${method} ${url} did not require auth`).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});
