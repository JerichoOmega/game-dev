# Game Dev — Architecture

## Guiding Principles

1. **Modularity** — core domain logic is independent from UI, AI providers, and databases.
2. **Engine-agnostic core** — Project Intelligence does not depend on Godot or any other engine.
3. **LLM-agnostic agents** — agent contracts do not reference OpenAI, Anthropic, or any specific model.
4. **Explicit domain models** — structured types over vague "memory" abstractions.
5. **Provenance** — every consequential change has a recorded author and reason.
6. **Human primacy** — the governance layer cannot be bypassed by any agent.
7. **Provider independence** — own the orchestration layer; AI providers are replaceable components.
8. **Evidence over AI claims** — every significant finding is backed by structured, recorded evidence.

---

## Layer Diagram

```
┌─────────────────────────────────────────────────────────┐
│           Creative Director Studio (Phase 2)            │  Web UI
├─────────────────────────────────────────────────────────┤
│                     API Server                          │  artifacts/api-server
├───────────────────────┬─────────────────────────────────┤
│   Agents              │   Project Intelligence          │  lib/game-dev-core/src/core/intelligence
│   (src/agents/)       │   (aggregation + analysis)      │
├───────────────────────┴──────┬──────────────────────────┤
│                              │   Domain Models          │  lib/game-dev-core/src/core/
│   Core Domain                │   - Project              │
│   (lib/game-dev-core)        │   - Requirements         │
│                              │   - Decisions            │
│                              │   - Graph                │
│                              │   - Tasks / WorkOrders   │
│                              │   - Agents               │
│                              │   - Governance           │
│                              │   - Evidence / History   │
│                              │   - Game Bible           │
├──────────────────────────────┴──────────────────────────┤
│   Persistence boundary (repository interfaces)          │  lib/game-dev-core/src/infrastructure
├─────────────────────────────────────────────────────────┤
│   Concrete persistence (Drizzle + PostgreSQL)           │  Phase 1
├──────────────────────────────┬──────────────────────────┤
│   Engine Adapters            │   AI Provider Adapters   │
│   - Godot (Phase 5)          │   - (Phase 2+, pluggable)│
│   - Unity (Phase 13)         │                          │
└──────────────────────────────┴──────────────────────────┘
```

---

## Package Structure

```
lib/game-dev-core/          ← Core domain library (Phase 0 — complete)
  src/core/
    project/                ← Project entity
    intelligence/           ← ProjectIntelligence service interface
    requirements/           ← Requirement entity + repository interface
    decisions/              ← Decision entity + repository interface
    graph/                  ← Project Graph edges + query interface
    tasks/                  ← Task + WorkOrder entities
    agents/                 ← Agent contracts (roles, runs, output, review)
    approvals/              ← Governance (risk levels, permissions, approvals)
    evidence/               ← Evidence + TestRunEvidence
    history/                ← Change + Commit (append-only audit log)
    game-bible/             ← Game Bible projection interface
  src/agents/               ← Re-exports + extension pattern docs
  src/engines/godot/        ← Godot adapter interface (Phase 5 implementation)
  src/infrastructure/
    persistence/            ← ProjectIntelligenceStore interface + utilities

artifacts/api-server/       ← Express API (Phase 1 adds CRUD routes here)
```

---

## Data Flow

### Human intent → Project update

```
Human input
  → Director agent receives WorkOrder
  → Director reads ProjectIntelligence
  → Director proposes Requirements / Decisions / Tasks
  → Director submits ApprovalRequest (if RED-risk)
  → Human approves via ApprovalDecision
  → Specialist agent (Architect / Developer / QA) receives WorkOrder
  → Agent produces AgentOutput
  → Review is recorded
  → Project entities are updated
  → History records Change
  → Game Bible is marked stale
  → Documentation Agent regenerates affected sections
```

### "What breaks if X changes?"

```
EntityRef (subject of proposed change)
  → ProjectGraphRepository.impactedBy(entity, depth)
  → Returns affected EntityRefs
  → ProjectIntelligence.analyzeChangeImpact() annotates with risk
  → ChangeImpactResult returned to user / agent
```

### Overall Development Loop

```
Idea → Research → Design → Prototype → Evidence → Commit
     → Production → Create → Build → Play → QA → Ship
```

---

## Key Architectural Decisions

| ID | Decision | Rationale |
|----|----------|-----------|
| DEC-0001 | Core domain is a separate `lib/` package with no runtime deps | Keeps domain logic testable and portable; prevents AI provider bleed |
| DEC-0002 | Repository interfaces, not concrete classes, in the core lib | Allows swapping persistence without changing domain logic |
| DEC-0003 | Project Graph uses a flat edge table, not a graph DB | Simpler initial implementation; graph DB can be substituted later |
| DEC-0004 | Game Bible is generated FROM intelligence, not edited directly | Prevents dual source-of-truth and keeps the Bible always consistent |
| DEC-0005 | Agents are scoped by WorkOrder read/write lists | Prevents agents from accessing entities outside their task scope |
| DEC-0006 | RiskLevel drives autonomous vs. approval-required actions | Ensures human remains in control without blocking low-risk automation |
| DEC-0007 | Godot adapter is an interface-only stub at Phase 0 | Prevents engine coupling before the core architecture is stable |
| DEC-0008 | History is append-only (no updates or deletes) | Provides trustworthy provenance; all changes are traceable |
| DEC-0009 | Prototype and Production are distinct operating modes | Prototype prioritizes speed; Production requires tests, docs, evidence |
| DEC-0010 | Provider independence enforced at agent interface boundary | AI models, asset generators, and engines are replaceable components |

---

## What Is NOT in the Core Domain Library

- Concrete database schemas (Phase 1, Drizzle)
- AI provider calls (Phase 2+, pluggable adapters — full AI Studio in Phase 8)
- Express route handlers (API server)
- Godot file parsing (Phase 5, Godot adapter implementation)
- Unity / Unreal adapters (Phase 13, Multi-Engine)
- UI components (Phase 2, Creative Director Studio)
- Asset generation pipelines (Phase 6, Atlas / Creative Studio)
- Runtime intelligence (Phase 7)
