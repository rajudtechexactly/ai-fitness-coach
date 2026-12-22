# Known Limitations

An honest register of what is missing, unverified, or would break under
conditions this build has not met. Kept deliberately blunt: the failure mode this
document exists to prevent is someone assuming a gap is covered because the
project looks finished.

Ordered by how likely each is to cause a real problem.

---

## Blockers for a real production launch

### 1. No frontend tests at all

268 tests, **zero** covering React. Components, hooks, the onboarding flow, and
form validation have no automated coverage. A refactor of the web app is
currently unguarded.

The backend was prioritised because that is where the security and data-integrity
risk lives, but this is a real gap, not a deliberate scope decision.

**To close:** Vitest + Testing Library for the card components and the auth/
onboarding flow; Playwright for the critical path (register → profile → plan →
check-in).

### 2. Rate limiting is in-memory, so scaling out breaks it

Each replica keeps its own counters. Running three replicas means an attacker
effectively gets three times the limit, and counters reset on every deploy.

**To close:** a Redis store for `express-rate-limit` before running more than one
instance. This is the single change that blocks horizontal scaling.

### 3. LangChain dependency advisories are mitigated, not fixed

`npm audit --omit=dev` reports three transitive issues. The patched releases
require `@langchain/core` 1.x — a major upgrade of the entire AI stack.

| Package | Severity | Current status |
|---|---|---|
| `langsmith` | High (SSRF via tracing headers) | Mitigated — tracing is pinned off in `config/env.ts` and the API keys deleted from the environment, so the vulnerable path cannot run |
| `fast-xml-parser` | Moderate | Not reachable — the app never builds XML |
| `uuid` | Moderate | Not reachable — no call site passes `buf` |

**To close:** upgrade to `@langchain/core` 1.x as its own scoped piece of work,
with full re-verification of the provider, tool loop, memory, and structured
output. Deliberately not bundled into the security milestone.

### 4. Local model latency makes the app unusable as-is

The development setup uses `llama3.2:3b` via Ollama on CPU: **~2 minutes per
coach turn**. Fine for verifying the stack, unacceptable for users.

**To close:** point `LLM_PROVIDER` at a funded hosted provider. One env var; the
abstraction is verified against Gemini and Ollama.

---

## Quality gaps

### 5. AI narrative is currently worse than the rule-based text it replaced

With the 3B local model, the AI weekly review is vaguer than `weekly-coach.ts`
and cites fewer specific numbers. Observed failures: an improvement
recommendation tagged `tone: 'positive'`; a "post-workout shake" suggested
despite the persona forbidding assumed supplement budgets; and, in one case,
correct arithmetic *about* a correct number being wrong (191 g called "slightly
below" a range it was above).

The number guard catches invented figures, but it cannot catch wrong *reasoning*
about correct figures.

**To close:** re-evaluate on a stronger model before enabling AI narrative by
default. The rule-based fallback currently reads better.

### 6. Retrieval precision is bounded by corpus coverage

Correct retrievals and irrelevant ones overlap in similarity score, so no
threshold cleanly separates them. Three layers compensate (absolute floor,
relative drop-off, prompt instruction), and the corpus is only 40 chunks.

Weak scores usually mean a **gap in the corpus**, not a bad threshold — one
question went 0.577 → 0.716 purely because a relevant chunk was added. Expand
coverage before tuning numbers, and re-measure after either changes.

### 7. Nutrition data is approximate and unreviewed

The 17 staples carry per-100g macros and rupee costs that were chosen as
plausible values for Indian/Bengali staples. They have **not** been checked
against a reference database or current market prices.

Every calorie and cost figure the app produces is only as good as this table.

**To close:** validate against ICMR-NIN tables and real local pricing before
anyone relies on the numbers.

---

## Design constraints

### 8. No streaming responses

Coach replies are request/response. A user waits for the whole answer with no
feedback. Streaming needs SSE or WebSockets, which the tool loop does not model.

### 9. No CSRF tokens

Mitigated by `SameSite=Lax` cookies and same-origin nginx, but not eliminated.
If the API is ever served cross-origin, add tokens.

### 10. No write tools for the coach

Deliberate. A write tool would let the model mutate the data every calculation
trusts — a misread message could log a workout that never happened. The intended
path is confirmation-gated proposals the user approves, routed through the normal
validated services.

### 11. Single-tenant model

No organisations, coach-with-clients, or shared plans. Adding them means
revisiting every `WHERE userId` in the repositories.

### 12. No background job queue

Conversation summarisation runs inline (roughly every ten turns) and adds latency
to that turn. Fine at this scale; a queue is the production answer.

---

## Operational gaps

### 13. No automated dependency scanning in CI

The audit in `docs/` is a point-in-time snapshot. Nothing fails the build when a
new advisory lands.

### 14. No error tracking or metrics

Structured logs via Pino, but no Sentry, no metrics, no dashboards, no alerting.
In production you would learn about failures from users.

### 15. No backup or restore procedure

Nothing documented or automated for the database.

### 16. Health checks do not verify the LLM provider

`/health/ready` checks the database only. An instance with an unreachable model
provider reports ready — arguably correct, since the app degrades rather than
fails, but it means provider outages are invisible to monitoring.

---

## Things that are done, despite looking risky

Recorded so nobody spends time re-investigating:

- **Cross-user data isolation** — covered by integration tests, including
  ownership checks that run before any model call.
- **Tool identity binding** — cross-tenant access is unrepresentable; adding an
  identity field to a tool schema fails at startup.
- **Auth token handling** — refresh tokens hashed at rest, single-use, rotated;
  per-device logout verified.
- **Graceful shutdown** — drains in-flight requests, verified in-container.
- **Production config safety** — the API refuses to boot on default or short
  secrets, verified.
- **Route auth coverage** — a test walks the real Express route table; a new
  unprotected route fails CI automatically.
