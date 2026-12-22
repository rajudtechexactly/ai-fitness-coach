# API Reference

Base URL: `/api/v1`

**Authentication** is via httpOnly cookies set on register/login. Send them with
every request (`credentials: 'include'` in the browser). Every endpoint requires
a session except those marked **public**.

**Errors** all share one envelope:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [...] } }
```

| Code | Status | Meaning |
|---|---|---|
| `VALIDATION_ERROR` | 400 | Request failed schema validation; `details` lists the fields |
| `MALFORMED_JSON` | 400 | Body was not valid JSON |
| `UNAUTHORIZED` | 401 | Missing, invalid, or expired session |
| `FORBIDDEN` | 403 | Authenticated but not permitted |
| `NOT_FOUND` | 404 | Does not exist, **or belongs to another user** |
| `CONFLICT` | 409 | Duplicate, or a prerequisite step is missing |
| `PAYLOAD_TOO_LARGE` | 413 | Body over 100 kB |
| `RATE_LIMITED` | 429 | See the `RateLimit` response header |
| `LLM_UNAVAILABLE` | 503 | Model provider failed, timed out, or is out of quota |
| `INTERNAL_ERROR` | 500 | Unexpected; details are logged, never returned |

> Accessing another user's resource returns **404, not 403** — a 403 would
> confirm the id exists.

---

## Health

| Method | Path | Notes |
|---|---|---|
| GET | `/health` | **public** — combined view for humans |
| GET | `/health/live` | **public** — liveness. Checks no dependencies |
| GET | `/health/ready` | **public** — readiness. 503 when the database is unreachable |

Use `/health/live` for restart decisions and `/health/ready` for load-balancer
membership. Conflating them turns a database incident into a full outage.

## Auth

| Method | Path | Notes |
|---|---|---|
| POST | `/auth/register` | **public** — 5/hour per IP subnet |
| POST | `/auth/login` | **public** — 10 failures/15 min; successes are not counted |
| POST | `/auth/refresh` | **public** — rotates the refresh token; the old one is revoked |
| POST | `/auth/logout` | **public** — revokes only the presented session |
| GET | `/auth/me` | Current user |

## Profile and assessment

| Method | Path | Notes |
|---|---|---|
| GET | `/profile` | |
| PUT | `/profile` | Upsert. Required before most other features |
| POST | `/assessment` | Computes BMR/TDEE/macros. History is retained |
| GET | `/assessment` | Latest |

## Plans

| Method | Path | Notes |
|---|---|---|
| POST | `/diet` | Generate. Deactivates the previous plan atomically |
| GET | `/diet` | Active plan with meals, items, macros and cost |
| POST | `/workout` | Generate a weekly split |
| GET | `/workout` | Active plan |
| GET | `/workout/library` | Curated exercises for swap menus, by type and phase |
| PUT | `/workout/schedule` | Rewrite which session type sits on which weekday |
| PUT | `/workout/days/:day/exercises` | Replace one day's exercises |

Every training day is generated with three phases: `WARMUP` (dynamic
stretching), `MAIN`, and `COOLDOWN` (static stretching). Static stretching is
never placed before the main work - held stretches beforehand slightly reduce
force output.

Both customisation endpoints **replace** rather than patch, so add, remove,
reorder and edit are one atomic write and `order` is derived server-side from
array position. `PUT /workout/schedule` requires all seven days. Changing a
day's type refills it from the library for the new type; days whose type is
unchanged keep their edits.

Editing sets `isCustomized` on the plan, which the UI uses to warn before
regenerating. Progressive-overload guidance is attached server-side to main
resistance work only - never to a warm-up round or a held stretch.

Plan totals are always the sum of their parts, which are in turn derived from
seeded `NutritionItem` rows. No figure in a plan is model-authored.

## Daily loop

| Method | Path | Notes |
|---|---|---|
| POST | `/checkin` | Upsert — one check-in per user per day (enforced by a compound key) |
| GET | `/checkin` | Today, or `?date=YYYY-MM-DD` |
| GET | `/checkin/history` | |
| GET | `/progress/summary` | Series + computed stats |
| GET | `/progress/entries` | Measurement history |
| POST | `/progress/entries` | Log measurements |

## Coaching

| Method | Path | Notes |
|---|---|---|
| POST | `/review` | Generate the weekly review. `generatedBy` is `AI` or `RULES` |
| GET | `/review` | Latest |
| GET | `/review/history` | |
| GET | `/recommendations` | Deterministic items + a focus note |

`/recommendations` races the AI focus note against a 2.5s deadline. The items
are always computed and always present; `noteGeneratedBy` tells you which path
produced the note.

## AI coach

| Method | Path | Notes |
|---|---|---|
| POST | `/ai/coach/ask` | `{ conversationId?, message }` — **10/min per user** |
| GET | `/ai/coach/conversations` | Thread list |
| GET | `/ai/coach/conversations/:id` | Full transcript |
| DELETE | `/ai/coach/conversations/:id` | Cascades to messages |
| GET | `/ai/status` | Provider and model; makes no model call |
| POST | `/ai/ping` | Round-trip check — **10/min per user** |
| GET | `/ai/tools` | Tool catalogue |

> The request body takes **one message**, not a transcript. History is loaded
> server-side so assistant turns cannot be forged.

Responses include `toolsUsed` and `sources`, so the UI can show what an answer
was grounded in.

## Knowledge (RAG)

| Method | Path | Notes |
|---|---|---|
| GET | `/knowledge/stats` | Corpus size and embedding model |
| POST | `/knowledge/search` | `{ query, topK?, minSimilarity?, category? }` |
| POST | `/knowledge/ingest` | Re-embeds the corpus — **development only** |

## Development-only

Disabled when `NODE_ENV=production`:

| Method | Path |
|---|---|
| GET | `/ai/prompts`, `/ai/prompts/:id/preview` |
| POST | `/ai/tools/:name/run` |

`/ai/tools/:name/run` still binds identity from the session — it cannot read
another user's data even in development.

---

## Rate limits

| Scope | Limit | Keyed by |
|---|---|---|
| Login / refresh | 10 per 15 min (failures only) | IP subnet |
| Registration | 5 per hour | IP subnet |
| LLM endpoints | 10 per minute | **User** |
| Generation (plans, reviews, recommendations) | 30 per hour | **User** |
| Everything else | 120 per minute | IP subnet |

LLM limits are keyed by user because the cost is attributable to an account, not
an address. Limits are enforced when `NODE_ENV=production`, or when
`RATE_LIMIT_ENABLED=true`.
