import { describe, it, expect } from "vitest";
import {
  RISK_LEVEL_POLICY,
  type RiskLevel,
  type PermissionScope,
  type ApprovalRequest,
  type ApprovalDecision,
  type ApprovalRequestStatus,
} from "../../src/core/approvals/index.js";
import {
  AGENT_DEFINITIONS,
  type AgentRole,
  type AgentCapability,
} from "../../src/core/agents/index.js";

describe("Risk level policy", () => {
  it("defines a policy for all three risk tiers", () => {
    const levels: RiskLevel[] = ["green", "yellow", "red"];
    levels.forEach((level) => {
      expect(RISK_LEVEL_POLICY[level]).toBeTruthy();
      expect(typeof RISK_LEVEL_POLICY[level]).toBe("string");
    });
  });

  it("green policy allows automatic execution", () => {
    expect(RISK_LEVEL_POLICY.green).toContain("Automatic");
  });

  it("red policy requires human approval", () => {
    expect(RISK_LEVEL_POLICY.red.toLowerCase()).toContain("human");
  });
});

describe("Agent definitions", () => {
  const roles: AgentRole[] = ["director", "architect", "developer", "qa", "documentation"];

  it("defines all five agent roles", () => {
    roles.forEach((role) => {
      expect(AGENT_DEFINITIONS[role]).toBeDefined();
      expect(AGENT_DEFINITIONS[role].role).toBe(role);
    });
  });

  it("every agent definition has a displayName and description", () => {
    roles.forEach((role) => {
      const def = AGENT_DEFINITIONS[role];
      expect(def.displayName).toBeTruthy();
      expect(def.description).toBeTruthy();
    });
  });

  it("every agent has at least one capability", () => {
    roles.forEach((role) => {
      expect(AGENT_DEFINITIONS[role].capabilities.length).toBeGreaterThan(0);
    });
  });

  it("all agents include read_project capability", () => {
    roles.forEach((role) => {
      expect(AGENT_DEFINITIONS[role].capabilities).toContain("read_project");
    });
  });

  it("developer has write_code capability", () => {
    expect(AGENT_DEFINITIONS.developer.capabilities).toContain("write_code");
  });

  it("developer does NOT have write_decisions capability", () => {
    expect(AGENT_DEFINITIONS.developer.capabilities).not.toContain("write_decisions");
  });

  it("qa has write_evidence capability", () => {
    expect(AGENT_DEFINITIONS.qa.capabilities).toContain("write_evidence");
  });

  it("documentation does NOT have write_code capability", () => {
    expect(AGENT_DEFINITIONS.documentation.capabilities).not.toContain("write_code");
  });

  it("developer max self-authorized risk is green", () => {
    expect(AGENT_DEFINITIONS.developer.maxSelfAuthorizedRisk).toBe("green");
  });

  it("director max self-authorized risk is yellow", () => {
    expect(AGENT_DEFINITIONS.director.maxSelfAuthorizedRisk).toBe("yellow");
  });

  it("no agent has red as max self-authorized risk", () => {
    // RED always requires a human; no agent can self-authorize red-level actions
    roles.forEach((role) => {
      expect(AGENT_DEFINITIONS[role].maxSelfAuthorizedRisk).not.toBe("red");
    });
  });

  it("every agent has at least one allowed scope", () => {
    roles.forEach((role) => {
      expect(AGENT_DEFINITIONS[role].allowedScopes.length).toBeGreaterThan(0);
    });
  });
});

describe("ApprovalRequest type shape", () => {
  it("accepts a well-formed approval request", () => {
    const req: ApprovalRequest = {
      id: "appr_001",
      projectId: "proj_game1",
      subjectId: "wo_abc",
      subjectType: "work_order",
      title: "Approve: commit player movement rewrite",
      description: "The developer agent proposes rewriting the player_controller system.",
      riskLevel: "red",
      requestedBy: "agent_developer",
      status: "pending",
      createdAt: "2026-08-14T00:00:00.000Z",
      updatedAt: "2026-08-14T00:00:00.000Z",
    };

    expect(req.riskLevel).toBe("red");
    expect(req.status).toBe("pending");
  });

  it("covers all valid ApprovalRequestStatus values", () => {
    const statuses: ApprovalRequestStatus[] = [
      "pending",
      "approved",
      "rejected",
      "expired",
      "withdrawn",
    ];
    expect(statuses).toHaveLength(5);
  });
});

describe("ApprovalDecision type shape", () => {
  it("accepts an approved decision", () => {
    const decision: ApprovalDecision = {
      id: "dec_001",
      requestId: "appr_001",
      decision: "approved",
      decidedBy: "human_director",
      notes: "Reviewed the proposed changes. Approved with condition: add tests first.",
      conditions: ["All combat tests must pass before merging"],
      decidedAt: "2026-08-14T01:00:00.000Z",
    };

    expect(decision.decision).toBe("approved");
    expect(decision.conditions).toHaveLength(1);
  });

  it("accepts a rejected decision with mandatory notes", () => {
    const rejection: ApprovalDecision = {
      id: "dec_002",
      requestId: "appr_002",
      decision: "rejected",
      decidedBy: "human_director",
      notes: "The scope is too large. Break into smaller work orders.",
      decidedAt: "2026-08-14T02:00:00.000Z",
    };

    expect(rejection.decision).toBe("rejected");
    expect(rejection.notes).toBeTruthy();
  });
});
