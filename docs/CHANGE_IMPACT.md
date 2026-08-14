# Change Impact Analysis

## Purpose

When a developer (human or AI) proposes a change, Change Impact Analysis answers:

- Which systems will be affected?
- Which features will be affected?
- Which requirements will be affected?
- Which decisions will be affected?
- Which assets will be affected?
- Which tests will be affected?
- Which documents will become stale?
- What are the compatibility risks?
- What are the architecture risks?

The goal is to prevent unintended breakage — especially when an AI agent makes a change that it does not realize affects other parts of the system.

---

## Phase 0 Implementation (Current)

At Phase 0, Change Impact Analysis is **graph-derived only**:

1. The subject entity is identified (e.g. "System: Combat")
2. The Project Graph is traversed to find all entities that have an explicit relationship to the subject (direct and multi-hop)
3. The result is returned as a `ChangeImpactResult` with a risk level

This is deterministic and does not use AI inference. It can only find impact along explicitly recorded graph edges.

**Limitation:** If a relationship was not recorded in the graph, it will not be surfaced.

---

## Phase 6 Implementation (Future)

Phase 6 adds AI-assisted impact inference:

1. Graph-derived impact (Phase 0) is computed first
2. An Architect agent analyses the proposed change and the graph result
3. The agent uses code analysis, semantic similarity, and pattern matching to suggest additional potential impacts not recorded in the graph
4. These suggestions are presented as probabilistic risks (not certainties)

---

## The `ChangeImpactResult` Type

```typescript
interface ChangeImpactResult {
  subject: EntityRef;
  proposedChange: string;
  affectedEntities: Array<{
    entity: EntityRef;
    relationship: RelationshipType;
    riskDescription: string;
  }>;
  overallRiskLevel: "low" | "medium" | "high" | "unknown";
  recommendsManualReview: boolean;
  analyzedAt: string;
}
```

---

## Query Pattern

```
User / Agent: "I want to change the Combat system's damage formula"
  ↓
ProjectIntelligence.analyzeChangeImpact({
  subject: { kind: "system", id: "sys_combat" },
  proposedChange: "Revise damage formula to include armour penetration"
})
  ↓
Graph traversal finds:
  - 3 Requirements that specify Combat behaviour
  - 2 Decisions about damage calculation
  - 4 Features that implement damage-related mechanics
  - 7 Tests that verify Combat requirements
  - 2 Documents (Game Bible sections) that describe Combat
  ↓
ChangeImpactResult returned to user
  ↓
User / Agent decides: safe to proceed? need manual review?
```

---

## Integration with Governance

Change Impact Analysis feeds the risk classification used by the governance layer.

A proposed change with high impact (many affected entities, high-risk requirements) will be classified as YELLOW or RED, triggering a review or approval step before any agent acts on it.
