# Game Bible

## What Is the Game Bible?

The Game Bible is the **human-readable projection** of Project Intelligence. It answers the question: "What is this game?"

It is the document a new team member reads to understand the project, the document an agent reads before starting work, and the document a studio uses to align everyone on what is being built.

---

## Architectural Constraint

**The Game Bible must not become a second source of truth.**

Every section of the Game Bible is generated from the underlying structured data in Project Intelligence:

```
Requirements → Requirements section
Decisions → Architecture / Technology sections
Systems → Systems section
Features → Game Design section
History → Development Status section
```

Agents and humans must NOT edit the Game Bible directly and expect those edits to persist. The correct flow is:

1. Edit the underlying entity (requirement, decision, system, feature)
2. The Documentation Agent regenerates the affected Game Bible sections

If a section is edited directly, it will be overwritten the next time the Documentation Agent runs.

---

## Sections

| Section | Source |
|---------|--------|
| Vision | Project description + high-level requirements |
| Game Design | Features, gameplay requirements |
| Systems | System definitions, system requirements |
| Architecture | Technical decisions, architecture decisions |
| Narrative | Narrative requirements, decisions |
| Characters | Character-related requirements and features |
| Art Direction | Art-related requirements and decisions |
| Audio Direction | Audio-related requirements and decisions |
| Technical Constraints | Non-functional requirements, performance decisions |
| Development Status | Task and work order progress, evidence |
| Requirements | Full requirement list (active) |
| Decisions | Full decision list (accepted) |
| Roadmap | Task backlog, open work orders |

---

## Staleness

Whenever a Project Intelligence entity changes, the affected Game Bible sections are marked **stale**.

The Documentation Agent is notified (via a work order or background job in future phases) to regenerate the stale sections.

The UI will indicate when the Game Bible is out of sync with the underlying data.

---

## Format

Each section is rendered as Markdown. The Game Bible can be:

- Viewed in the application
- Exported as a single Markdown document
- Committed to the game repository as `GAME_BIBLE.md`
- Rendered as a structured document (future)

---

## Phase 0 Status

The Game Bible interface is defined but not yet generated.

Phase 1 will implement the first Documentation Agent that generates Game Bible sections from Project Intelligence.
