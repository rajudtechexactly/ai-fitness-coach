import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';

/**
 * Shared integration-test helpers. Tests drive the REAL Express app through
 * supertest, so routing, middleware, validation, auth and the error handler are
 * all exercised - none of which any unit test touches.
 */

export const app: Express = createApp();

/**
 * Wipe all data between tests.
 *
 * TRUNCATE ... CASCADE in one statement rather than ordered deletes: it does not
 * need to know the foreign-key graph, so adding a table later cannot silently
 * leave rows behind and make a later test pass for the wrong reason.
 * `_prisma_migrations` is preserved so the schema is not re-migrated each time.
 */
export async function resetDatabase(): Promise<void> {
  const tables = await prisma.$queryRaw<Array<{ tablename: string }>>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'
  `;
  if (tables.length === 0) return;
  const list = tables.map((t) => `"public"."${t.tablename}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
}

export interface TestUser {
  email: string;
  userId: string;
  /** Cookie header value to replay on subsequent requests. */
  cookies: string[];
}

let userCounter = 0;

/** Register + log in, returning the session cookies for authenticated calls. */
export async function createUser(overrides: { password?: string } = {}): Promise<TestUser> {
  userCounter += 1;
  const email = `test-user-${userCounter}@example.test`;
  const password = overrides.password ?? 'Passw0rd!23';

  const registered = await request(app)
    .post('/api/v1/auth/register')
    .send({ email, password, name: 'Test User' })
    .expect(201);

  const login = await request(app)
    .post('/api/v1/auth/login')
    .send({ email, password })
    .expect(200);

  return {
    email,
    userId: registered.body.user.id as string,
    cookies: extractCookies(login),
  };
}

/** A complete profile, so downstream features have something to work with. */
export async function createUserWithProfile(): Promise<TestUser> {
  const user = await createUser();
  await request(app)
    .put('/api/v1/profile')
    .set('Cookie', user.cookies)
    .send({
      age: 26,
      heightCm: 175,
      weightKg: 84,
      gender: 'MALE',
      goal: 'RECOMPOSITION',
      gymExperience: 'BEGINNER',
      foodPreference: 'NONVEG',
      budgetPerDayInr: 250,
      workoutDaysPerWeek: 5,
      wakeUpTime: '07:00',
      sleepTime: '23:00',
      timezone: 'Asia/Kolkata',
    })
    .expect(200);
  return user;
}

export function extractCookies(res: request.Response): string[] {
  const raw = res.headers['set-cookie'];
  if (!raw) return [];
  return Array.isArray(raw) ? raw : [raw];
}

/** Read a cookie's value out of a Set-Cookie list. */
export function cookieValue(cookies: string[], name: string): string | undefined {
  const match = cookies.find((c) => c.startsWith(`${name}=`));
  return match?.split(';')[0]?.split('=')[1];
}

export { request, prisma };
