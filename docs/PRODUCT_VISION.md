# Game Dev — Product Vision

## Mission

Game Dev is an AI-native game development studio where the **human remains the Creative Director** and AI operates as a coordinated development team.

The goal is not to replace the game developer.  The goal is to eliminate the parts of game development that cause projects to stall, lose coherence, and fail to ship.

---

## Core Product Thesis

Game Dev is NOT:
- A prompt-to-game generator
- An AI coding assistant with a game editor bolted on
- A game engine

Game Dev IS:
- A structured environment where a human can direct a team of AI agents to build a real, shippable game
- A system that maintains **Project Intelligence** — a living, traceable model of what a game is, why it is designed the way it is, and what still needs to be done
- A governance layer that ensures AI cannot act without appropriate human oversight

---

## The Central Differentiator: Project Intelligence

Most AI game tools fail because they have no memory of context beyond the current prompt.

Game Dev solves this through **Project Intelligence** — a structured, queryable model of:

- What the game is
- Why design decisions were made
- What requirements have been set
- What has been built so far
- What the relationships are between all of the above
- What could break if something changes

Project Intelligence is the source of truth.  The Game Bible, Requirements, Decisions, and all AI agent outputs are projections of or contributions to this central model.

---

## Target User

Independent game developers and small studios (1–10 people) who:

- Have a clear creative vision but struggle with the execution complexity of a full game
- Want AI assistance without losing authorship and creative control
- Have experienced unfinished projects caused by scope creep, technical debt, and loss of context
- Value shipping a complete game over generating impressive demos

---

## Success Metric

A game project managed by Game Dev should progress from vision to shipped product.

The system fails if it only produces prototypes and generators.

---

## Non-Goals (Phase 0)

- Asset generation (Phase 8)
- Autonomous development runs (Phase 9–11)
- Multi-engine support beyond Godot (Phase 10)
- Public collaboration features
- Monetization

---

## Related Documents

- `ROADMAP.md` — Development phases
- `ARCHITECTURE.md` — Technical architecture decisions
- `PROJECT_INTELLIGENCE.md` — The intelligence model in detail
- `AGENT_SYSTEM.md` — AI agent design
