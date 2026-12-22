# Architecture

This document explains **why** the system is built the way it is. The code shows
what it does; this covers the decisions that are not obvious from reading it, and
the ones a future maintainer is most likely to want to reverse.

---

## The rule everything else follows

> **Deterministic code owns every number and every actionable decision.
> The LLM writes narrative, and only narrative.**

A fitness app that tells someone to eat 2,870 calories is making a claim they
will act on. If a language model produced that number, nobody can explain where
it came from, reproduce it, or test it.

So the split is enforced structurally, in four layers:

| Layer | Mechanism |
|---|---|
| Computation | Pure, unit-tested modules (`fitness-math`, `diet-composer`, `weekly-analyzer`, `signal-detectors`) |
| Prompt | Numbers reach the model inside a `<facts>` block it is told is the only source of truth |
| Validation | `number-guard.ts` rejects AI narrative containing figures the analyzer never produced |
| Fallback | Every AI feature degrades to a rule-based equivalent |

The fourth layer earned its keep unintentionally: the Gemini key's quota was
exhausted for much of development, and the app remained fully usable throughout.

**This is the decision least worth reversing.** Everything else here is a
trade-off; this one is the reason the app's advice can be trusted.

---

## Shape

```
packages/shared     Zod schemas + DTOs - one source of truth for FE and BE
apps/api            Express + Prisma. route -> controller -> service -> repository
apps/web            React + Vite + React Query
prisma/             schema, migrations, seed
```

**Services never see `req`/`res`.** They take plain arguments and return plain
data, which is what makes them testable without HTTP and reusable from a script,
a job, or a tool call.

**Every logic-heavy feature has a pure core** — a module with no I/O that can be
exhaustively unit-tested. The surrounding service handles persistence. This is
why 183 of 268 tests need no database.

---

## Decisions worth knowing about

### Auth: short JWT + rotating opaque refresh token

Access tokens are JWTs (15 min) so request authentication needs no database
round trip. Refresh tokens are opaque random strings, **SHA-256 hashed at rest**,
single-use, and rotated on every refresh.

Hashing matters because a database leak otherwise hands over live sessions.
Rotation matters because a stolen token stops working the moment either party
uses it.

Logout revokes **only the presented session** — signing out on a phone must not
sign you out on a laptop.

### The client cannot send conversation history

`POST /ai/coach/ask` accepts a single message plus an optional conversation id.
It originally accepted a `messages[]` transcript, which meant a user could
**forge assistant turns** and steer the model past its own instructions. History
is now loaded server-side. This is a security boundary, not an API style choice.

### Coach tools cannot express cross-user access

Tools receive identity from a server-supplied `ToolContext`. Their input schemas
contain no identity fields at all, and `defineTool` **throws at startup** if one
is ever added. Cross-tenant access is not "blocked by a check" — it is
unrepresentable, and a mistake becomes a boot failure rather than a data leak.

### RAG is for general knowledge only

The vector store holds curated fitness and nutrition knowledge. User progress,
plans and history are **never embedded** — that data is authoritative in
relational tables and is read exactly by tools. Answering "what is my protein
target" from a fuzzy nearest-neighbour match over a stale snapshot would invert
the core rule.

### LangGraph was evaluated twice and not adopted

Considered for the weekly review (M19) and the recommendation engine (M20). Both
turned out to be linear flows with at most one branch, over pure local functions
— no concurrency, cycles, or checkpointing. A graph would have added a dependency
and indirection without adding capability.

Adopt it when a flow genuinely needs concurrent branches or cycles. Not before.

### Prompts are typed functions, not LangChain templates

LangChain's `PromptTemplate` uses untyped `{var}` substitution that fails at
runtime and collides with the JSON braces in our prompts. Typed render functions
give compile-time safety, real conditionals, and tests that need neither an LLM
nor LangChain. Each template carries its output schema and a version, so
persisted AI output is traceable to the exact prompt that produced it.

### Retrieval is automatic, not a tool

The coach could have been given a `search_knowledge` tool. That would make
knowledge availability depend on a weak model choosing to call it, and add a full
extra round trip. Retrieval runs automatically on the user's message — one
embedding call, ~50 ms — and failure is non-fatal.

**Measured caveat, recorded in code:** correct retrievals and irrelevant ones
overlap in similarity score, so no threshold cleanly separates them. Three layers
compensate: an absolute floor, a relative drop-off from the best match, and a
prompt instruction to ignore context that does not answer the question.

Weak retrieval scores usually mean a **gap in the corpus**, not a bad threshold —
one question went 0.577 → 0.716 purely because a relevant chunk was added.

### Migrations run as a release step, never on boot

Multiple replicas starting together would race to migrate the same database, and
a failed migration should fail the deploy rather than send the API into a crash
loop. The nutrition seed runs with it: those 17 staples are **reference data**,
and the diet planner cannot compose a single meal without them.

---

## Where the seams are

If you need to change something, these are the intended places:

| To change | Touch |
|---|---|
| LLM provider | `LLM_PROVIDER` env var — verified against Gemini and Ollama |
| Embedding provider | `EMBEDDING_PROVIDER` — must produce 768 dims |
| What the coach can read | `ai/tools/coach-tools.ts` |
| What the coach sounds like | `ai/prompts/persona.ts` |
| Knowledge content | `modules/knowledge/knowledge-corpus.ts`, then re-ingest |
| Recommendation logic | `modules/recommendation/signal-detectors.ts` — pure, 32 tests |
| AI vs rule-based narrative | `modules/review/ai-weekly-coach.ts` falls back to `weekly-coach.ts` |

---

## What this architecture is not good at

- **Horizontal scaling today.** Rate-limit counters are in-memory, so each
  replica enforces its own limit. Redis is required first.
- **Streaming responses.** Coach replies are request/response. A chat UI that
  streams tokens needs SSE or WebSockets, which the tool loop does not currently
  model.
- **Multi-tenancy beyond per-user scoping.** There are no organisations, coaches
  with clients, or shared plans. Adding them means revisiting every `WHERE
  userId` in the repositories.
