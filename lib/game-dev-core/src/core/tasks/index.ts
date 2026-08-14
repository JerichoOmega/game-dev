/**
 * Tasks and Work Orders — the atomic unit of work assigned to agents or humans.
 *
 * A Task is a concrete piece of work within the project.
 * A WorkOrder packages one or more Tasks into a governed instruction set
 * that is dispatched to an agent with explicit permissions and risk level.
 */

import type { EntityRef } from "../graph/index.js";

// ---------------------------------------------------------------------------
// Task
// ---------------------------------------------------------------------------

export type TaskStatus =
  | "backlog"
  | "ready"
  | "in_progress"
  | "review"
  | "done"
  | "blocked"
  | "cancelled";

export type TaskPriority = "critical" | "high" | "medium" | "low";

export type TaskType =
  | "implementation"
  | "refactor"
  | "bug_fix"
  | "asset"
  | "documentation"
  | "test"
  | "research"
  | "review";

export interface Task {
  readonly id: string;
  readonly projectId: string;
  title: string;
  description: string;
  type: TaskType;
  status: TaskStatus;
  priority: TaskPriority;
  /** Entities this task implements or addresses */
  targets: EntityRef[];
  /** Tasks that must complete before this one can start */
  blockedBy: string[];
  /** Agent or human assigned to this task (optional) */
  assignee?: string;
  estimatedHours?: number;
  actualHours?: number;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

// ---------------------------------------------------------------------------
// Work Order
// ---------------------------------------------------------------------------

export type WorkOrderStatus =
  | "draft"
  | "pending_approval"
  | "approved"
  | "dispatched"
  | "running"
  | "completed"
  | "failed"
  | "cancelled";

export interface WorkOrderInstruction {
  sequence: number;
  description: string;
  /** Specific task IDs this instruction addresses */
  taskIds: string[];
  /** Expected output or success criterion */
  expectedOutput: string;
}

export interface WorkOrder {
  readonly id: string;
  readonly projectId: string;
  title: string;
  /** High-level intent, written for an agent briefing */
  intent: string;
  instructions: WorkOrderInstruction[];
  status: WorkOrderStatus;
  /** Agent role this order targets */
  targetAgentRole: string;
  /** Risk level — determines whether human approval is required */
  riskLevel: import("../approvals/index.js").RiskLevel;
  /** Approval ID if this order required human approval */
  approvalId?: string;
  /** Agent run ID once dispatched */
  agentRunId?: string;
  /** Entities the agent is permitted to read */
  readScope: EntityRef[];
  /** Entities the agent is permitted to write/modify */
  writeScope: EntityRef[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Repository
// ---------------------------------------------------------------------------

export interface TaskRepository {
  create(task: Omit<Task, "id" | "createdAt" | "updatedAt">): Promise<Task>;
  findById(id: string): Promise<Task | null>;
  findByProject(projectId: string, filter?: { status?: TaskStatus; type?: TaskType }): Promise<Task[]>;
  update(id: string, patch: Partial<Omit<Task, "id" | "projectId" | "createdAt">>): Promise<Task>;
  complete(id: string, actualHours?: number): Promise<Task>;
}

export interface WorkOrderRepository {
  create(order: Omit<WorkOrder, "id" | "createdAt" | "updatedAt">): Promise<WorkOrder>;
  findById(id: string): Promise<WorkOrder | null>;
  findByProject(projectId: string, filter?: { status?: WorkOrderStatus }): Promise<WorkOrder[]>;
  update(id: string, patch: Partial<Omit<WorkOrder, "id" | "projectId" | "createdAt">>): Promise<WorkOrder>;
  dispatch(id: string, agentRunId: string): Promise<WorkOrder>;
}
