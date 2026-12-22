import { defineWorkspace } from 'vitest/config';

/**
 * Two test projects with deliberately different characteristics:
 *
 *   unit        - pure functions, no I/O. Fast enough to run on every save.
 *   integration - the real Express app against a real Postgres database.
 *                 Slower, and single-threaded because suites share DB state.
 *
 * Separating them keeps the fast feedback loop fast, and makes it obvious when
 * a "unit" test has quietly grown a dependency on the database.
 */
export default defineWorkspace([
  {
    test: {
      name: 'unit',
      include: ['apps/api/src/**/*.test.ts'],
      exclude: ['apps/api/src/**/*.integration.test.ts'],
      environment: 'node',
    },
  },
  {
    test: {
      name: 'integration',
      include: ['apps/api/src/**/*.integration.test.ts'],
      environment: 'node',
      setupFiles: ['apps/api/test/setup-integration.ts'],
      // Integration suites share one database, so they must run strictly
      // sequentially IN ONE PROCESS. fileParallelism alone is not enough:
      // each file would still get its own worker and its own Prisma client, so
      // one file's TRUNCATE could land in the middle of another file's test.
      pool: 'forks',
      poolOptions: { forks: { singleFork: true } },
      fileParallelism: false,
      hookTimeout: 120_000,
      testTimeout: 30_000,
    },
  },
]);
