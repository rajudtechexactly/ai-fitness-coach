# Local Setup

Everything you need to run AI Fitness Coach on your own machine. Written for
**Windows 10/11 + PowerShell**; every command is a real one you can paste.

## Pick a path

| Path | What runs where | Best for |
|---|---|---|
| **1A — Everything in Docker** | Postgres, API and web all in containers | Seeing the real production build. One command |
| **1B — Docker for the database only** | Postgres in a container, app via `npm run dev` | **Day-to-day development.** Hot reload, fastest start |
| **2 — Fully native, no Docker** | Postgres, Ollama and the app all installed on Windows | You do not want Docker, or you want Ollama on your GPU |

If you are unsure: **1B**. It is the shortest route to a working dev environment
and it is what the daily workflow assumes.

Jump to: [Part 1 — With Docker](#part-1--with-docker) ·
[Part 2 — Without Docker](#part-2--without-docker)

---

# Part 1 — With Docker

## Prerequisites

| Requirement | Notes |
|---|---|
| **Docker Desktop** | Must be **running** — check the whale icon in the tray |
| **Node.js 20+** | Path 1B only. `node -v` |
| **Git** | To clone the repo |

Confirm Docker is alive before anything else:

```powershell
docker info
```

An error here means Docker Desktop is not started; nothing below works until it
is.

---

## Path 1A — Everything in Docker

One command brings up Postgres, applies migrations, seeds reference data, builds
the API, and serves the web app behind nginx.

### 1A.1 — Clone and configure

```powershell
git clone <repo-url>
cd ai-fitness-coach
Copy-Item .env.example .env
```

The API container runs with `NODE_ENV=production`, and **the app deliberately
refuses to boot on unsafe production config**. The dev JWT secrets are committed
to this repo, so anyone who has read the source could forge a session with them.
You must therefore edit `.env`:

```env
DB_PASSWORD=techexactly

# Must be 32+ characters and not the committed defaults.
JWT_ACCESS_SECRET=replace-with-a-long-random-string-of-32-plus-chars
JWT_REFRESH_SECRET=another-long-random-string-of-32-plus-chars

# Must NOT contain the word "localhost" - see the note below.
CORS_ORIGIN=http://127.0.0.1:8080
```

Generate real secrets rather than typing filler:

```powershell
-join ((1..48) | ForEach-Object { '{0:x}' -f (Get-Random -Max 16) })
```

> **Why `127.0.0.1` and not `localhost`?** The production safety check rejects a
> `CORS_ORIGIN` containing `localhost`, because in a real deployment that is
> always a mistake. `127.0.0.1` is the same machine and passes. It makes no
> practical difference here anyway: nginx proxies `/api` to the API container, so
> the browser only ever sees **one origin** and CORS is never exercised.
>
> The upshot is that you must browse to **http://127.0.0.1:8080**, not
> `localhost:8080`.

### 1A.2 — Bring the stack up

```powershell
docker compose up --build
```

The first run takes several minutes — it builds two images. You will see, in
order:

1. `db` starts and passes its healthcheck
2. `migrate` runs `prisma migrate deploy`, then the seed, and **exits 0**
3. `api` starts (it waits for `migrate` to have completed successfully)
4. `web` starts

Migrations run in a separate one-shot `migrate` service rather than on API boot
so that multiple API replicas cannot race to migrate the same database, and so a
bad migration fails the deploy instead of putting the API into a crash loop.

### 1A.3 — Open it

| | URL |
|---|---|
| Web app | **http://127.0.0.1:8080** |
| API health | http://127.0.0.1:8080/api/v1/health |

The API port is **not** published to your machine — that is intentional.
Everything reaches it through nginx on 8080.

Change the port with `WEB_PORT` in `.env`, and update `CORS_ORIGIN` to match.

### 1A.4 — AI provider (optional)

Add a hosted key to `.env`, then recreate the API container:

```env
LLM_PROVIDER=gemini
LLM_MODEL=gemini-2.0-flash
GEMINI_API_KEY=your-key-here
EMBEDDING_PROVIDER=gemini
EMBEDDING_MODEL=text-embedding-004
```

To reach an **Ollama running on your Windows host** from inside the containers,
`localhost` will not work — a container's localhost is itself:

```env
LLM_PROVIDER=ollama
LLM_MODEL=llama3.2:3b
LLM_TIMEOUT_MS=180000
OLLAMA_BASE_URL=http://host.docker.internal:11434
EMBEDDING_PROVIDER=ollama
EMBEDDING_MODEL=nomic-embed-text
```

Then:

```powershell
docker compose up -d --force-recreate api
```

### 1A.5 — Everyday commands

```powershell
docker compose up -d          # start in the background
docker compose logs -f api    # follow the API logs
docker compose ps             # what is running
docker compose stop           # stop, keep the data
docker compose down           # remove containers, keep the data
docker compose down -v        # ALSO DELETES THE DATABASE VOLUME - all data gone
```

Run `docker compose up --build` again after changing code: the containers run a
**built image**, not your working tree, so edits do not hot-reload. If that
annoys you, you want path 1B.

---

## Path 1B — Database in Docker, app on your machine

The development workflow. Postgres runs in a container; the API and web run from
your source with hot reload.

### 1B.1 — Install dependencies

```powershell
git clone <repo-url>
cd ai-fitness-coach
npm install
```

One install at the root covers all three workspaces (`packages/shared`,
`apps/api`, `apps/web`) — this is an npm-workspaces monorepo, so do not install
inside the sub-folders.

### 1B.2 — Start PostgreSQL

The app needs Postgres **with the `pgvector` extension**. Plain Postgres will not
do: the migration that builds the schema creates a `vector(768)` column. The
`pgvector/pgvector` image has it built in.

```powershell
docker run -d --name ai-fitness-pg `
  -e POSTGRES_USER=postgres `
  -e POSTGRES_PASSWORD=techexactly `
  -e POSTGRES_DB=ai_fitness `
  -p 5433:5432 `
  -v ai-fitness-pgdata:/var/lib/postgresql `
  pgvector/pgvector:pg18
```

> Two details that bite:
>
> - The volume mounts at `/var/lib/postgresql`, **not**
>   `/var/lib/postgresql/data`. The pg18 image rejects the older path.
> - The container publishes **5433**, not 5432, so it cannot clash with a
>   PostgreSQL you already have installed.

Confirm it is ready:

```powershell
docker exec ai-fitness-pg pg_isready -U postgres
```

On later days you only need `docker start ai-fitness-pg`.

### 1B.3 — Configure

```powershell
Copy-Item .env.example .env
```

The defaults already point at this container on 5433, so **nothing to change**.
`NODE_ENV=development` here, so the production safety checks from 1A.1 do not
apply.

### 1B.4 — Schema and seed data

```powershell
npx prisma generate          # generate the Prisma client
npx prisma migrate deploy    # apply all migrations
npm run db:seed              # 17 nutrition staples
```

**The seed is not optional.** Those staples are the reference data the diet
planner composes meals from. Skip it and generating a diet plan returns a 500.

Verify:

```powershell
docker exec ai-fitness-pg psql -U postgres -d ai_fitness -c "SELECT COUNT(*) FROM nutrition_items;"
# expect 17
```

### 1B.5 — AI provider (optional)

Same three options as [step 9](#step-9--choose-an-ai-provider) in part 2. For a
local model in Docker:

```powershell
docker run -d --name ai-fitness-ollama -p 11434:11434 `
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

Here the app runs on your host, so the default
`OLLAMA_BASE_URL=http://localhost:11434` is correct.

### 1B.6 — Run it

```powershell
npm run dev
```

| | URL |
|---|---|
| Web app | http://localhost:5173 |
| API health | http://localhost:4000/api/v1/health |

Health should answer `{"status":"ok","db":"up"}`.

### 1B.7 — Everyday commands

```powershell
docker start ai-fitness-pg    # only if it is not already running
npm run dev
```

Then optionally load the knowledge base — see
[step 11](#step-11--load-the-knowledge-base-optional).

---

## Docker troubleshooting

| Symptom | Cause and fix |
|---|---|
| `error during connect` / `docker daemon is not running` | Docker Desktop is not started |
| `Refusing to start in production with unsafe configuration` | Path 1A: `.env` still has short/default JWT secrets or a `localhost` `CORS_ORIGIN`. The error lists exactly which — see 1A.1 |
| `DB_PASSWORD is required` | Compose requires it. Set it in `.env` |
| `migrate` exits non-zero and `api` never starts | Read `docker compose logs migrate`. This is by design — a failed migration blocks the deploy |
| Web loads but every API call 502s | `api` is not up. `docker compose logs api` |
| `port is already allocated` | Something else holds 8080 / 5433 / 11434. Change `WEB_PORT`, or stop the other container |
| `Can't reach database server` (path 1B) | `docker start ai-fitness-pg` |
| Migration fails on the `vector` type | Not using the `pgvector/pgvector` image. Recreate the container as in 1B.2 |
| Code changes do nothing (path 1A) | Expected — containers run a built image. `docker compose up --build`, or switch to path 1B |
| Diet plan returns 500 | Seed did not run — `npm run db:seed` (1B), or check `docker compose logs migrate` (1A) |

---

# Part 2 — Without Docker

PostgreSQL, Ollama and the app all run directly on Windows.

## What you are installing, and why

| Component | Why the app needs it | Rough effort |
|---|---|---|
| **Node.js 20+** | Runs the API and the web dev server | 2 min |
| **Git** | Clone the repo, and clone pgvector in step 4 | 2 min |
| **PostgreSQL 16+** | The database | 5 min |
| **pgvector extension** | Stores the AI knowledge base as `vector(768)` | **20–40 min** |
| **Ollama** *(optional)* | Free local AI model | 10 min + downloads |

> **The one genuinely awkward step is pgvector.** It publishes no official
> Windows binary, so it has to be compiled with Microsoft's C++ compiler. That
> means a Visual Studio Build Tools download of ~2–3 GB. Steps 3 and 4 walk
> through it.
>
> **It is not optional, even if you never use the AI features.** The migration
> that builds the entire schema creates a `vector(768)` column, so without the
> extension nothing works — not the diet planner, not check-ins, nothing.

---

## Step 1 — Node.js and Git

Check what you already have:

```powershell
node -v     # need v20 or newer
npm -v
git --version
```

Install whatever is missing:

```powershell
winget install OpenJS.NodeJS.LTS
winget install Git.Git
```

**Close and reopen your terminal** afterwards — installers change `PATH`, and the
window you ran them in will not see it.

---

## Step 2 — Install PostgreSQL

Download the **PostgreSQL Windows installer** from
[postgresql.org/download/windows](https://www.postgresql.org/download/windows/)
(the EDB one), or:

```powershell
winget install PostgreSQL.PostgreSQL.18
```

During the installer:

| Prompt | What to do |
|---|---|
| Components | Keep the defaults. **Leave "Command Line Tools" ticked** — you need `psql` |
| Password for `postgres` | **Write it down.** You need it in step 7 |
| Port | Accept **5432** |
| Stack Builder at the end | Skip it. It does not offer pgvector |

Confirm the service is running:

```powershell
Get-Service postgresql*
# Status should be Running
```

### Put `psql` on your PATH

The installer does not do this. For the current window only:

```powershell
$env:Path += ';C:\Program Files\PostgreSQL\18\bin'
```

To make it permanent (then reopen the terminal):

```powershell
[Environment]::SetEnvironmentVariable(
  'Path',
  [Environment]::GetEnvironmentVariable('Path','User') + ';C:\Program Files\PostgreSQL\18\bin',
  'User')
```

Verify:

```powershell
psql --version
```

> Adjust `18` throughout part 2 if you installed a different major version.
> Check with `Get-ChildItem 'C:\Program Files\PostgreSQL'`.

---

## Step 3 — Install the C++ compiler (for pgvector)

pgvector is C source code. Building it needs MSVC.

**Skip this step if** this file already exists:

```powershell
Test-Path 'C:\Program Files (x86)\Microsoft Visual Studio\2022\BuildTools\VC\Auxiliary\Build\vcvars64.bat'
```

If that printed `False`, install the C++ workload. This works whether or not you
already have Build Tools — it adds the workload to an existing install rather
than duplicating it:

```powershell
winget install --id Microsoft.VisualStudio.2022.BuildTools --override "--quiet --wait --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"
```

It downloads ~2–3 GB and takes a while. When it finishes, run the `Test-Path`
above again — **it must print `True` before you continue.**

> Still `False`? Open **Visual Studio Installer** from the Start menu →
> *Modify* on Build Tools 2022 → tick **Desktop development with C++** →
> *Modify*. The workload is what supplies the compiler; Build Tools alone does
> not include it.
>
> If you have full Visual Studio 2022 (Community/Professional) with the C++
> workload, use its path instead — e.g.
> `C:\Program Files\Microsoft Visual Studio\2022\Community\VC\Auxiliary\Build\vcvars64.bat`.

---

## Step 4 — Build and install pgvector

Open **Command Prompt (cmd.exe) as Administrator**.

Two things matter here, and both cause the most common failures:

- **cmd, not PowerShell.** `vcvars64.bat` is a batch script that sets up the
  compiler environment; PowerShell will not apply it.
- **As Administrator.** The final `install` writes into `C:\Program Files`.

```bat
call "C:\Program Files (x86)\Microsoft Visual Studio\2022\BuildTools\VC\Auxiliary\Build\vcvars64.bat"

set "PGROOT=C:\Program Files\PostgreSQL\18"

cd /d %TEMP%
git clone --branch v0.8.5 https://github.com/pgvector/pgvector.git
cd pgvector

nmake /F Makefile.win
nmake /F Makefile.win install
```

You want to see `Building the objects`, then `Copying the files`, and no errors.

Confirm PostgreSQL can now see it (back in PowerShell):

```powershell
psql -U postgres -c "SELECT * FROM pg_available_extensions WHERE name = 'vector';"
```

One row, version `0.8.5`. **No rows** means the build did not install — see
[troubleshooting](#native-troubleshooting).

---

## Step 5 — Create the database

```powershell
createdb -U postgres ai_fitness
psql -U postgres -d ai_fitness -c "CREATE EXTENSION vector;"
psql -U postgres -d ai_fitness -c "SELECT extversion FROM pg_extension WHERE extname='vector';"
```

The last command should print `0.8.5`. That is the moment the awkward part is
behind you.

---

## Step 6 — Get the app and install dependencies

```powershell
git clone <repo-url>
cd ai-fitness-coach
npm install
```

One `npm install` at the root covers all three workspaces — do not install inside
the sub-folders.

---

## Step 7 — Configure `.env`

```powershell
Copy-Item .env.example .env
```

`.env.example` is written for the **Docker** database on port **5433**. A native
install listens on **5432**, so you must edit three lines:

```env
DB_PORT=5432
DB_PASSWORD=the-password-you-set-in-step-2
DATABASE_URL="postgresql://postgres:the-password-you-set-in-step-2@127.0.0.1:5432/ai_fitness?schema=public"
```

> **Prisma reads `DATABASE_URL`, not the individual `DB_*` parts.** Changing only
> `DB_PORT` will leave you staring at a connection error on 5433. Both must
> agree.
>
> If your password contains `@ : / ? #` or a space, percent-encode it inside the
> URL — `p@ss` becomes `p%40ss`.

Leave everything else alone for now. The AI settings are step 9.

---

## Step 8 — Create the schema and seed reference data

```powershell
npx prisma generate          # generate the Prisma client
npx prisma migrate deploy    # apply all migrations
npm run db:seed              # 17 nutrition staples
```

**The seed is not optional** — see 1B.4 for why.

Verify:

```powershell
psql -U postgres -d ai_fitness -c "SELECT COUNT(*) FROM nutrition_items;"
# expect 17
```

---

## Step 9 — Choose an AI provider

Everything except the AI narrative works without this step. Plans, check-ins and
progress are computed deterministically, and every AI feature falls back to a
rule-based equivalent when no model is reachable.

### Option A — Ollama, running natively (free, offline)

Download the installer from [ollama.com/download](https://ollama.com/download),
or:

```powershell
winget install Ollama.Ollama
```

It installs a background service on `http://localhost:11434` and puts `ollama` on
your `PATH`. **Reopen your terminal**, then pull the two models:

```powershell
ollama pull llama3.2:3b        # ~2 GB, chat
ollama pull nomic-embed-text   # ~274 MB, embeddings
ollama list                    # both should be listed
```

Check it answers:

```powershell
ollama run llama3.2:3b "say hello"
```

Then set in `.env`:

```env
LLM_PROVIDER=ollama
LLM_MODEL=llama3.2:3b
LLM_TIMEOUT_MS=180000

EMBEDDING_PROVIDER=ollama
EMBEDDING_MODEL=nomic-embed-text
OLLAMA_BASE_URL=http://localhost:11434
```

> **Speed.** On CPU only, expect **~2 minutes per coach reply** — hence the
> 180-second timeout. With an NVIDIA or AMD GPU it is far quicker; the native
> installer picks the GPU up automatically, which is its main advantage over the
> container.
>
> **The embedding model must produce 768 dimensions** to match the `vector(768)`
> column. `nomic-embed-text` does. A model of a different width fails at ingest.
>
> **Port 11434 is shared.** If you previously ran the Docker Ollama container,
> stop it first — `docker stop ai-fitness-ollama` — or the native service cannot
> bind the port.

### Option B — a hosted model (fast)

```env
LLM_PROVIDER=gemini
LLM_MODEL=gemini-2.0-flash
GEMINI_API_KEY=your-key-here
LLM_TIMEOUT_MS=30000

EMBEDDING_PROVIDER=gemini
EMBEDDING_MODEL=text-embedding-004
```

`OPENAI_API_KEY` / `ANTHROPIC_API_KEY` work the same way with
`LLM_PROVIDER=openai` or `claude`.

### Option C — no AI for now

Leave `.env` as it is. AI endpoints return `503 LLM_UNAVAILABLE`; everything else
behaves normally.

---

## Step 10 — Run it

```powershell
npm run dev
```

That builds `packages/shared` first, then starts the API and the web dev server
together with colour-coded output.

| | URL |
|---|---|
| Web app | http://localhost:5173 |
| API health | http://localhost:4000/api/v1/health |
| AI status | http://localhost:4000/api/v1/ai/status |

Health should answer `{"status":"ok","db":"up"}`.

---

## Step 11 — Load the knowledge base (optional)

Powers the coach's retrieval. It embeds 40 curated chunks, so it needs a working
embedding provider from step 9. Register an account in the web app first, then in
the browser devtools console on http://localhost:5173:

```js
await fetch('/api/v1/knowledge/ingest', { method: 'POST', credentials: 'include' }).then(r => r.json())
// -> { ingested: 40, model: "..." }
```

On a local CPU model this takes a couple of minutes.

---

## Try it out

Open the web app, register, and complete the profile form. That unlocks the
assessment, diet plan, workout plan, daily check-in, progress charts,
recommendations and the AI coach.

---

## Every day after this

The one-time work is done. To start working:

```powershell
npm run dev
```

That is all. PostgreSQL and Ollama both install as Windows **services** and start
with the machine — you never start them by hand. To confirm:

```powershell
Get-Service postgresql*, ollama*
```

If one is stopped:

```powershell
Start-Service postgresql-x64-18
```

---

## Native troubleshooting

| Symptom | Cause and fix |
|---|---|
| `Can't reach database server at ...:5433` | `.env` still has the Docker port. Set **both** `DB_PORT` and `DATABASE_URL` to 5432 (step 7) |
| `Can't reach database server at ...:5432` | Service stopped — `Start-Service postgresql-x64-18` |
| `password authentication failed for user "postgres"` | The password in `DATABASE_URL` is wrong, or contains a character needing percent-encoding |
| `psql` / `createdb` not recognised | PostgreSQL's `bin` is not on `PATH` — step 2 |
| `nmake` not recognised | You are not in a `vcvars64.bat` shell, or the C++ workload is missing. Steps 3–4 |
| `vcvars64.bat` not found | Build Tools installed without the C++ workload. Redo step 3 |
| `nmake install` → access denied | The cmd window is not elevated. Reopen as Administrator |
| `pg_available_extensions` returns no `vector` row | `PGROOT` in step 4 pointed at the wrong PostgreSQL version. Check `Get-ChildItem 'C:\Program Files\PostgreSQL'`, then rebuild |
| `type "vector" does not exist` during migrate | `CREATE EXTENSION vector` was never run against **this** database — step 5 |
| Diet plan returns 500 | Seed did not run — `npm run db:seed` |
| AI endpoints return 503 | Provider unreachable. Check `GET /api/v1/ai/status`, and `ollama list` |
| Ollama connection refused | Service not running (`Get-Service ollama*`), or the Docker container is holding port 11434 |
| Coach replies take ~2 minutes | Expected on a CPU-only local model. Use a hosted provider (step 9B) |
| `EADDRINUSE` on 4000 or 5173 | A previous `npm run dev` is still alive. `Get-Process node \| Stop-Process` and retry |
| Prisma client type errors after pulling changes | `npx prisma generate` |

---

## Related documents

| Document | What is in it |
|---|---|
| [README](README.md) | Overview, scripts, the one idea worth knowing |
| [Architecture](docs/ARCHITECTURE.md) | Why the system is built this way |
| [API Reference](docs/API.md) | Every endpoint, error code, rate limit |
| [Runbook](docs/RUNBOOK.md) | Deployment, provider switching, database procedures |
| [Known Limitations](docs/LIMITATIONS.md) | What is missing or unverified |
