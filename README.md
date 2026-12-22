# AI Fitness Coach

Your Personal AI Gym Trainer for Fat Loss, Muscle Building and Healthy Living.

A production-grade MERN + AI application that behaves like a real gym trainer: it
assesses you, plans affordable Bengali meals and structured workouts, tracks your
progress, and coaches you daily. Built milestone by milestone.

## Stack

- **Frontend:** React + TypeScript + Vite + Tailwind + React Query (`apps/web`)
- **Backend:** Node + Express + TypeScript (`apps/api`)
- **Shared:** Zod schemas + domain enums, one source of truth (`packages/shared`)
- **Database:** PostgreSQL + Prisma + pgvector (`prisma/`)
- **AI:** LangChain, configurable provider (Gemini / OpenAI / Claude / Ollama)
- **RAG:** pgvector + a curated fitness knowledge corpus

## Monorepo layout

```
ai-fitness-coach/
├─ packages/shared/   # enums + Zod DTOs shared by FE & BE
├─ apps/api/          # Express API (route → controller → service → repository)
├─ apps/web/          # Vite React SPA
└─ prisma/            # schema + migrations + seed
```

## Running locally

The quickstart below runs PostgreSQL in **Docker** and the app from source — the
shortest route to a working dev environment.

> **[SETUP.md](SETUP.md) is the full setup guide**, covering three paths in
> detail with troubleshooting for each: everything in Docker (`docker compose`),
> the database in Docker (below), and fully native with no Docker at all.

### Prerequisites

| Requirement | Notes |
|---|---|
| **Node.js 20+** | `node -v` to check |
| **Docker Desktop** | Used for PostgreSQL. Must be **running** before you start |

You do **not** need PostgreSQL installed on your machine — step 2 runs it in a
container. If you already have Postgres locally, leave it alone; the container
uses port **5433** so it will not clash.

---

### Step 1 — Install dependencies

```bash
git clone <repo-url>
cd ai-fitness-coach
npm install
```

This installs all three workspaces (`packages/shared`, `apps/api`, `apps/web`).

---

### Step 2 — Start the database

The app needs PostgreSQL **with the `pgvector` extension**. Plain Postgres will
not work: the knowledge-base migration creates a `vector(768)` column and fails
without it. This is not optional even if you never touch the AI features — the
migration is what builds the whole schema.

```bash
docker run -d --name ai-fitness-pg \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=techexactly \
  -e POSTGRES_DB=ai_fitness \
  -p 5433:5432 \
  -v ai-fitness-pgdata:/var/lib/postgresql \
  pgvector/pgvector:pg18
```

> The volume mounts at `/var/lib/postgresql`, **not** `/var/lib/postgresql/data`.
> The pg18 image rejects the older path.

Confirm it is ready:

```bash
docker exec ai-fitness-pg pg_isready -U postgres
```

On later sessions you only need `docker start ai-fitness-pg`.

---

### Step 3 — Configure environment

```bash
cp .env.example .env
```

The defaults already point at the container on port 5433, so this works
unchanged for local development.

---

### Step 4 — Create the schema and seed data

```bash
npx prisma generate          # generate the Prisma client
npx prisma migrate deploy    # apply all migrations
npm run db:seed              # 17 nutrition staples
```

**The seed is not optional.** Those staples are reference data — the diet
planner cannot compose a single meal without them and will return a 500.

Verify:

```bash
docker exec ai-fitness-pg psql -U postgres -d ai_fitness -c "SELECT COUNT(*) FROM nutrition_items;"
# expect 17
```

---

### Step 5 — Choose an AI provider

Everything except the AI features works without this step. Plans, check-ins and
progress are computed deterministically; the AI only writes narrative, and each
AI feature falls back to a rule-based equivalent when no model is available.

**Option A — hosted model (recommended, fast).** Put a key in `.env`:

```env
LLM_PROVIDER=gemini
LLM_MODEL=gemini-2.0-flash
GEMINI_API_KEY=your-key-here
LLM_TIMEOUT_MS=30000

EMBEDDING_PROVIDER=gemini
EMBEDDING_MODEL=text-embedding-004
```

`OPENAI_API_KEY` / `ANTHROPIC_API_KEY` work the same way — set `LLM_PROVIDER` to
`openai` or `claude`.

**Option B — local model (free, but slow).** Runs entirely offline:

```bash
docker run -d --name ai-fitness-ollama -p 11434:11434 \
  -v ollama-models:/root/.ollama ollama/ollama

docker exec ai-fitness-ollama ollama pull llama3.2:3b        # ~2 GB, chat
docker exec ai-fitness-ollama ollama pull nomic-embed-text   # ~274 MB, embeddings
```

```env
LLM_PROVIDER=ollama
LLM_MODEL=llama3.2:3b
LLM_TIMEOUT_MS=180000

EMBEDDING_PROVIDER=ollama
EMBEDDING_MODEL=nomic-embed-text
```

> **Expect ~2 minutes per coach reply** on CPU-only hardware. Fine for trying the
> feature, too slow for real use — hence the raised timeout. Running Ollama
> natively instead lets it use your GPU — see [SETUP.md](SETUP.md).

**Option C — skip AI for now.** Leave `.env` as-is. AI endpoints return
`503 LLM_UNAVAILABLE`, and everything else works normally.

---

### Step 6 — Run the app

```bash
npm run dev
```

| | URL |
|---|---|
| Web app | http://localhost:5173 |
| API health | http://localhost:4000/api/v1/health |

Expect `{"status":"ok","db":"up"}` from the health endpoint.

---

### Step 7 — Load the knowledge base (optional, needs AI from step 5)

This powers the coach's retrieval. It embeds 40 curated chunks, so it needs a
working embedding provider. Register in the web app first, then:

```bash
# In the browser devtools console, on http://localhost:5173
await fetch('/api/v1/knowledge/ingest', { method: 'POST', credentials: 'include' }).then(r => r.json())
# -> { ingested: 40, model: "..." }
```

---

### Try it out

Open http://localhost:5173, register an account, and complete the profile form.
That unlocks the assessment, diet plan, workout plan, daily check-in, progress
charts, recommendations and the AI coach.

---

### Troubleshooting

| Symptom | Cause and fix |
|---|---|
| `Can't reach database server` | Container not running — `docker start ai-fitness-pg` |
| Migration fails on `vector` type | Not using the pgvector image. Recreate the container as in step 2 |
| Diet plan returns 500 | Seed did not run — `npm run db:seed` |
| AI endpoints return 503 | No provider configured, or the model is unreachable. Check `GET /api/v1/ai/status` |
| Coach replies take ~2 minutes | Expected on a local CPU model. Use a hosted provider (step 5, option A) |
| `EADDRINUSE` on 4000 or 5173 | Another instance is running. Kill the stray node processes and retry |

[SETUP.md](SETUP.md) has fuller troubleshooting tables — including `docker
compose` startup failures and, for the native path, the pgvector build.

More operational detail — deployment, provider switching, database procedures —
is in the [Runbook](docs/RUNBOOK.md).

## Documentation

| Document | What is in it |
|---|---|
| [Local Setup](SETUP.md) | Full setup guide — Docker compose, database-only Docker, and fully native |
| [Architecture](docs/ARCHITECTURE.md) | Why the system is built this way, and which decisions are worth keeping |
| [API Reference](docs/API.md) | Every endpoint, error code, and rate limit |
| [Runbook](docs/RUNBOOK.md) | Deployment, common situations, provider switching, database procedures |
| [Known Limitations](docs/LIMITATIONS.md) | What is missing or unverified - **read this before relying on anything** |

## The one idea worth knowing

> Deterministic code owns every number and every actionable decision.
> The LLM writes narrative, and only narrative.

A fitness app that tells someone to eat 2,870 calories is making a claim they
will act on. That number is computed, tested, and traceable; the AI only explains
it. Enforcement runs through four layers - pure computation, a facts block the
model is told is its only source of truth, a validator that rejects narrative
containing invented figures, and a rule-based fallback for every AI feature.

The fallback layer proved itself by accident: the LLM provider's quota was
exhausted for much of development and the app stayed fully usable throughout.

See [Architecture](docs/ARCHITECTURE.md) for how this is enforced.

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Build shared, then run API + web concurrently |
| `npm run build` | Build all workspaces |
| `npm run typecheck` | Typecheck all workspaces, including tests |
| `npm run test` | Unit tests (fast, no database) |
| `npm run test:integration` | Integration tests against a real database |
| `npm run test:all` | Both suites |
| `npm run prisma:migrate` | Create and apply a development migration |
| `npm run db:seed` | Seed nutrition staples |

## Status

301 tests passing (196 unit, 105 integration). Typecheck clean. CI runs
typecheck, both suites, and both Docker image builds on every push.

The core loop, the AI stack, deployment, testing, security hardening and
performance work are complete. The gaps that remain are catalogued honestly in
[Known Limitations](docs/LIMITATIONS.md) - most importantly: **no frontend tests**,
**in-memory rate limits block horizontal scaling**, and the local development
model is far too slow for real use.
