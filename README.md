# Game Dev

**An AI-native game development studio where the human remains the Creative Director and AI operates as a coordinated development team.**

Game Dev is not a game generator or an AI coding assistant. It is a structured environment that maintains **Project Intelligence** — a living, traceable model of what a game is, why it is designed a certain way, and what still needs to be done — and uses that intelligence to govern a team of AI agents that help you finish and ship.

---

## Current Status: Phase 0 — Foundation

The core domain library (`lib/game-dev-core`) has been established. It contains:

- All domain model types: Project, Requirement, Decision, System, Feature, Task, WorkOrder, Agent, Asset, Scene, Test, Evidence, Change, Commit, Document
- Project Graph relationship model
- Agent role contracts (Director, Architect, Developer, QA, Documentation)
- Governance model (GREEN / YELLOW / RED risk tiers)
- Change Impact Analysis interface
- Game Bible interface
- Godot engine adapter interface (boundary only — implementation is Phase 5)
- Full documentation suite (`docs/`)
- Tests for all foundational domain behaviour

---

## Documentation

| Document | Description |
|----------|-------------|
| `docs/PRODUCT_VISION.md` | Mission, thesis, target user |
| `docs/ROADMAP.md` | Development phases (0–13) |
| `docs/ARCHITECTURE.md` | Layer diagram, decisions, package structure |
| `docs/PROJECT_INTELLIGENCE.md` | The intelligence model in detail |
| `docs/GAME_BIBLE.md` | Game Bible design and constraints |
| `docs/AGENT_SYSTEM.md` | Agent roles, workflow, extension pattern |
| `docs/DEVELOPMENT_GOVERNANCE.md` | Risk tiers, approvals, permissions |
| `docs/CHANGE_IMPACT.md` | Impact analysis design |
| `docs/ENGINE_ADAPTERS.md` | Adapter architecture, Godot interface |

---

## Repository

GitHub: https://github.com/JerichoOmega/game-dev

---

## Stack

- **Monorepo:** pnpm workspaces, TypeScript 5.9, Node.js 24
- **Core domain:** `lib/game-dev-core` (no runtime dependencies — pure TypeScript types and interfaces)
- **API server:** Express 5 (`artifacts/api-server`)
- **Database:** PostgreSQL + Drizzle ORM (Phase 1)
- **Testing:** Vitest

---

## Running Tests

```bash
pnpm --filter @workspace/game-dev-core run test
```

## Typechecking

```bash
pnpm run typecheck
```

---

## Development Phases

See `docs/ROADMAP.md` for the full roadmap.

**Next:** Phase 1 — Project Continuity (concrete persistence, CRUD API routes, Game Bible generation)
