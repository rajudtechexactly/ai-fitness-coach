import { execSync } from 'node:child_process';
import { afterAll, beforeAll } from 'vitest';

/**
 * Integration test bootstrap.
 *
 * Runs against a REAL Postgres in a dedicated `ai_fitness_test` database.
 * Mocking Prisma would only test the mocks: cascade deletes, transaction
 * rollback, compound unique constraints and `WHERE userId` scoping are database
 * behaviours, and they are exactly the behaviours these tests exist to protect.
 *
 * Safety: the URL is forced to a database whose name ends in `_test` before any
 * application module loads, so a misconfigured run can never truncate dev data.
 */

const TEST_DB_NAME = 'ai_fitness_test';

function buildTestDatabaseUrl(): string {
  const base =
    process.env.TEST_DATABASE_URL ??
    process.env.DATABASE_URL ??
    'postgresql://postgres:techexactly@127.0.0.1:5433/ai_fitness?schema=public';

  const url = new URL(base);
  url.pathname = `/${TEST_DB_NAME}`;
  return url.toString();
}

const testDatabaseUrl = buildTestDatabaseUrl();

// Must be set BEFORE anything imports config/env.ts, which reads it at load time.
process.env.DATABASE_URL = testDatabaseUrl;
process.env.NODE_ENV = 'test';
// Deterministic secrets so token assertions do not depend on the developer's .env.
process.env.JWT_ACCESS_SECRET = 'integration-test-access-secret-value';
process.env.JWT_REFRESH_SECRET = 'integration-test-refresh-secret-value';
// No test may make a real LLM or embedding call: slow, costly, and flaky.
process.env.LLM_PROVIDER = 'ollama';
process.env.OLLAMA_BASE_URL = 'http://127.0.0.1:59999'; // deliberately dead
process.env.LLM_TIMEOUT_MS = '1000';
// Request logs would bury the actual assertion failures.
process.env.LOG_LEVEL = 'silent';

/** Refuse to run against anything that is not clearly a test database. */
function assertSafeTarget(): void {
  const name = new URL(testDatabaseUrl).pathname.replace(/^\//, '');
  if (!name.endsWith('_test')) {
    throw new Error(
      `Refusing to run integration tests against database "${name}" - the name must end in _test.`,
    );
  }
}

beforeAll(async () => {
  assertSafeTarget();

  const adminUrl = new URL(testDatabaseUrl);
  adminUrl.pathname = '/postgres';

  // Create the test database if it does not exist. `psql` is not assumed to be
  // on PATH, so this goes through the pg driver Prisma already depends on.
  const { Client } = await import('pg');
  const admin = new Client({ connectionString: adminUrl.toString() });
  await admin.connect();
  const exists = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [TEST_DB_NAME]);
  if (exists.rowCount === 0) {
    await admin.query(`CREATE DATABASE "${TEST_DB_NAME}"`);
  }
  await admin.end();

  // Apply the real migrations - the schema under test must be the schema we ship.
  execSync('npx prisma migrate deploy', {
    env: { ...process.env, DATABASE_URL: testDatabaseUrl },
    stdio: 'pipe',
  });
}, 120_000);

afterAll(async () => {
  const { prisma } = await import('../src/lib/prisma.js');
  await prisma.$disconnect();
});
