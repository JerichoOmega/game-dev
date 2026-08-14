/**
 * Agent contracts — the shared interface for all AI agents in Game Dev.
 *
 * Agents are NOT independent chatbots.  They are specialized roles that
 * operate against shared Project Intelligence under the governance model.
 *
 * An agent:
 *   - receives a WorkOrder with bounded scope
 *   - reads only what its permissions allow
 *   - writes only what its permissions allow
 *   - produces a structured AgentOutput
 *   - never bypasses human approval for RED-level actions
 */

import type { PermissionScope, RiskLevel } from "../approvals/index.js";

// ---------------------------------------------------------------------------
// Agent roles
// ---------------------------------------------------------------------------

export type AgentRole =
  | "director"       // Interprets human intent; coordinates other agents
  | "architect"      // Systems design, decisions, dependency analysis
  | "developer"      // Code generation and modification
  | "qa"             // Test creation and evidence collection
  | "documentation"; // Document generation and Game Bible synchronisation

export type AgentStatus = "idle" | "running" | "paused" | "error" | "disabled";

// ---------------------------------------------------------------------------
// Capability & Permission model
// ---------------------------------------------------------------------------

export type AgentCapability =
  | "read_project"
  | "write_requirements"
  | "write_decisions"
  | "write_code"
  | "write_assets"
  | "write_tests"
  | "write_evidence"
  | "write_documentation"
  | "run_build"
  | "run_tests"
  | "request_approval"
  | "dispatch_work_orders";

export interface AgentDefinition {
  readonly role: AgentRole;
  readonly displayName: string;
  readonly description: string;
  /** Capabilities this agent type may exercise */
  readonly capabilities: AgentCapability[];
  /** Maximum risk level this agent may self-authorize */
  readonly maxSelfAuthorizedRisk: RiskLevel;
  /** Scopes this agent type may be granted */
  readonly allowedScopes: PermissionScope[];
}

/** Canonical agent definitions for all built-in roles */
export const AGENT_DEFINITIONS: Record<AgentRole, AgentDefinition> = {
  director: {
    role: "director",
    displayName: "Director",
    description:
      "Interprets human intent, maps it to project intelligence, creates work orders, and coordinates specialist agents.",
    capabilities: [
      "read_project",
      "write_requirements",
      "write_decisions",
      "request_approval",
      "dispatch_work_orders",
    ],
    maxSelfAuthorizedRisk: "yellow",
    allowedScopes: [
      "project:read",
      "requirement:read",
      "requirement:write",
      "decision:read",
      "decision:write",
      "task:read",
      "task:write",
      "work_order:read",
      "work_order:write",
      "governance:approve",
    ],
  },
  architect: {
    role: "architect",
    displayName: "Architect",
    description:
      "Designs systems, analyses dependencies, proposes and records architectural decisions.",
    capabilities: [
      "read_project",
      "write_decisions",
      "write_requirements",
      "request_approval",
    ],
    maxSelfAuthorizedRisk: "yellow",
    allowedScopes: [
      "project:read",
      "requirement:read",
      "requirement:write",
      "decision:read",
      "decision:write",
      "task:read",
      "code:read",
    ],
  },
  developer: {
    role: "developer",
    displayName: "Developer",
    description:
      "Implements code and assets based on approved work orders and requirements.",
    capabilities: [
      "read_project",
      "write_code",
      "write_assets",
      "run_build",
      "request_approval",
    ],
    maxSelfAuthorizedRisk: "green",
    allowedScopes: [
      "project:read",
      "requirement:read",
      "decision:read",
      "task:read",
      "task:write",
      "code:read",
      "code:write",
      "asset:read",
      "asset:write",
    ],
  },
  qa: {
    role: "qa",
    displayName: "QA Engineer",
    description:
      "Creates test plans, runs tests, records evidence, and reports quality status.",
    capabilities: [
      "read_project",
      "write_tests",
      "write_evidence",
      "run_tests",
      "request_approval",
    ],
    maxSelfAuthorizedRisk: "green",
    allowedScopes: [
      "project:read",
      "requirement:read",
      "decision:read",
      "task:read",
      "code:read",
      "test:read",
      "test:write",
      "evidence:write",
    ],
  },
  documentation: {
    role: "documentation",
    displayName: "Documentation Agent",
    description:
      "Generates and synchronises the Game Bible and all project documents from Project Intelligence.",
    capabilities: [
      "read_project",
      "write_documentation",
      "request_approval",
    ],
    maxSelfAuthorizedRisk: "green",
    allowedScopes: [
      "project:read",
      "requirement:read",
      "decision:read",
      "task:read",
      "history:read",
    ],
  },
};

// ---------------------------------------------------------------------------
// Agent instance (a configured, running instance of a role)
// ---------------------------------------------------------------------------

export interface Agent {
  readonly id: string;
  readonly projectId: string;
  role: AgentRole;
  status: AgentStatus;
  /** Which AI model/provider backs this agent — kept separate from domain logic */
  modelProvider?: string;
  modelId?: string;
  grantedScopes: PermissionScope[];
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Agent run lifecycle
// ---------------------------------------------------------------------------

export type AgentRunStatus =
  | "queued"
  | "running"
  | "awaiting_approval"
  | "completed"
  | "failed"
  | "cancelled";

export interface AgentRun {
  readonly id: string;
  readonly projectId: string;
  readonly agentId: string;
  readonly workOrderId: string;
  status: AgentRunStatus;
  /** ISO-8601 */
  startedAt?: string;
  completedAt?: string;
  /** Structured output produced by this run */
  output?: AgentOutput;
  /** Error detail if status === "failed" */
  error?: string;
  /** Number of tokens used (for cost tracking) */
  tokenUsage?: number;
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Agent output
// ---------------------------------------------------------------------------

export type AgentOutputType =
  | "requirement_proposal"
  | "decision_proposal"
  | "code_change"
  | "asset_change"
  | "test_result"
  | "documentation_update"
  | "analysis_report"
  | "approval_request";

export interface AgentOutputItem {
  type: AgentOutputType;
  /** Entity ID that was created or modified */
  entityId?: string;
  summary: string;
  /** File path if this is a code or asset change */
  filePath?: string;
  /** Diff or content if available */
  content?: string;
}

export interface AgentOutput {
  readonly runId: string;
  items: AgentOutputItem[];
  /** Overall human-readable summary */
  summary: string;
  /** Whether any items require a review or approval step */
  requiresApproval: boolean;
  producedAt: string;
}

// ---------------------------------------------------------------------------
// Review
// ---------------------------------------------------------------------------

export type ReviewDecision = "approved" | "rejected" | "changes_requested";

export interface Review {
  readonly id: string;
  readonly runId: string;
  decision: ReviewDecision;
  reviewedBy: string;
  notes: string;
  /** If "changes_requested", describes what must change */
  requestedChanges?: string[];
  reviewedAt: string;
}

// ---------------------------------------------------------------------------
// Repository
// ---------------------------------------------------------------------------

export interface AgentRepository {
  createAgent(agent: Omit<Agent, "id" | "createdAt" | "updatedAt">): Promise<Agent>;
  findAgent(id: string): Promise<Agent | null>;
  agentsForProject(projectId: string): Promise<Agent[]>;
  updateAgent(id: string, patch: Partial<Omit<Agent, "id" | "projectId" | "createdAt">>): Promise<Agent>;

  createRun(run: Omit<AgentRun, "id" | "createdAt" | "updatedAt">): Promise<AgentRun>;
  findRun(id: string): Promise<AgentRun | null>;
  runsForWorkOrder(workOrderId: string): Promise<AgentRun[]>;
  updateRun(id: string, patch: Partial<Omit<AgentRun, "id" | "projectId" | "createdAt">>): Promise<AgentRun>;

  addReview(review: Omit<Review, "id" | "reviewedAt">): Promise<Review>;
  reviewsForRun(runId: string): Promise<Review[]>;
}
