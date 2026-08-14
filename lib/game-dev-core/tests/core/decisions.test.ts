import { describe, it, expect } from "vitest";
import {
  formatDecisionId,
  type Decision,
  type DecisionStatus,
  type DecisionCategory,
  type DecisionRiskLevel,
} from "../../src/core/decisions/index.js";

describe("formatDecisionId", () => {
  it("formats a decision ID with 4-digit zero-padded sequence", () => {
    expect(formatDecisionId(42)).toBe("DEC-0042");
    expect(formatDecisionId(1)).toBe("DEC-0001");
    expect(formatDecisionId(999)).toBe("DEC-0999");
    expect(formatDecisionId(1000)).toBe("DEC-1000");
  });
});

describe("Decision type shape", () => {
  it("accepts a well-formed decision object", () => {
    const dec: Decision = {
      id: "DEC-0001",
      projectId: "proj_abc123",
      title: "Use Godot 4 as the primary engine",
      context: "We need to choose a game engine for the project.",
      rationale: "Godot 4 is open-source, supports GDScript and C#, and has a mature 2D pipeline.",
      alternatives: ["Unity — requires subscription for revenue targets", "Pygame — too low-level"],
      consequences: "Team must learn Godot-specific patterns. No royalty fees.",
      category: "technology",
      status: "accepted",
      riskLevel: "high",
      source: "team vote — 2026-08-01",
      affectedSystems: ["all"],
      relatedRequirements: ["REQ-TECH-001"],
      supersedes: [],
      createdAt: "2026-08-01T00:00:00.000Z",
      updatedAt: "2026-08-01T00:00:00.000Z",
    };

    expect(dec.id).toBe("DEC-0001");
    expect(dec.status).toBe("accepted");
    expect(dec.category).toBe("technology");
    expect(dec.supersedes).toHaveLength(0);
  });

  it("supports the supersedes chain", () => {
    const dec: Decision = {
      id: "DEC-0042",
      projectId: "proj_abc123",
      title: "Switch to tile-based damage model",
      context: "Original free-form damage was too complex to balance.",
      rationale: "Tile-based model is easier to tune and test.",
      category: "design",
      status: "accepted",
      riskLevel: "medium",
      source: "design review",
      affectedSystems: ["combat"],
      relatedRequirements: ["REQ-COMB-017"],
      supersedes: ["DEC-0010"],
      createdAt: "2026-08-14T00:00:00.000Z",
      updatedAt: "2026-08-14T00:00:00.000Z",
    };

    expect(dec.supersedes).toContain("DEC-0010");
    expect(dec.supersededBy).toBeUndefined();
  });

  it("allows approval to be absent on proposed decisions", () => {
    const proposed: Decision = {
      id: "DEC-0100",
      projectId: "proj_abc123",
      title: "Proposed: add water physics",
      context: "Player needs to traverse water areas.",
      rationale: "Simulated water with buoyancy and flow.",
      category: "architecture",
      status: "proposed",
      riskLevel: "low",
      source: "designer",
      affectedSystems: ["physics", "player_controller"],
      relatedRequirements: [],
      supersedes: [],
      createdAt: "2026-08-14T00:00:00.000Z",
      updatedAt: "2026-08-14T00:00:00.000Z",
    };

    expect(proposed.approval).toBeUndefined();
    expect(proposed.status).toBe("proposed");
  });

  it("enforces valid status values at compile time", () => {
    const statuses: DecisionStatus[] = [
      "proposed",
      "accepted",
      "rejected",
      "deprecated",
      "superseded",
    ];
    expect(statuses).toHaveLength(5);
  });

  it("enforces valid category values at compile time", () => {
    const categories: DecisionCategory[] = [
      "architecture",
      "design",
      "technology",
      "gameplay",
      "narrative",
      "art",
      "audio",
      "process",
    ];
    expect(categories).toHaveLength(8);
  });

  it("enforces valid risk level values at compile time", () => {
    const levels: DecisionRiskLevel[] = ["low", "medium", "high", "critical"];
    expect(levels).toHaveLength(4);
  });
});
