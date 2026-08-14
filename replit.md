# Game Dev

An AI-native game development studio where the human remains the Creative Director and AI operates as a coordinated development team.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm --filter @workspace/game-dev-core run test` — run core domain tests
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string (Phase 1+)

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Core domain: `lib/game-dev-core` (pure TypeScript types/interfaces, no runtime deps)
- API: Express 5
- DB: PostgreSQL + Drizzle ORM (Phase 1)
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)
- Testing: Vitest

## Where things live

```
lib/game-dev-core/          ← Core domain library (Phase 0)
  src/core/                 ← All domain model types and interfaces
  src/agents/               ← Agent re-exports and extension docs
  src/engines/godot/        ← Godot adapter interface (Phase 5 implementation)
  src/infrastructure/       ← Persistence boundary + ID/time utilities
  tests/                    ← Domain behaviour tests

docs/                       ← Architecture and product documentation
  PRODUCT_VISION.md
  ROADMAP.md
  ARCHITECTURE.md
  PROJECT_INTELLIGENCE.md
  GAME_BIBLE.md
  AGENT_SYSTEM.md
  DEVELOPMENT_GOVERNANCE.md
  CHANGE_IMPACT.md
  ENGINE_ADAPTERS.md

artifacts/api-server/       ← Express API (Phase 1 will add CRUD routes here)
```

## Architecture decisions

- `lib/game-dev-core` has zero runtime dependencies — pure TypeScript types and interfaces. This keeps the domain testable and portable; AI providers and databases cannot bleed into domain logic.
- Repository interfaces only in the core lib — allows swapping persistence without touching domain logic.
- Project Graph uses a flat relationship edge table, not a graph DB. Graph DB can be substituted in Phase 6.
- Game Bible is generated FROM Project Intelligence, not edited directly. Prevents dual source-of-truth.
- Agents are scoped by WorkOrder read/write lists — prevents agents from touching entities outside their task.
- Governance risk model (GREEN/YELLOW/RED) gates autonomous vs. approval-required actions.
- History is append-only — provides trustworthy provenance.

## Product

Game Dev organises development around 10 pillars: Project Intelligence, Game Bible, Requirements & Decisions, Project Graph, Governed AI Agents, Change Impact Analysis, QA/Evidence, Human Approval, Engine Adapters, and Eventual Autonomous Development.

Current milestone: **Phase 0 — Foundation** (complete). Next: Phase 1 — Project Continuity.

See `docs/ROADMAP.md` for the full 13-phase roadmap.

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Do NOT add concrete database implementations or AI provider calls to `lib/game-dev-core`. That package is domain types only.
- The Game Bible must never be edited directly — it is generated from Project Intelligence.
- No agent may self-authorize RED-risk actions. RED always requires explicit human approval.
- Godot adapter (`src/engines/godot/`) is interface-only until Phase 5. Do not build the concrete implementation before Phase 1 is complete.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
- `docs/ARCHITECTURE.md` — layer diagram and key decisions table
- `lib/game-dev-core/src/index.ts` — barrel export for the entire domain library
