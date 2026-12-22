import { beforeEach, describe, expect, it } from 'vitest';
import {
  app,
  cookieValue,
  createUser,
  extractCookies,
  prisma,
  request,
  resetDatabase,
} from '../../../test/helpers.js';

/**
 * Auth flow against the real app and database. None of this is reachable from a
 * unit test: cookie flags, password hashing, refresh-token rotation and the
 * requireAuth middleware all live in the HTTP and persistence layers.
 */
describe('auth', () => {
  beforeEach(resetDatabase);

  describe('registration', () => {
    it('creates a user and never returns the password hash', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({ email: 'new@example.test', password: 'Passw0rd!23', name: 'New' })
        .expect(201);

      expect(res.body.user.email).toBe('new@example.test');
      expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|Passw0rd/);
    });

    it('stores the password hashed, never in plain text', async () => {
      await request(app)
        .post('/api/v1/auth/register')
        .send({ email: 'hash@example.test', password: 'Passw0rd!23', name: 'H' })
        .expect(201);

      const user = await prisma.user.findUnique({ where: { email: 'hash@example.test' } });
      expect(user?.passwordHash).toBeTruthy();
      expect(user?.passwordHash).not.toBe('Passw0rd!23');
      expect(user?.passwordHash).toMatch(/^\$2[aby]\$/); // bcrypt
    });

    it('rejects a duplicate email', async () => {
      const body = { email: 'dupe@example.test', password: 'Passw0rd!23', name: 'D' };
      await request(app).post('/api/v1/auth/register').send(body).expect(201);
      const res = await request(app).post('/api/v1/auth/register').send(body);
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('CONFLICT');
    });

    it('rejects a malformed email and a weak password', async () => {
      await request(app)
        .post('/api/v1/auth/register')
        .send({ email: 'not-an-email', password: 'Passw0rd!23', name: 'X' })
        .expect(400);

      await request(app)
        .post('/api/v1/auth/register')
        .send({ email: 'weak@example.test', password: 'short', name: 'X' })
        .expect(400);
    });
  });

  describe('login', () => {
    it('sets httpOnly auth cookies', async () => {
      await createUser();
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'test-user-1@example.test', password: 'Passw0rd!23' })
        .expect(200);

      const cookies = extractCookies(res);
      const access = cookies.find((c) => c.startsWith('access_token='));
      const refresh = cookies.find((c) => c.startsWith('refresh_token='));

      // httpOnly is what stops XSS from stealing the session.
      expect(access).toMatch(/HttpOnly/i);
      expect(refresh).toMatch(/HttpOnly/i);
      expect(access).toMatch(/SameSite=Lax/i);
      // The refresh cookie is scoped so it is not sent on every API call.
      expect(refresh).toMatch(/Path=\/api\/v1\/auth/i);
    });

    it('rejects a wrong password without revealing whether the account exists', async () => {
      await createUser();
      const wrongPassword = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'test-user-1@example.test', password: 'WrongPassword!1' });
      const noSuchUser = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'ghost@example.test', password: 'WrongPassword!1' });

      expect(wrongPassword.status).toBe(401);
      expect(noSuchUser.status).toBe(401);
      // Identical responses: a difference here is a user-enumeration oracle.
      expect(wrongPassword.body.error.message).toBe(noSuchUser.body.error.message);
    });
  });

  describe('requireAuth middleware', () => {
    it('rejects an unauthenticated request', async () => {
      const res = await request(app).get('/api/v1/profile').expect(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects a forged token signed with the wrong secret', async () => {
      const jwt = await import('jsonwebtoken');
      const forged = jwt.default.sign({ sub: 'someone' }, 'not-the-real-secret');
      await request(app)
        .get('/api/v1/profile')
        .set('Cookie', [`access_token=${forged}`])
        .expect(401);
    });

    it('rejects a structurally invalid token', async () => {
      await request(app)
        .get('/api/v1/profile')
        .set('Cookie', ['access_token=complete.garbage.value'])
        .expect(401);
    });

    it('accepts a valid session', async () => {
      const user = await createUser();
      await request(app).get('/api/v1/profile').set('Cookie', user.cookies).expect(200);
    });
  });

  describe('refresh token rotation', () => {
    it('issues a new refresh token and invalidates the old one', async () => {
      const user = await createUser();
      const original = cookieValue(user.cookies, 'refresh_token')!;

      const refreshed = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', user.cookies)
        .expect(200);

      const rotated = cookieValue(extractCookies(refreshed), 'refresh_token');
      expect(rotated).toBeTruthy();
      expect(rotated).not.toBe(original);

      // Replaying the old token must fail - this is what makes theft detectable.
      await request(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', [`refresh_token=${original}`])
        .expect(401);
    });

    it('stores refresh tokens hashed, so a database leak exposes no usable token', async () => {
      const user = await createUser();
      const plaintext = cookieValue(user.cookies, 'refresh_token')!;

      const stored = await prisma.refreshToken.findMany({ where: { userId: user.userId } });
      expect(stored.length).toBeGreaterThan(0);
      for (const row of stored) {
        expect(row.tokenHash).not.toBe(plaintext);
        expect(row.tokenHash).toHaveLength(64); // sha256 hex
      }
    });
  });

  describe('logout', () => {
    it('revokes the session so its refresh token can no longer be used', async () => {
      const user = await createUser();
      await request(app).post('/api/v1/auth/logout').set('Cookie', user.cookies).expect(204);

      await request(app).post('/api/v1/auth/refresh').set('Cookie', user.cookies).expect(401);
    });

    it('revokes only the session that logged out, leaving other devices signed in', async () => {
      // Per-device logout: signing out on a phone must not sign you out on a
      // laptop. Registering and then logging in gives us two live sessions.
      const user = await createUser();
      const secondDevice = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: user.email, password: 'Passw0rd!23' })
        .expect(200);
      const secondCookies = extractCookies(secondDevice);

      const before = await prisma.refreshToken.count({ where: { userId: user.userId } });
      expect(before).toBeGreaterThan(1);

      await request(app).post('/api/v1/auth/logout').set('Cookie', user.cookies).expect(204);

      // The other device still works.
      await request(app).post('/api/v1/auth/refresh').set('Cookie', secondCookies).expect(200);
      expect(await prisma.refreshToken.count({ where: { userId: user.userId } })).toBe(
        before - 1,
      );
    });
  });
});
