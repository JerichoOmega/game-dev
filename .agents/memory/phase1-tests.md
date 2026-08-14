---
name: Phase 1 Vitest setup
description: Vitest config, test isolation rules, API test patterns
---

# Phase 1 Vitest Setup

## Config (`artifacts/api-server/vitest.config.ts`)
- `pool: "forks"` + `singleFork: true` — all test files share one process
- `.js` extensions resolved to `.ts` via `extensionAlias`
- `conditions: ["workspace", "import", "module", ...]` — needed for workspace package resolution

## Test isolation rules
- Unit tests (persistence, graph, history, game-bible, intelligence): use `makeStore()` inside `beforeEach` for complete isolation — NEVER use the global store singleton
- API route tests (api-routes.test.ts): use `initStore()` in module-level `beforeAll`, then all routes use the shared singleton
  - CRITICAL: do NOT share state between `it()` blocks in API tests — each test must create its own project/entities inline
  - Pattern: define `createProject()` / `createEntity()` helpers inside the describe and call them within each `it()`

**Why:** With `singleFork: true`, all test files share one Node process. If API tests rely on `reqId` set by a prior `it()`, concurrency or ordering issues cause `undefined` IDs. Self-contained tests are robust.

## Store singleton and tests
- `delete process.env["DATABASE_URL"]` at top of api-routes.test.ts to force in-memory store
- `initStore()` can be called multiple times — it's idempotent (checks `if (_store) return _store`)

## Test counts (Phase 1)
- `persistence.test.ts`: 14 tests
- `graph.test.ts`: 6 tests
- `history.test.ts`: 6 tests
- `game-bible.test.ts`: 9 tests
- `intelligence.test.ts`: 10 tests
- `api-routes.test.ts`: 25 tests
- Total Phase 1: 70 tests
- Total Phase 0: 52 tests (must remain passing)
