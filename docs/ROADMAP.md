# Game Dev — Master Roadmap v1.0

> **Status: LOCKED**
> This is the canonical product roadmap as of August 2026.
> Do not modify without an explicit strategic review session.

---

## Product North Star

Game Dev is an AI-native game development operating system.

A human remains the Creative Director while specialized AI agents handle research, design, engineering, creative production, QA, and release work under explicit governance.

The overall development loop is:

```
Idea → Research → Design → Prototype → Evidence → Commit → Production → Create → Build → Play → QA → Ship
```

Project Intelligence is the connective tissue and source of truth.

The Game Bible is a human-readable projection of Project Intelligence — NOT the canonical database.

---

## Locked Implementation Order

After Phase 0, proceed in this exact sequence:

1. Phase 1 — Project Intelligence
2. Phase 2 — Creative Director Studio
3. Phase 3 — Idea Lab
4. Phase 4 — Prototype Lab
5. Phase 5 — Engine Control
6. **First complete vertical slice: Idea → Playable Prototype**
7. Then expand through Phase 6 onward.

Do NOT jump ahead into native 3D generation, runtime AI, or large autonomous-agent systems before Project Intelligence, Creative Director, Prototype, and Engine Control layers are proven.

---

## Locked Architectural Principles

1. Project Intelligence is the source of truth.
2. Human remains the Creative Director.
3. Own the orchestration layer.
4. Provider independence.
5. Engine independence.
6. Prototype and production are different modes.
7. Important changes must be explainable.
8. Evidence over AI claims.
9. Deterministic execution around probabilistic AI.
10. Build vertical slices rather than disconnected demos.
11. Do not prematurely train models.
12. Users should not need to understand the underlying provider stack.

---

## PHASE 0 — FOUNDATION

**Status: ✅ COMPLETE**

### Verification
- 52 tests passing
- TypeScript builds clean

### Deliverables (preserved as baseline)

- Project domain model
- Requirements with stable `REQ-<CAT>-<NNN>` identifiers and revision history
- Decisions with stable `DEC-<NNNN>` identifiers and supersession chains
- Project relationship graph (14 relationship types)
- Tasks and bounded Work Orders with read/write scope
- Agent roles and capabilities (Director, Architect, Developer, QA, Documentation)
- Agent runs, outputs, and reviews
- GREEN / YELLOW / RED governance model
- Permissions and approval requests/decisions
- Evidence and test-run evidence
- Append-only history and commits
- Project Intelligence service interface
- Game Bible projection interface
- Godot adapter interface (boundary only)
- Persistence abstractions (`ProjectIntelligenceStore`)
- Full documentation suite
- All tests

---

## PHASE 1 — PROJECT INTELLIGENCE

**Status: ⏳ NEXT**

### Goal

Turn the Phase 0 foundation into a persistent, queryable, explainable project system.

### Build

- Real persistent storage (PostgreSQL + Drizzle)
- Concrete repository implementations
- Project graph traversal
- Change-impact analysis
- Artifact provenance
- Requirement / decision / history traceability
- Project Intelligence queries
- Game Bible generation from Project Intelligence
- Staleness detection and synchronization

### Exit Criterion

A project can be persisted, queried, changed, traced, and regenerated without loose documents becoming the source of truth.

---

## PHASE 2 — CREATIVE DIRECTOR STUDIO

### Goal

Turn the domain platform into the actual Game Dev application.

### Build

- Creative Director workspace
- Project dashboard
- Studio activity feed
- Milestones
- Approval queue
- Risk visibility
- Project health overview
- Active-agent visibility
- Natural-language command center
- Context-aware AI conversations
- Impact previews before consequential changes

### Studio Roles

Use persistent roles plus dynamic specialists rather than a huge fixed agent roster:

- Design
- Engineering
- Creative
- QA
- Production
- Publishing

---

## PHASE 3 — IDEA LAB

### Goal

Let users determine whether an idea is worth building before creating a production project.

### Build

- Idea workspace
- Game concept development (core fantasy, player promise, core loop)
- Mechanics exploration
- Genre / platform / audience definition
- Inspirations and competitor references
- Idea branching and lineage
- Concept variations
- Game-specific research
- Competitive analysis
- Market / trend intelligence
- Player sentiment analysis
- Differentiation analysis
- Opportunity reports
- Concept stress tests
- Idea → Prototype promotion workflow

Ideas remain lightweight until promoted into a project.

---

## PHASE 4 — PROTOTYPE LAB

### Goal

Prove whether an idea is fun before committing to full production.

### Build

- Prototype workspace
- Prototype-specific project state
- Reusable game-type scaffolds
- Rapid implementation workflows
- Forkable experiments
- Instant playable previews
- Hypothesis tracking
- Experiment tracking
- Playtest evidence
- Prototype evaluation
- Promote / discard workflow

### Initial Scaffold Categories

- Tactical RPG
- Action RPG
- Platformer
- Roguelike
- Strategy
- Survival
- Narrative RPG
- Third-person action
- Multiplayer prototype

Prototype mode prioritizes speed and experimentation over production-grade architecture.

---

## PHASE 5 — ENGINE CONTROL

### Goal

Give agents reliable and observable control over a real game engine.

Godot is the first implementation.

### Build

- Project inspection
- Scene inspection
- Node creation / modification
- Script creation / modification
- Project execution
- Runtime observation
- Error inspection
- Automated tests
- Evidence capture
- Asset import
- Build / export

### Core Loop

```
Change → Run → Observe → Diagnose → Change → Verify
```

### Before/After Previews For

- Code
- Scenes
- Assets
- Configuration
- Gameplay behavior

Keep engine control adapter-based so Unity, Unreal, and other engines can be added later (Phase 13).

---

## FIRST MAJOR VERTICAL SLICE

**Target: Idea → Playable Prototype** (after Phase 5)

1. User describes a small game.
2. Game Dev creates a lightweight concept.
3. Minimal requirements are established.
4. Prototype plan is generated.
5. Godot project is scaffolded.
6. Agents receive bounded Work Orders.
7. Placeholder assets are created.
8. Core gameplay is implemented.
9. Game runs.
10. Automated tests execute.
11. User plays the prototype.
12. Evidence is recorded.
13. Game Dev evaluates the result.
14. User chooses whether to iterate, promote, or discard.

---

## PHASE 6 — ATLAS / CREATIVE STUDIO

### Goal

Build an integrated creative production environment rather than simply linking users to external AI generators.

Asset Intelligence treats assets as first-class project entities, tracking:

- Identity, type, source, provenance
- Style, technical metadata, generation history
- Dependencies, engine compatibility, performance characteristics
- Usage locations, approval state

### Provider Abstraction

Supports: image generation, 3D generation, audio/music, sound effects, video, animation.

Initial external providers include best-in-class services (e.g. Tripo for 3D). Do NOT prematurely train native models.

### Long-Term Native 3D Pipeline

```
Concept → Image → 3D Preview → Approve → Refine → Retopology → UV → Materials → Texture → Rig → Animation → LOD → Validate → Engine
```

Own the orchestration and production pipeline first, then replace external capabilities with native technology where strategically justified.

### Style Intelligence

A machine-readable project Style Profile covering character style, environment style, shape language, color, lighting, materials, rendering, architecture, VFX, UI, and positive/negative constraints.

### Creative Production Graph

```
Input → Analyze → Generate → Select → Refine → Process → Validate → Approve → Integrate
```

### World Builder

Model and generate: regions, areas, levels, zones, buildings, landmarks, props, NPCs, encounters, navigation, gameplay-purpose metadata, and reusable world palettes.

---

## PHASE 7 — RUNTIME INTELLIGENCE

### Goal

Create intelligent characters and systems operating inside the game runtime.

### Runtime Character Model

Identity, personality, knowledge, memory, goals, relationships, emotion, perception, capabilities, actions, voice, animation.

### Runtime Cognition

```
Perception → Intent → Knowledge → Memory → Goal Evaluation → Action Selection → Action → World
```

### Knowledge States

- Known
- Inferred
- Rumor
- Unknown
- Forbidden

### Execution Architecture

LLMs propose actions. Deterministic game systems validate and execute them.

```
AI → Intent → Capability Validation → Game Rules → Deterministic Executor → World
```

Runtime decisions must be observable and explainable.

---

## PHASE 8 — AI STUDIO

### Goal

Turn the agent framework into a practical AI development organization.

### Core Roles

Creative Director, Game Designer, Technical Architect, Developer, Art Director, QA, Producer, Narrative, Audio, World Designer, Release.

Support dynamic specialists.

### Agent Properties

Capabilities, skills, permissions, tools, context requirements, evaluation suites.

### Prototype vs. Production

- **Prototype:** Speed and experimentation.
- **Production:** Architecture, tests, documentation, evidence, and performance validation.

---

## PHASE 9 — QA & PLAYTEST INTELLIGENCE

### Build

- Unit testing, integration testing, scene testing
- Gameplay testing
- Asset validation
- Performance testing
- AI playtesting
- Difficulty analysis, UX/confusion analysis
- Pacing analysis, progression analysis
- Exploit detection, soft-lock detection, regression detection

Every significant finding becomes structured evidence.

```
Playtest → Observation → Evidence → Recommendation → Decision
```

---

## PHASE 10 — PROJECT HEALTH

### Track

Design health, architecture health, code health, technical debt, asset health, QA health, AI-agent health, production health, documentation health, dependency risk.

Provide an explainable Project Health score with contributing dimensions and evidence.

---

## PHASE 11 — GENERATION ECONOMICS

### Track Every AI Generation Job

Provider, model, operation, usage, estimated cost, actual cost, duration, retries, quality, output.

### Build

- AI budgets
- Cost forecasting
- Provider comparison
- Quality / cost optimization
- Project-level generation accounting

Eventually select the lowest-cost provider that satisfies project quality requirements.

---

## PHASE 12 — PUBLISHING

### Platform Support

Desktop, Web, Steam, itch.io, Mobile, future console workflows.

### Generate From Project Data

Store descriptions, screenshots, trailers, capsule art, changelogs, release notes, marketing assets.

Publishing artifacts must remain traceable to the project.

---

## PHASE 13 — MULTI-ENGINE

After Godot is mature:

1. Unity
2. Unreal
3. Additional engines as justified

Project Intelligence, governance, agents, creative pipelines, and evidence remain engine-agnostic.

---

## PHASE 14 — LOCAL / PRIVATE / ENTERPRISE

Support:

- Cloud AI
- BYO API keys
- Local models
- Self-hosted deployments
- Local project storage
- Enterprise privacy controls

Project IP and generated content must remain under appropriate creator control.

---

## PHASE 15 — NATIVE AI TECHNOLOGY

Only pursue native models after the platform establishes which capabilities justify the investment.

Potential proprietary technology:

- Native 3D generation
- Style-consistent generation
- Game-ready asset optimization
- Animation generation
- Runtime AI
- AI playtesting
- Project Intelligence reasoning

Do not prematurely recreate capabilities that external providers already deliver well.

---

## PHASE 16 — AUTONOMOUS GAME STUDIO

Long-term destination.

A Creative Director can request: *"Build the next vertical slice."*

Game Dev can:

1. Interpret intent
2. Review requirements
3. Review decisions
4. Plan the milestone
5. Assemble the appropriate team
6. Generate bounded Work Orders
7. Implement changes
8. Generate / process assets
9. Integrate changes
10. Build / run
11. Test
12. Playtest
13. Analyze evidence
14. Present results
15. Request required approvals

Autonomy increases over time, but consequential decisions remain governed by the Creative Director.

---

## Competitive Research Rule

Competitive research should continue. However, new competitors / features must refine this architecture rather than causing uncontrolled roadmap expansion.

The strategic moat is:

> Project Intelligence + Governance + Agent Orchestration + Creative Production + Engine Control + Runtime Intelligence + Evidence

— not any individual generation model.
