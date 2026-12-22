import rateLimit, { MemoryStore, ipKeyGenerator, type Options } from 'express-rate-limit';
import type { Request, Response } from 'express';
import { isProduction } from '../config/env.js';
import { logger } from '../lib/logger.js';

/**
 * Rate limiting.
 *
 * Three distinct risks need three different limiters, because "requests per IP"
 * is the wrong unit for two of them:
 *
 *  1. CREDENTIAL BRUTE FORCE on login - must be keyed by IP, since the attacker
 *     is unauthenticated by definition.
 *  2. LLM COST ABUSE - must be keyed by USER, not IP. Every coach message, RAG
 *     search and review generation costs real money at the provider, and one
 *     authenticated account behind a shared NAT could otherwise drain the
 *     budget while looking like ordinary traffic.
 *  3. GENERAL API FLOODING - a broad backstop.
 *
 * Counters are in-memory, which is correct for a single instance but resets on
 * restart and is not shared across replicas. Scaling horizontally requires a
 * shared store (Redis); see the note on `store` below.
 */

/** Trust the count of proxies in front of us so client IPs are real. */
export const PROXY_HOPS = 1;

function keyByUser(req: Request): string {
  // Authenticated: charge the account.
  if (req.user?.id) return `user:${req.user.id}`;

  // Unauthenticated fallback. `ipKeyGenerator` rather than raw req.ip: a single
  // IPv6 customer is typically allocated a whole /64, so keying on the full
  // address would let an attacker sidestep the limit entirely by rotating
  // through addresses they already control. The helper normalises to a subnet.
  return `ip:${ipKeyGenerator(req.ip ?? 'unknown')}`;
}

function onLimitReached(req: Request, res: Response, name: string): void {
  logger.warn(
    { rateLimit: { limiter: name, ip: req.ip, userId: req.user?.id, path: req.path } },
    'Rate limit exceeded',
  );
  res.status(429).json({
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many requests. Please slow down and try again shortly.',
    },
  });
}

/**
 * Stores are held explicitly so tests can reset counters between cases.
 * In-memory means counters are per-instance and reset on restart; a horizontally
 * scaled deployment needs a shared store (Redis) or each replica enforces its
 * own separate limit.
 */
const stores: MemoryStore[] = [];

/** Clear all counters. Test-only. */
export function resetRateLimits(): void {
  for (const store of stores) store.resetAll?.();
}

function build(name: string, options: Partial<Options>) {
  const store = new MemoryStore();
  stores.push(store);
  return rateLimit({
    store,
    standardHeaders: 'draft-7', // RateLimit-* headers so clients can back off
    legacyHeaders: false,
    handler: (req, res) => onLimitReached(req, res, name),
    // Limits would otherwise make local development and the integration suite
    // fail in confusing ways. The limiters themselves are still exercised by
    // their own tests, which enable them explicitly.
    skip: () => !isProduction && process.env.RATE_LIMIT_ENABLED !== 'true',
    ...options,
  });
}

/** Broad backstop for the whole API. */
export const globalLimiter = build('global', {
  windowMs: 60_000,
  limit: 120,
});

/**
 * Login and refresh. Deliberately strict and counted on FAILURES ONLY, so a
 * legitimate user working normally is never locked out, while password guessing
 * is throttled after a handful of attempts.
 */
export const authLimiter = build('auth', {
  windowMs: 15 * 60_000,
  limit: 10,
  skipSuccessfulRequests: true,
});

/** Registration, to stop automated account farming. */
export const registerLimiter = build('register', {
  windowMs: 60 * 60_000,
  limit: 5,
});

/**
 * Endpoints that spend money at the LLM or embedding provider.
 * Keyed by user: the cost is attributable to an account, not an address.
 */
export const llmLimiter = build('llm', {
  windowMs: 60_000,
  limit: 10,
  keyGenerator: keyByUser,
});

/**
 * Generation endpoints that are expensive but not conversational (weekly review,
 * plan generation). Lower volume, so a tighter hourly cap fits.
 */
export const generationLimiter = build('generation', {
  windowMs: 60 * 60_000,
  limit: 30,
  keyGenerator: keyByUser,
});
