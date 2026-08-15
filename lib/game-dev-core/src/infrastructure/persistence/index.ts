/**
 * Persistence boundary — the set of all repository interfaces that a
 * concrete persistence implementation must satisfy.
 *
 * The domain layer depends on these interfaces; it never imports a
 * concrete adapter (Drizzle, SQLite, in-memory, etc.).
 *
 * This module aggregates all repository interfaces into a single
 * `ProjectIntelligenceStore` type that a DI container or factory can provide.
 */

import type { ProjectRepository } from "../../core/project/index.js";
import type { RequirementRepository } from "../../core/requirements/index.js";
import type { DecisionRepository } from "../../core/decisions/index.js";
import type { ProjectGraphRepository } from "../../core/graph/index.js";
import type { TaskRepository, WorkOrderRepository } from "../../core/tasks/index.js";
import type { AgentRepository } from "../../core/agents/index.js";
import type { ApprovalRepository } from "../../core/approvals/index.js";
import type { EvidenceRepository } from "../../core/evidence/index.js";
import type { HistoryRepository } from "../../core/history/index.js";
import type { GameBibleRepository } from "../../core/game-bible/index.js";
import type { GenesisSessionRepository } from "../../core/genesis/index.js";
import type { ConversationRepository, WorkHandoffRepository } from "../../core/conversations/index.js";

/**
 * The full persistence contract for Project Intelligence.
 *
 * A concrete implementation (e.g. DrizzleStore) wires each repository to
 * a real database.  An in-memory implementation is used for tests.
 */
export interface ProjectIntelligenceStore {
  // Phase 1 repositories (11)
  readonly projects: ProjectRepository;
  readonly requirements: RequirementRepository;
  readonly decisions: DecisionRepository;
  readonly graph: ProjectGraphRepository;
  readonly tasks: TaskRepository;
  readonly workOrders: WorkOrderRepository;
  readonly agents: AgentRepository;
  readonly approvals: ApprovalRepository;
  readonly evidence: EvidenceRepository;
  readonly history: HistoryRepository;
  readonly gameBible: GameBibleRepository;
  // Phase 2 repositories (3)
  readonly genesis: GenesisSessionRepository;
  readonly conversations: ConversationRepository;
  readonly handoffs: WorkHandoffRepository;
}

// ---------------------------------------------------------------------------
// Pagination helpers (shared across all repository queries)
// ---------------------------------------------------------------------------

export interface Page {
  /** 1-based page number */
  page: number;
  /** Items per page */
  pageSize: number;
}

export interface PagedResult<T> {
  items: T[];
  totalItems: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export function paginate<T>(items: T[], page: Page): PagedResult<T> {
  const start = (page.page - 1) * page.pageSize;
  const sliced = items.slice(start, start + page.pageSize);
  return {
    items: sliced,
    totalItems: items.length,
    page: page.page,
    pageSize: page.pageSize,
    totalPages: Math.ceil(items.length / page.pageSize),
  };
}

// ---------------------------------------------------------------------------
// ID generation (deterministic prefix + random suffix)
// ---------------------------------------------------------------------------

/**
 * Generate a prefixed, URL-safe ID.
 * Uses crypto.randomUUID() for the random portion.
 *
 * Examples:
 *   generateId("proj")  → "proj_a3f8c2d1e4b7..."
 *   generateId("req")   → "req_9e2a1b5f..."
 */
export function generateId(prefix: string): string {
  const uuid = crypto.randomUUID().replace(/-/g, "");
  return `${prefix}_${uuid}`;
}

/**
 * Return the current time as an ISO-8601 string.
 */
export function now(): string {
  return new Date().toISOString();
}
