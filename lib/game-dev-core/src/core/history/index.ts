/**
 * History — immutable audit log and commit records.
 *
 * The history layer provides provenance for every consequential action.
 * Nothing is deleted from history; events are appended only.
 */

import type { EntityRef, EntityKind } from "../graph/index.js";

// ---------------------------------------------------------------------------
// Change record (project-level)
// ---------------------------------------------------------------------------

export type ChangeCategory =
  | "requirement_added"
  | "requirement_modified"
  | "requirement_deprecated"
  | "decision_added"
  | "decision_modified"
  | "decision_superseded"
  | "task_created"
  | "task_completed"
  | "work_order_dispatched"
  | "work_order_completed"
  | "agent_run_completed"
  | "approval_granted"
  | "approval_rejected"
  | "code_committed"
  | "asset_added"
  | "asset_modified"
  | "test_added"
  | "evidence_added"
  | "document_updated"
  | "project_setting_changed"
  // Phase 2 — Genesis
  | "genesis_committed"
  // Phase 2 — Context Continuity
  | "conversation_started"
  | "conversation_completed"
  | "handoff_created"
  | "handoff_consumed"
  | "entity_promoted_from_conversation";

export interface Change {
  readonly id: string;
  readonly projectId: string;
  category: ChangeCategory;
  /** Entity that was created or modified */
  subject: EntityRef;
  /** Snapshot of the entity before the change (JSON-serializable) */
  before?: unknown;
  /** Snapshot of the entity after the change (JSON-serializable) */
  after?: unknown;
  /** Human-readable summary of what changed */
  summary: string;
  /** Agent run, user ID, or system process that initiated the change */
  initiatedBy: string;
  /** If this change was the result of an approved work order */
  workOrderId?: string;
  /** If this change touches a git commit */
  commitId?: string;
  occurredAt: string;
}

// ---------------------------------------------------------------------------
// Commit (git-level reference)
// ---------------------------------------------------------------------------

export interface Commit {
  readonly id: string;
  readonly projectId: string;
  /** Git SHA (full 40-char) */
  sha: string;
  message: string;
  author: string;
  branch: string;
  /** Change IDs that were produced by this commit */
  changeIds: string[];
  /** Entity refs explicitly touched by this commit */
  touchedEntities: EntityRef[];
  committedAt: string;
  /** Whether this commit was produced by an agent or a human */
  source: "agent" | "human";
}

// ---------------------------------------------------------------------------
// Timeline view (mixed event stream)
// ---------------------------------------------------------------------------

export type TimelineEntryType = "change" | "commit" | "approval" | "agent_run";

export interface TimelineEntry {
  type: TimelineEntryType;
  id: string;
  summary: string;
  actor: string;
  occurredAt: string;
  entityKind?: EntityKind;
  entityId?: string;
}

// ---------------------------------------------------------------------------
// Repository (append-only)
// ---------------------------------------------------------------------------

export interface HistoryRepository {
  /** Record a new change — never modifies existing records */
  recordChange(change: Omit<Change, "id" | "occurredAt">): Promise<Change>;

  /** Record a commit reference */
  recordCommit(commit: Omit<Commit, "id">): Promise<Commit>;

  /** All changes for a project, newest first */
  changesForProject(projectId: string, limit?: number): Promise<Change[]>;

  /** All changes that touched a specific entity */
  changesForEntity(entity: EntityRef, limit?: number): Promise<Change[]>;

  /** Timeline view mixing changes, commits, approvals, and agent runs */
  timeline(projectId: string, since?: string, limit?: number): Promise<TimelineEntry[]>;

  /** Find a commit by SHA prefix */
  findCommit(projectId: string, shaPrefix: string): Promise<Commit | null>;
}
