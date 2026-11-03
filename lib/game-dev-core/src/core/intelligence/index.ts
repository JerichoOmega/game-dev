/**
 * Project Intelligence — the unified view of a project's current state.
 *
 * This is the canonical read model that agents, the Game Bible generator,
 * and the UI query.  It does NOT own the data; it aggregates from the
 * underlying repositories to answer high-level questions about the project.
 *
 * ARCHITECTURAL NOTE: ProjectIntelligence must remain engine-agnostic and
 * LLM-agnostic.  It is the source of truth that AI models read FROM — it is
 * not defined by any AI model's output.
 */

import type { Project, ProjectSettings } from "../project/index.js";
import type { Requirement } from "../requirements/index.js";
import type { Decision } from "../decisions/index.js";
import type { Task, WorkOrder } from "../tasks/index.js";
import type { Evidence } from "../evidence/index.js";
import type { EntityRef, RelationshipType } from "../graph/index.js";
import type { TimelineEntry } from "../history/index.js";
import type { AgentRun } from "../agents/index.js";
import type { ApprovalRequest } from "../approvals/index.js";
import type {
  HandoffContextSummary,
  ConversationRestorationContext,
} from "../conversations/index.js";

// ---------------------------------------------------------------------------
// Aggregated snapshots
// ---------------------------------------------------------------------------

export interface ProjectHealthSummary {
  readonly projectId: string;
  activeRequirements: number;
  implementedRequirements: number;
  verifiedRequirements: number;
  openDecisions: number;
  openTasks: number;
  blockedTasks: number;
  pendingApprovals: number;
  activeAgentRuns: number;
  recentEvidenceCount: number;
  /** ISO-8601 of the most recent activity */
  lastActivityAt?: string;
}

export interface ProjectOverview {
  project: Project;
  identity: {
    genre?: string;
    playerPromise?: string;
    coreLoop?: string;
  };
  development: {
    phase: string;
    currentMilestone?: string;
    roadmap: Task[];
  };
  activeTasks: Task[];
  blockers: Task[];
  health: ProjectHealthSummary;
  recentChanges: TimelineEntry[];
  importantDecisions: Decision[];
}

export interface ProjectWorkQueueWarning {
  id: string;
  severity: "yellow" | "red";
  title: string;
  description: string;
  entityKind: string;
  entityId: string;
}

export interface ProjectWorkQueueAgentRun extends AgentRun {
  agentRole?: string;
  taskTitle?: string;
}

export interface ProjectWorkQueueOrder {
  id: string;
  title: string;
  intent: string;
  status: string;
  targetAgentRole: string;
  riskLevel: string;
  approvalId?: string;
  agentRunId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectWorkQueue {
  projectId: string;
  pendingApprovals: ApprovalRequest[];
  unresolvedDecisions: Decision[];
  blockedTasks: Task[];
  warnings: ProjectWorkQueueWarning[];
  agentRuns: ProjectWorkQueueAgentRun[];
  queuedWorkOrders: ProjectWorkQueueOrder[];
  awaitingApprovalWorkOrders: ProjectWorkQueueOrder[];
}

export interface SystemSummary {
  slug: string;
  displayName: string;
  requirementCount: number;
  decisionCount: number;
  openTaskCount: number;
  /** Whether this system has any unverified requirements */
  hasUnverifiedRequirements: boolean;
}

// ---------------------------------------------------------------------------
// Change impact analysis (Phase 0 interface — inference is Phase 6)
// ---------------------------------------------------------------------------

export interface ChangeImpactQuery {
  /** The entity being considered for change */
  subject: EntityRef;
  /** Description of the proposed change */
  proposedChange: string;
}

export interface ChangeImpactResult {
  subject: EntityRef;
  proposedChange: string;
  affectedEntities: Array<{
    entity: EntityRef;
    relationship: RelationshipType;
    riskDescription: string;
  }>;
  /** HIGH-LEVEL risk assessment (not AI inference — graph-derived only at this phase) */
  overallRiskLevel: "low" | "medium" | "high" | "unknown";
  /** Whether a full manual review is recommended */
  recommendsManualReview: boolean;
  analyzedAt: string;
}

// ---------------------------------------------------------------------------
// Context package (what gets handed to an agent before it runs)
// ---------------------------------------------------------------------------

export interface AgentContext {
  project: Project;
  settings?: ProjectSettings;
  relevantRequirements: Requirement[];
  relevantDecisions: Decision[];
  activeWorkOrders: WorkOrder[];
  pendingApprovals: ApprovalRequest[];
  recentActivity: TimelineEntry[];
  /** Entities this agent is explicitly permitted to write */
  writeableEntities: EntityRef[];
  // Phase 2 additions — optional; present when agent runs within a conversation
  /** The conversation this context belongs to, if any */
  conversationId?: string;
  /**
   * Narrative sections from a prior WorkHandoff, if this context was
   * restored from a handoff.  Live PI data (requirements, decisions, etc.)
   * is already reflected in the fields above — this carries only the
   * compressed narrative and outstanding pending promotions.
   */
  handoffContext?: HandoffContextSummary;
}

// ---------------------------------------------------------------------------
// Project Intelligence service interface
// ---------------------------------------------------------------------------

export interface ProjectIntelligence {
  /**
   * Produce a health summary for the project — the "at a glance" view.
   */
  healthSummary(projectId: string): Promise<ProjectHealthSummary>;

  /**
   * Produce the project-level overview used by the Creative Director.
   * This is a projection over persisted PI entities, not a second store.
   */
  overview(projectId: string): Promise<ProjectOverview>;

  /**
   * Produce the human-attention and background-work queues from persisted PI
   * entities without introducing a second work-state store.
   */
  workQueue(projectId: string): Promise<ProjectWorkQueue>;

  /**
   * List all systems with their aggregated counts.
   * Systems are derived from requirement.affectedSystems across the project.
   */
  systemSummaries(projectId: string): Promise<SystemSummary[]>;

  /**
   * Build the context package that should be supplied to an agent before
   * it processes a work order.
   *
   * Phase 2 extension: pass options.conversationId and/or options.handoffId
   * to include conversation tracking and handoff restoration context.
   */
  buildAgentContext(
    projectId: string,
    workOrderId: string,
    options?: { conversationId?: string; handoffId?: string },
  ): Promise<AgentContext>;

  /**
   * Graph-derived impact analysis for a proposed change.
   * At Phase 0 this uses only explicit graph edges.
   * Phase 6 will add AI-assisted inference on top.
   */
  analyzeChangeImpact(query: ChangeImpactQuery): Promise<ChangeImpactResult>;

  /**
   * Retrieve the full timeline for a project — changes, commits, approvals.
   */
  timeline(projectId: string, since?: string, limit?: number): Promise<TimelineEntry[]>;

  /**
   * All active agent runs across the project.
   */
  activeAgentRuns(projectId: string): Promise<AgentRun[]>;

  /**
   * All pending approval requests — the human's action queue.
   */
  pendingApprovals(projectId: string): Promise<ApprovalRequest[]>;

  /**
   * Build a live restoration context from a WorkHandoff.
   * Live PI data is always fetched fresh — nothing is served from handoff
   * copies.  Implemented in Track C (Phase 2).
   */
  buildRestorationContext(handoffId: string): Promise<ConversationRestorationContext>;
}
