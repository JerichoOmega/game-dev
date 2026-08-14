import { describe, it, expect } from "vitest";
import {
  type ProjectHealthSummary,
  type AgentContext,
  type ChangeImpactResult,
  type ChangeImpactQuery,
} from "../../src/core/intelligence/index.js";
import {
  generateId,
  now,
  paginate,
} from "../../src/infrastructure/persistence/index.js";
import type { Project, ProjectStatus } from "../../src/core/project/index.js";

describe("generateId", () => {
  it("produces IDs with the correct prefix", () => {
    const id = generateId("proj");
    expect(id).toMatch(/^proj_[0-9a-f]{32}$/);
  });

  it("produces unique IDs on each call", () => {
    const ids = new Set(Array.from({ length: 100 }, () => generateId("test")));
    expect(ids.size).toBe(100);
  });

  it("supports different prefixes", () => {
    expect(generateId("req")).toMatch(/^req_/);
    expect(generateId("dec")).toMatch(/^dec_/);
    expect(generateId("agent")).toMatch(/^agent_/);
  });
});

describe("now", () => {
  it("returns a valid ISO-8601 string", () => {
    const ts = now();
    expect(() => new Date(ts)).not.toThrow();
    expect(new Date(ts).toISOString()).toBe(ts);
  });
});

describe("paginate", () => {
  const items = Array.from({ length: 25 }, (_, i) => i + 1);

  it("returns the correct slice for page 1", () => {
    const result = paginate(items, { page: 1, pageSize: 10 });
    expect(result.items).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(result.page).toBe(1);
    expect(result.totalItems).toBe(25);
    expect(result.totalPages).toBe(3);
  });

  it("returns the correct slice for page 3", () => {
    const result = paginate(items, { page: 3, pageSize: 10 });
    expect(result.items).toEqual([21, 22, 23, 24, 25]);
    expect(result.items).toHaveLength(5);
  });

  it("returns empty items for a page beyond totalPages", () => {
    const result = paginate(items, { page: 4, pageSize: 10 });
    expect(result.items).toHaveLength(0);
  });

  it("handles pageSize larger than the total items", () => {
    const result = paginate(items, { page: 1, pageSize: 100 });
    expect(result.items).toHaveLength(25);
    expect(result.totalPages).toBe(1);
  });
});

describe("Project type shape", () => {
  it("accepts a well-formed project", () => {
    const project: Project = {
      id: generateId("proj"),
      name: "Hollow Depths",
      description: "A dark fantasy metroidvania set in a sunken cathedral.",
      status: "active",
      engine: "godot",
      visibility: "private",
      repositoryUrl: "https://github.com/JerichoOmega/game-dev",
      defaultBranch: "main",
      createdAt: now(),
      updatedAt: now(),
    };

    expect(project.name).toBe("Hollow Depths");
    expect(project.engine).toBe("godot");
    expect(project.status).toBe("active");
  });

  it("enforces valid status values at compile time", () => {
    const statuses: ProjectStatus[] = [
      "active",
      "on_hold",
      "completed",
      "archived",
      "cancelled",
    ];
    expect(statuses).toHaveLength(5);
  });
});

describe("ProjectHealthSummary type shape", () => {
  it("accepts a valid health summary", () => {
    const summary: ProjectHealthSummary = {
      projectId: "proj_abc",
      activeRequirements: 42,
      implementedRequirements: 18,
      verifiedRequirements: 10,
      openDecisions: 3,
      openTasks: 7,
      blockedTasks: 1,
      pendingApprovals: 2,
      activeAgentRuns: 0,
      recentEvidenceCount: 5,
      lastActivityAt: now(),
    };

    expect(summary.activeRequirements).toBe(42);
    expect(summary.pendingApprovals).toBe(2);
  });
});

describe("ChangeImpactResult type shape", () => {
  it("accepts a valid impact result with no affected entities", () => {
    const result: ChangeImpactResult = {
      subject: { kind: "system", id: "sys_combat" },
      proposedChange: "Add armour penetration stat to all damage calculations",
      affectedEntities: [],
      overallRiskLevel: "unknown",
      recommendsManualReview: true,
      analyzedAt: now(),
    };

    expect(result.overallRiskLevel).toBe("unknown");
    expect(result.recommendsManualReview).toBe(true);
  });

  it("accepts a valid impact result with affected entities", () => {
    const result: ChangeImpactResult = {
      subject: { kind: "system", id: "sys_combat" },
      proposedChange: "Revise damage formula",
      affectedEntities: [
        {
          entity: { kind: "requirement", id: "REQ-COMB-017" },
          relationship: "implements",
          riskDescription: "Requirement specifies exact damage ranges that will change.",
        },
        {
          entity: { kind: "test", id: "test_combat_001" },
          relationship: "tested_by",
          riskDescription: "Test assertions will need updating.",
        },
      ],
      overallRiskLevel: "high",
      recommendsManualReview: true,
      analyzedAt: now(),
    };

    expect(result.affectedEntities).toHaveLength(2);
    expect(result.overallRiskLevel).toBe("high");
  });
});
