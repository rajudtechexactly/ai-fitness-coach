import { config as loadDotenv } from 'dotenv';
import { z } from 'zod';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Load the monorepo-root .env regardless of where the process is started.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
loadDotenv({ path: path.resolve(__dirname, '../../../../.env') });

/**
 * Validate environment at startup — the app refuses to boot on bad config.
 * Fail fast, loudly, in one place — never discover a missing secret at request time.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().url(),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  // 'silent' exists so integration tests do not bury assertion failures under
  // request logs.
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),

  // Present now, consumed from Milestone 5 onward.
  JWT_ACCESS_SECRET: z.string().min(1).default('dev-access-secret'),
  JWT_REFRESH_SECRET: z.string().min(1).default('dev-refresh-secret'),
  JWT_ACCESS_TTL: z.string().default('15m'),
  JWT_REFRESH_TTL: z.string().default('7d'),

  // Present now, consumed from Milestone 13 onward.
  LLM_PROVIDER: z.enum(['gemini', 'openai', 'claude', 'ollama']).default('gemini'),
  LLM_MODEL: z.string().default('gemini-2.0-flash'),
  /**
   * Per-call ceiling. Hosted APIs answer in seconds; a local CPU-bound model
   * (ollama) legitimately needs far longer, so this is configurable rather than
   * hardcoded. It still bounds the call - a request can never hang forever.
   */
  LLM_TIMEOUT_MS: z.coerce.number().int().positive().default(30_000),
  /**
   * Embeddings are configured separately from chat: the best chat model and the
   * best embedding model are rarely from the same vendor, and the embedding
   * choice is constrained by the vector(768) column.
   */
  EMBEDDING_PROVIDER: z.enum(['ollama', 'gemini', 'openai']).default('ollama'),
  EMBEDDING_MODEL: z.string().default('nomic-embed-text'),

  GEMINI_API_KEY: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  ANTHROPIC_API_KEY: z.string().optional(),
  OLLAMA_BASE_URL: z.string().url().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  // eslint-disable-next-line no-console
  console.error('❌ Invalid environment configuration:');
  // eslint-disable-next-line no-console
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === 'production';
export const corsOrigins = env.CORS_ORIGIN.split(',').map((o) => o.trim());

/**
 * Values that are convenient in development but unsafe in production.
 * The JWT defaults are the dangerous ones: they are committed to this repo, so
 * a production deploy that forgot to set them would sign tokens with a secret
 * any reader of the source can reproduce - i.e. forge a session for any user.
 */
const DEV_ONLY_DEFAULTS: Array<{ key: string; value: string; why: string }> = [
  {
    key: 'JWT_ACCESS_SECRET',
    value: 'dev-access-secret',
    why: 'access tokens could be forged by anyone who has read this repository',
  },
  {
    key: 'JWT_REFRESH_SECRET',
    value: 'dev-refresh-secret',
    why: 'refresh tokens could be forged by anyone who has read this repository',
  },
];

/**
 * Refuse to boot in production with insecure configuration.
 *
 * Deliberately a hard failure rather than a warning: a warning in a container
 * log is read by nobody, and the failure mode here is silent and total.
 */
function assertProductionSafety(): void {
  if (!isProduction) return;

  const problems: string[] = [];

  for (const { key, value, why } of DEV_ONLY_DEFAULTS) {
    if (process.env[key] === undefined || process.env[key] === value) {
      problems.push(`${key} is unset or still the development default - ${why}.`);
    }
  }

  for (const { key } of DEV_ONLY_DEFAULTS) {
    const secret = process.env[key];
    if (secret && secret.length < 32) {
      problems.push(`${key} is shorter than 32 characters; use a long random secret.`);
    }
  }

  if (process.env.CORS_ORIGIN === undefined || corsOrigins.some((o) => o.includes('localhost'))) {
    problems.push('CORS_ORIGIN is unset or still points at localhost.');
  }

  if (env.DATABASE_URL.includes('127.0.0.1') || env.DATABASE_URL.includes('localhost')) {
    problems.push('DATABASE_URL points at localhost, which is unlikely to be correct in production.');
  }

  if (problems.length > 0) {
    // eslint-disable-next-line no-console
    console.error('❌ Refusing to start in production with unsafe configuration:');
    for (const p of problems) {
      // eslint-disable-next-line no-console
      console.error(`   - ${p}`);
    }
    process.exit(1);
  }
}

assertProductionSafety();

/**
 * Force LangSmith tracing off.
 *
 * `langsmith` (a transitive dependency of @langchain/core) carries a HIGH
 * severity SSRF advisory, GHSA-v34v-rq6j-cj6p, exploitable through tracing
 * header injection. The patched release requires @langchain/core 1.x, a major
 * upgrade of the whole LangChain stack that deserves its own scoped work rather
 * than being bundled into a security pass.
 *
 * The vulnerable code path only runs when tracing is enabled, so this pins it
 * off explicitly rather than relying on the library default - a stray env var
 * in a deployment should not be able to switch it back on.
 */
process.env.LANGCHAIN_TRACING_V2 = 'false';
process.env.LANGSMITH_TRACING = 'false';
delete process.env.LANGCHAIN_API_KEY;
delete process.env.LANGSMITH_API_KEY;
