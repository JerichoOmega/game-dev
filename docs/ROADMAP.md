# Game Dev — Roadmap

## Overview

Development is structured into phases.  Each phase builds on the previous.
**Do not implement features from a later phase before completing the current one.**

---

## PHASE 0 — Foundation ✅ (Current)

**Goal:** Establish the architecture that all subsequent phases depend on.

**Deliverables:**
- Domain model types: Project, Requirement, Decision, System, Feature, Task, WorkOrder, Agent, Asset, Scene, Test, Evidence, Change, Commit, Document
- Repository interfaces (no concrete implementations yet)
- Project Graph abstraction
- Agent role contracts
- Governance risk model (GREEN / YELLOW / RED)
- Change Impact interface
- Game Bible interface
- Godot adapter interface (boundary only)
- Full documentation suite
- Tests for domain behaviour

**Done when:** TypeScript compiles, all tests pass, architecture docs are complete and accurate.

---

## PHASE 1 — Project Continuity

**Goal:** Game Dev understands a project.

**Deliverables:**
- Concrete persistence layer (PostgreSQL + Drizzle)
- CRUD API routes for all domain entities
- Project creation flow
- Requirement management
- Decision recording
- Basic Project Graph population
- Game Bible generation (Documentation Agent, first version)

**Done when:** A user can create a project, add requirements, record decisions, and view a generated Game Bible.

---

## PHASE 2 — AI Development Team

**Goal:** Introduce governed AI agents.

**Deliverables:**
- Director agent (intent parsing)
- Architect agent (decision and system analysis)
- Agent run lifecycle (dispatch → output → review)
- Work order creation and management
- YELLOW-risk review flow

**Done when:** A user can describe intent, the Director creates a plan, and the Architect proposes decisions — all reviewable before execution.

---

## PHASE 3 — Governed Development

**Goal:** Safe, auditable agent actions.

**Deliverables:**
- Full governance layer (GREEN auto-execute, YELLOW review, RED human approve)
- Approval request/decision UI
- Human approval queue
- Agent permission scoping
- Audit trail (History)

**Done when:** No agent can modify code or decisions without appropriate approval.

---

## PHASE 4 — Development Execution

**Goal:** Agents produce real code.

**Deliverables:**
- Developer agent (code generation)
- Task assignment and tracking
- Code change review flow
- Evidence collection
- QA agent (basic test generation)

**Done when:** An approved work order results in real code change, a QA agent runs tests, and evidence is recorded.

---

## PHASE 5 — Godot Development Environment

**Goal:** Game Dev understands a Godot project.

**Deliverables:**
- Concrete Godot adapter implementation
- Scene/node/script parsing
- Godot project settings reader
- Build integration
- Runtime error capture
- Project graph population from Godot project structure

**Done when:** Game Dev can read a Godot project and answer questions about its scenes, scripts, and dependencies.

---

## PHASE 6 — Change Intelligence

**Goal:** Understand what could break before changing it.

**Deliverables:**
- AI-assisted change impact analysis (augmenting graph-derived analysis)
- Risk scoring for proposed changes
- Breaking change detection
- "What breaks if I change X?" queries

---

## PHASE 7 — Project Health

**Goal:** Surface the state of the project at a glance.

**Deliverables:**
- Project health dashboard
- Requirement coverage reports
- Decision freshness alerts
- Test coverage mapping
- Stale Game Bible notifications

---

## PHASE 8 — Asset Intelligence

**Goal:** Track and generate game assets.

**Deliverables:**
- Asset inventory (sprites, audio, tilemaps, fonts)
- Asset dependency tracking (what scenes use this asset?)
- AI asset generation integration (engine-agnostic)

---

## PHASE 9 — Background Development

**Goal:** Agents work while the human is away.

**Deliverables:**
- Background task queue
- Agent-initiated work order drafts
- Async review and approval notifications
- Progress summaries on return

---

## PHASE 10 — Engine Expansion

**Goal:** Support additional game engines.

**Deliverables:**
- Unity adapter
- Unreal adapter (optional)
- Engine adapter registry
- Engine-agnostic project import

---

## PHASE 11 — Autonomous Development Runs

**Goal:** Long-horizon AI development with human checkpoints.

**Deliverables:**
- Multi-agent orchestration
- Checkpoint-based approval workflow
- Rollback support
- Development session recording

---

## PHASE 12 — AI Development Studio

**Goal:** A polished product for independent developers.

**Deliverables:**
- Onboarding flow
- Project templates
- Community roadmap visibility
- Team collaboration features (optional)

---

## PHASE 13 — Ship the Game

**Goal:** The system actively helps you finish and publish.

**Deliverables:**
- Release checklist generation
- Build and export automation
- Store listing assistance
- Post-launch evidence collection
