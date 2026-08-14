import { describe, it, expect } from "vitest";
import {
  type EntityRef,
  type EntityKind,
  type RelationshipType,
  type Relationship,
} from "../../src/core/graph/index.js";

describe("EntityRef", () => {
  it("accepts all valid entity kinds", () => {
    const kinds: EntityKind[] = [
      "project",
      "requirement",
      "decision",
      "system",
      "feature",
      "task",
      "work_order",
      "agent",
      "asset",
      "scene",
      "test",
      "evidence",
      "change",
      "commit",
      "document",
    ];

    const refs: EntityRef[] = kinds.map((kind) => ({ kind, id: `${kind}_test123` }));
    expect(refs).toHaveLength(15);
    refs.forEach((ref) => {
      expect(ref.id).toContain("_test123");
    });
  });

  it("allows an optional label", () => {
    const ref: EntityRef = { kind: "requirement", id: "REQ-COMB-017", label: "Dodge mechanic" };
    expect(ref.label).toBe("Dodge mechanic");
  });
});

describe("Relationship", () => {
  it("accepts a well-formed directed relationship", () => {
    const rel: Relationship = {
      id: "rel_abc123",
      projectId: "proj_game1",
      from: { kind: "feature", id: "feat_dodge" },
      type: "implements",
      to: { kind: "requirement", id: "REQ-COMB-017" },
      notes: "Dodge roll directly implements the dodge requirement.",
      createdBy: "agent_architect",
      createdAt: "2026-08-14T00:00:00.000Z",
    };

    expect(rel.from.kind).toBe("feature");
    expect(rel.to.kind).toBe("requirement");
    expect(rel.type).toBe("implements");
  });

  it("covers all defined relationship types", () => {
    const types: RelationshipType[] = [
      "implements",
      "depends_on",
      "affects",
      "contradicts",
      "references",
      "tested_by",
      "documented_by",
      "generated_by",
      "approved_by",
      "changed_by",
      "supersedes",
      "validates",
      "blocked_by",
      "part_of",
    ];

    // Every type must be representable as a Relationship.type
    types.forEach((type) => {
      const rel: Relationship = {
        id: `rel_${type}`,
        projectId: "proj_test",
        from: { kind: "feature", id: "feat_1" },
        type,
        to: { kind: "system", id: "sys_1" },
        createdBy: "test",
        createdAt: "2026-08-14T00:00:00.000Z",
      };
      expect(rel.type).toBe(type);
    });

    expect(types).toHaveLength(14);
  });

  it("allows an optional notes field", () => {
    const rel: Relationship = {
      id: "rel_1",
      projectId: "proj_1",
      from: { kind: "test", id: "test_1" },
      type: "tested_by",
      to: { kind: "requirement", id: "REQ-CORE-001" },
      createdBy: "qa_agent",
      createdAt: "2026-08-14T00:00:00.000Z",
    };
    expect(rel.notes).toBeUndefined();
  });
});
