# Runbook

Operational procedures, written from things that actually came up during
development rather than imagined incidents.

---

## Local development

```bash
docker start ai-fitness-pg ai-fitness-ollama   # Docker Desktop must be running
npm run dev                                     # API :4000, web :5173
```

Two containers back local development:

| Container | Image | Port | Why |
|---|---|---|---|
| `ai-fitness-pg` | `pgvector/pgvector:pg18` | 5433 | pgvector cannot be installed into the native Windows Postgres without a full MSVC C++ toolchain |
| `ai-fitness-ollama` | `ollama/ollama` | 11434 | A free local model so the AI stack can be exercised without a funded API key |

The native Postgres on 5432 is untouched; `.env` keeps the old URL commented for
a one-line revert.

**Local model latency is ~2 minutes per coach turn** on modest hardware
(~10 tok/s, CPU only). That is the hardware, not the code. `LLM_TIMEOUT_MS` is
set to 180000 to accommodate it.

---

## Deployment

```bash
cp .env.production.example .env    # fill in real values
docker compose up --build -d
```

Order is enforced by compose: `db` (healthcheck) → `migrate` (runs to
completion) → `api` → `web`.

### Generating secrets

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

One for `JWT_ACCESS_SECRET`, a **different** one for `JWT_REFRESH_SECRET`.

The API refuses to boot in production if either is missing, still the committed
development default, or under 32 characters — the defaults are in this
repository, so inheriting them means anyone can forge a session.

### After deploying to a new environment

The knowledge corpus is **not** ingested automatically (it costs embedding calls
per deploy). Run it once:

```bash
curl -X POST https://your-host/api/v1/knowledge/ingest -b <session-cookie>
curl https://your-host/api/v1/knowledge/stats -b <session-cookie>   # expect 40
```

Re-run after changing `knowledge-corpus.ts` or the embedding model.

---

## Common situations

### "The diet planner returns 500"

Check the nutrition table:

```bash
docker compose exec db psql -U postgres -d ai_fitness -c "SELECT COUNT(*) FROM nutrition_items;"
```

If it is 0, the seed did not run. The planner cannot compose a meal without
those staples. Re-run the migrate service:

```bash
docker compose up --force-recreate migrate
```

### "Coach replies are 503 LLM_UNAVAILABLE"

Check the provider first — this is almost always upstream, not the app:

```bash
curl https://your-host/api/v1/ai/status -b <cookie>   # provider, model, configured
```

Then look for the mapped cause in the logs: quota exhaustion, timeout, and
outright unavailability produce different messages. Quota exhaustion returns 503
within a few seconds, not a hang — retries are bounded at 2 with a hard timeout.

Everything else keeps working: weekly reviews fall back to the rule-based coach,
recommendations still produce their deterministic items.

### "Rate limits behave oddly behind a proxy"

`trust proxy` is set to **one hop**. If you add another proxy in front, update
`PROXY_HOPS` in `middleware/rate-limit.ts`. Setting it to `true` would let a
client spoof its own IP via `X-Forwarded-For`.

Counters are **in-memory and per instance**. Running more than one API replica
means each enforces its own limit independently; a shared store is required
before scaling out.

### "Deploys drop in-flight requests"

They should not. The API drains on `SIGTERM` with a 15s cap, and compose sets a
20s `stop_grace_period`. If you change one, keep `stop_grace_period` above
`SHUTDOWN_TIMEOUT_MS`.

### Switching LLM provider

One env var. The abstraction is verified against Gemini and Ollama.

```bash
LLM_PROVIDER=gemini
LLM_MODEL=gemini-2.0-flash
GEMINI_API_KEY=...
LLM_TIMEOUT_MS=30000     # hosted models do not need 180000
```

Note that structured output strategy is provider-specific and handled
automatically: Ollama uses native JSON-schema constrained decoding, everything
else uses function calling. A small local model could not produce nested
structured output via function calling.

### Changing the embedding model

The `embedding` column is `vector(768)`. A model with different dimensions needs
**a migration and a full re-ingest**. The provider asserts dimensions at startup
rather than letting mismatched vectors silently produce meaningless similarity.

---

## Database

```bash
npx prisma migrate dev --name <description>   # create (development)
npx prisma migrate deploy                     # apply (production)
npx prisma studio                             # inspect
```

**Never** run `migrate dev` or `migrate reset` against production — they can drop
data. The compose `migrate` service uses `deploy`, which only applies committed
migrations.

If Prisma reports drift because an extension was installed out of band, write the
migration by hand with `CREATE EXTENSION IF NOT EXISTS` rather than accepting the
offered reset. `20260720072000_add_knowledge_chunks` is the worked example.

---

## Tests

```bash
npm run test              # unit only - fast, no database
npm run test:integration  # real app, real database
npm run test:all
```

Integration tests rewrite `DATABASE_URL` to `ai_fitness_test` and **refuse to run**
against any database whose name does not end in `_test`. They create and migrate
it automatically, and make no real LLM calls — the provider points at a dead
port, which also proves the fallbacks work.
