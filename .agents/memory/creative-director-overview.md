---
name: Creative Director overview
description: Durable D2 decisions and development-database schema prerequisite for the Creative Director project overview.
---

The Creative Director D2 screen should consume one read-only Project Intelligence overview projection rather than reconstructing project state in the frontend. Until the domain has explicit roadmap or milestone entities, those fields are derived from persisted tasks: the roadmap is the prioritized task sequence and the current milestone is the highest-priority active task.

**Why:** The existing domain has authoritative project, requirement, decision, task, health, and history repositories but no separate roadmap or milestone store. Deriving these fields keeps D2 useful without creating a second source of truth.

**How to apply:** Keep the API projection authoritative and label task-derived roadmap/milestone behavior as an assumption or limitation when documenting D2. The health projection depends on the existing approvals schema, so a development database must have the repository tables applied before live overview reads can succeed.