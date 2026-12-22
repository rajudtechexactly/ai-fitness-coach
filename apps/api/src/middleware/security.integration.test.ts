import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app, createUser, prisma, request, resetDatabase } from '../../test/helpers.js';
import { resetRateLimits } from './rate-limit.js';

/**
 * Security behaviour of the HTTP layer.
 *
 * Rate limiting is skipped in development so it does not make local work and the
 * rest of the suite confusing. These tests enable it via RATE_LIMIT_ENABLED,
 * which the limiters read PER REQUEST, so the shared app can be reused - and
 * counters are cleared between cases so the suites do not interfere.
 */

beforeAll(() => {
  process.env.RATE_LIMIT_ENABLED = 'true';
});

afterAll(() => {
  delete process.env.RATE_LIMIT_ENABLED;
  resetRateLimits();
});

describe('rate limiting', () => {
  beforeEach(async () => {
    await resetDatabase();
    resetRateLimits();
  });

  it('throttles repeated failed logins', async () => {
    // Credential brute force is the classic pre-auth attack. Ten wrong
    // passwords is generous for a human and cheap to stop.
    const statuses: number[] = [];
    for (let i = 0; i < 14; i += 1) {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'victim@example.test', password: `guess-${i}` });
      statuses.push(res.status);
    }

    expect(statuses.filter((s) => s === 429).length).toBeGreaterThan(0);
    // The throttle must arrive after a few attempts, not on the first.
    expect(statuses[0]).toBe(401);
  });

  it('does not count successful logins against the limit', async () => {
    // skipSuccessfulRequests: a legitimate user signing in repeatedly on
    // several devices must never be locked out.
    const user = await createUser();
    for (let i = 0; i < 12; i += 1) {
      await request(app)
        .post('/api/v1/auth/login')
        .send({ email: user.email, password: 'Passw0rd!23' })
        .expect(200);
    }
  });

  it('caps registrations to stop automated account farming', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 8; i += 1) {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({ email: `farm-${i}@example.test`, password: 'Passw0rd!23', name: 'F' });
      statuses.push(res.status);
    }
    expect(statuses).toContain(429);
  });

  it('returns a typed error and standard headers when throttled', async () => {
    let throttled: import('supertest').Response | undefined;
    for (let i = 0; i < 20 && !throttled; i += 1) {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'x@example.test', password: 'nope' });
      if (res.status === 429) throttled = res;
    }
    expect(throttled).toBeDefined();
    expect(throttled!.body.error.code).toBe('RATE_LIMITED');
    // draft-7 emits a single combined `RateLimit` header (limit/remaining/reset)
    // rather than the older separate RateLimit-Limit style, plus a policy header.
    // Either way a well-behaved client can back off on its own.
    expect(throttled!.headers['ratelimit']).toBeDefined();
    expect(throttled!.headers['ratelimit-policy']).toBeDefined();
  });

  it('caps LLM endpoints per user, since cost is attributable to an account', async () => {
    const user = await createUser();
    const statuses: number[] = [];
    for (let i = 0; i < 14; i += 1) {
      const res = await request(app)
        .post('/api/v1/ai/ping')
        .set('Cookie', user.cookies);
      statuses.push(res.status);
    }
    expect(statuses).toContain(429);
  });

  it('meters LLM usage separately for each user', async () => {
    // Keyed by user id, not IP: two accounts behind one address must not
    // consume each other's budget. Both requests here share an IP.
    const alice = await createUser();
    const bob = await createUser();

    for (let i = 0; i < 12; i += 1) {
      await request(app).post('/api/v1/ai/ping').set('Cookie', alice.cookies);
    }
    const bobFirst = await request(app).post('/api/v1/ai/ping').set('Cookie', bob.cookies);
    expect(bobFirst.status).not.toBe(429);
  });
});

describe('security headers and error hygiene', () => {
  beforeEach(async () => {
    await resetDatabase();
    resetRateLimits();
  });

  it('sets the headers helmet is there to provide', async () => {
    const res = await request(app).get('/api/v1/health/live').expect(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBeDefined();
    expect(res.headers['content-security-policy']).toBeDefined();
    expect(res.headers['strict-transport-security']).toBeDefined();
    // Leaking the server stack is free reconnaissance for an attacker.
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('does not reflect the requested path back in a 404', async () => {
    const res = await request(app).get('/api/v1/does-not-exist-<script>').expect(404);
    expect(res.body.error.message).not.toContain('does-not-exist');
    expect(res.body.error.message).not.toContain('script');
  });

  it('returns a clean error for malformed JSON rather than a 500', async () => {
    const user = await createUser();
    const res = await request(app)
      .post('/api/v1/checkin')
      .set('Cookie', user.cookies)
      .set('Content-Type', 'application/json')
      .send('{"workoutCompleted": true,,,}');

    // The client's request was malformed - that is a 400, not a server fault.
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('MALFORMED_JSON');
    expect(JSON.stringify(res.body)).not.toMatch(/stack|node_modules|at Object/i);
  });

  it('rejects an oversized request body with 413', async () => {
    const user = await createUser();
    const res = await request(app)
      .post('/api/v1/checkin')
      .set('Cookie', user.cookies)
      .send({ workoutCompleted: true, note: 'x'.repeat(200_000) });

    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('leaks no internals in any error response', async () => {
    const user = await createUser();
    const responses = await Promise.all([
      request(app).get('/api/v1/nope'),
      request(app).get('/api/v1/profile'),
      request(app).post('/api/v1/checkin').set('Cookie', user.cookies).send({ weightKg: 9999 }),
    ]);
    for (const res of responses) {
      const body = JSON.stringify(res.body);
      expect(body).not.toMatch(/prisma|node_modules|at Object|\.ts:\d+|passwordHash/i);
    }
  });

  it('never returns a password hash on any auth response', async () => {
    const user = await createUser();
    const me = await request(app).get('/api/v1/auth/me').set('Cookie', user.cookies).expect(200);
    expect(JSON.stringify(me.body)).not.toMatch(/passwordHash|\$2[aby]\$/);
  });
});
