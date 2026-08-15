/**
 * Creative Director Studio — aggregated read models for the Director UI.
 *
 * This module defines the types for the Studio's primary surfaces:
 * dashboard, command centre, impact preview, and approval queue.
 *
 * All data is aggregated FROM Project Intelligence — no new source of truth
 * is introduced here.  The concrete service (Track D) composes
 * ProjectIntelligenceService to populate these types.
 */

import type { Project } from "../project/index.js";
import type { Task, WorkOrder } from "../tasks/index.js";
import type { Decision } from "../decisions/index.js";
import type { EntityRef } from "../graph/index.js";
import type { RiskLevel } from "../approvals/index.js";
import type { AgentRun } from "../agents/index.js";
import type { ApprovalRequest } from "../approvals/index.js";
import type { TimelineEntry } from "../history/index.js";
import type { GameBible } from "../game-bible/index.js";
import type { ProjectHealthSummary, SystemSummary } from "../intelligence/index.js";

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------

export interface RiskItem {
  level: RiskLevel;
  description: string;
  entityRef: EntityRef;
  recommendedAction: string;
}

export interface CreativeDirectorDashboard {
  project: Project;
  health: ProjectHealthSummary;
  /** The active milestone-type task, if any */
  currentMilestone: Task | null;
  activeWorkOrders: WorkOrder[];
  activeAgentRuns: AgentRun[];
  pendingApprovals: ApprovalRequest[];
  recentTimeline: TimelineEntry[];
  systems: SystemSummary[];
  openDecisions: Decision[];
  blockedTasks: Task[];
  /** Risk items derived from blocked tasks, pending red-level approvals,
   *  and unverified requirements older than the project's staleness threshold */
  risks: RiskItem[];
  /** Current Game Bible, or null if not yet generated */
  gameBible: GameBible | null;
}

// ---------------------------------------------------------------------------
// Command centre
// ---------------------------------------------------------------------------

export type CommandActionType =
  | "work_order_created"
  | "requirement_flagged"
  | "decision_requested"
  | "task_created"
  | "impact_previewed"
  | "clarification_needed";

export interface CommandAction {
  type: CommandActionType;
  entityRef?: EntityRef;
  description: string;
}

export interface CommandResult {
  conversationId: string;
  /** What the system interpreted from the natural-language command */
  interpreted: string;
  actionsTaken: CommandAction[];
  requiresApproval: boolean;
  approvalRequestId?: string;
}
