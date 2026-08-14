import { describe, it, expect } from "vitest";
import {
  formatRequirementId,
  type Requirement,
  type RequirementStatus,
  type RequirementPriority,
  type RequirementType,
} from "../../src/core/requirements/index.js";

describe("formatRequirementId", () => {
  it("formats a requirement ID with the correct prefix and padding", () => {
    expect(formatRequirementId("COMB", 17)).toBe("REQ-COMB-017");
    expect(formatRequirementId("UI", 3)).toBe("REQ-UI-003");
    expect(formatRequirementId("PERF", 100)).toBe("REQ-PERF-100");
  });

  it("uppercases the category", () => {
    expect(formatRequirementId("comb", 1)).toBe("REQ-COMB-001");
    expect(formatRequirementId("ui", 5)).toBe("REQ-UI-005");
  });

  it("handles sequence numbers larger than 999 without truncation", () => {
    expect(formatRequirementId("CORE", 1000)).toBe("REQ-CORE-1000");
  });
});

describe("Requirement type shape", () => {
  it("accepts a well-formed requirement object", () => {
    const req: Requirement = {
      id: "REQ-COMB-017",
      projectId: "proj_abc123",
      title: "Player must be able to dodge attacks",
      description: "The player character must be able to perform a dodge roll that provides i-frames.",
      type: "functional",
      status: "active",
      priority: "high",
      source: "game design document v1",
      affectedSystems: ["combat", "player_controller"],
      relatedDecisions: ["DEC-0003"],
      implementationRefs: [],
      tests: [],
      evidence: [],
      createdAt: "2026-08-14T00:00:00.000Z",
      updatedAt: "2026-08-14T00:00:00.000Z",
    };

    expect(req.id).toBe("REQ-COMB-017");
    expect(req.affectedSystems).toContain("combat");
  });

  it("allows optional supersededBy field", () => {
    const req: Requirement = {
      id: "REQ-COMB-001",
      projectId: "proj_abc123",
      title: "Old dodge requirement",
      description: "Superseded.",
      type: "functional",
      status: "deprecated",
      priority: "low",
      source: "legacy",
      affectedSystems: [],
      relatedDecisions: [],
      implementationRefs: [],
      tests: [],
      evidence: [],
      supersededBy: "REQ-COMB-017",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-08-14T00:00:00.000Z",
    };

    expect(req.supersededBy).toBe("REQ-COMB-017");
    expect(req.status).toBe("deprecated");
  });

  it("enforces valid status values at compile time", () => {
    const validStatuses: RequirementStatus[] = [
      "draft",
      "active",
      "implemented",
      "verified",
      "deprecated",
      "rejected",
    ];
    expect(validStatuses).toHaveLength(6);
  });

  it("enforces valid priority values at compile time", () => {
    const priorities: RequirementPriority[] = ["critical", "high", "medium", "low"];
    expect(priorities).toHaveLength(4);
  });

  it("enforces valid type values at compile time", () => {
    const types: RequirementType[] = [
      "functional",
      "non_functional",
      "design",
      "technical",
      "narrative",
      "accessibility",
    ];
    expect(types).toHaveLength(6);
  });
});
