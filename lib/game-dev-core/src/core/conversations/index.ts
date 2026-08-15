/**
 * Context Continuity — Conversations, Work Handoffs, and the
 * ConversationCompactor port.
 *
 * A Conversation tracks a bounded interaction (agent or user) with Project
 * Intelligence.  When a conversation approaches its context threshold, the
 * ConversationCompactor port is invoked to automatically compress the
 * conversation into a WorkHandoff — a structured courier document that
 * preserves important knowledge without duplicating Project Intelligence.
 *
 * ARCHITECTURAL INVARIANTS:
 *   - WorkHandoff.preservedEntityIds contains ONLY entities confirmed in PI.
 *   - WorkHandoff.pendingPromotions carries knowledge identified but not yet
 *     in PI (awaiting approval or still being processed at handoff time).
 *   - Content is NEVER copied into a handoff — only IDs are stored.
 *     Live PI is always fetched on restoration.
 *   - ConversationCompactor is a PORT — no AI provider, no SDK reference,
 *     no model name ever enters game-dev-core.  Infrastructure implements it.
 */

import type { EntityRef } from "../graph/index.js";
import type { RiskLevel } from "../approvals/index.js";
import type { AgentRole } from "../agents/index.js";
import type { Requirement } from "../requirements/index.js";
import type { Decision } from "../decisions/index.js";
import type { Task } from "../tasks/index.js";
import type { Change, TimelineEntry } from "../history/index.js";
import type { ApprovalRequest } from "../approvals/index.js";
import type {
  DraftRequirement,
  DraftDecision,
  DraftTask,
} from "../genesis/index.js";

// ---------------------------------------------------------------------------
// Conversation lifecycle
// ---------------------------------------------------------------------------

export type ConversationStatus =
  | "active"
  | "handoff_pending"  // threshold exceeded; compaction queued or in progress
  | "handed_off"       // handoff produced; conversation is complete
  | "completed"        // work finished normally; no handoff required
  | "abandoned";

// ---------------------------------------------------------------------------
// Handoff lifecycle
// ---------------------------------------------------------------------------

export type HandoffStatus = "draft" | "ready" | "consumed" | "expired";

// ---------------------------------------------------------------------------
// Handoff sub-structures
// ---------------------------------------------------------------------------

export interface HandoffTestResult {
  description: string;
  outcome: "passed" | "failed" | "skipped";
  /** Link to the PI Evidence entity, if one was created */
  evidenceId?: string;
}

export interface HandoffError {
  description: string;
  resolved: boolean;
}

export interface HandoffQuestion {
  question: string;
  context: string;
  priority: "blocking" | "important" | "nice_to_have";
}

// ---------------------------------------------------------------------------
// Pending promotions (guardrail: not yet confirmed in PI)
// ---------------------------------------------------------------------------

export type PromotionKind = "requirement" | "decision" | "task" | "constraint";

/**
 * A project constraint that doesn't rise to a full Requirement.
 * When promoted, it becomes a Decision with category "process".
 */
export interface ConstraintNote {
  description: string;
  affectedSystems: string[];
  source: string;
}

/**
 * Knowledge identified during compaction as worth preserving in PI, but not
 * yet admitted (awaiting governance approval, or processing incomplete at
 * handoff time).
 *
 * Kept strictly separate from preservedEntityIds, which contains ONLY
 * entities that actually exist in PI at the time the handoff is written.
 *
 * The next context reads pendingPromotions to understand what work is
 * outstanding, what approval is needed, and what knowledge was identified.
 */
export interface PendingPromotion {
  kind: PromotionKind;
  riskLevel: RiskLevel;
  data: DraftRequirement | DraftDecision | DraftTask | ConstraintNote;
  /** Why the compactor identified this for promotion */
  sourceReason: string;
  /** True when a governance ApprovalRequest has been created for this item */
  requiresApproval: boolean;
  /** Set when requiresApproval is true */
  approvalRequestId?: string;
}

// ---------------------------------------------------------------------------
// Promotion input / output (used by ContextContinuityService, Phase 2 Track C)
// ---------------------------------------------------------------------------

/** A promotion proposed by the compactor — not yet through governance */
export interface ProposedPromotion {
  kind: PromotionKind;
  riskLevel: RiskLevel;
  data: DraftRequirement | DraftDecision | DraftTask | ConstraintNote;
  sourceReason: string;
}

/** What a caller provides to promote a conversation artifact into PI */
export interface PromotionInput {
  kind: PromotionKind;
  riskLevel: RiskLevel;
  data: DraftRequirement | DraftDecision | DraftTask | ConstraintNote;
}

/** What the ContextContinuityService returns after processing a promotion */
export interface PromotionResult {
  entityRef: EntityRef;
  status: "promoted" | "pending_approval";
  requiresApproval: boolean;
  /** Set when status is "pending_approval" */
  approvalRequestId?: string;
}

// ---------------------------------------------------------------------------
// ConversationCompactor — provider-agnostic port
// ---------------------------------------------------------------------------

/**
 * A single message in a conversation exchange.
 *
 * Format is compatible with all major AI provider SDKs (OpenAI, Anthropic,
 * Gemini all use role / content pairs).
 *
 * NOT persisted in the domain.  Passed by the AI integration layer when
 * compaction is triggered.  game-dev-core never stores or reads these.
 */
export interface ConversationMessage {
  role: "user" | "assistant" | "system";
  content: string;
  tokenCount?: number;
  timestamp: string;
}

export interface CompactionInput {
  conversation: Conversation;
  /** Provided by the AI integration layer — NOT stored by the domain */
  messages: ConversationMessage[];
  /** Live PI entities touched during this conversation */
  touchedRequirements: Requirement[];
  touchedDecisions: Decision[];
  touchedTasks: Task[];
  /** Recent project history records for context */
  recentChanges: Change[];
}

export interface CompactionOutput {
  /** ≤500 chars: what the next agent should finish */
  currentObjective: string;
  /** ≤2000 chars: narrative of what was accomplished */
  workCompleted: string;
  /** ≤2000 chars: narrative of what is not done */
  workRemaining: string;
  /** ≤1000 chars: things that cannot be expressed as PI entities */
  importantContext: string;
  /** ≤500 chars: first thing the next agent should do */
  recommendedNextAction: string;
  constraints: string[];
  errors: HandoffError[];
  openQuestions: HandoffQuestion[];
  /**
   * Knowledge the compactor identified as suitable for promotion to PI.
   * Processed by ContextContinuityService after compaction completes.
   * Green-risk items are promoted immediately; yellow/red require approval.
   * Items that succeed become preservedEntityIds; items pending become
   * pendingPromotions in the WorkHandoff.
   */
  proposedPromotions: ProposedPromotion[];
}

/**
 * PORT — infrastructure implements this with a concrete AI provider.
 *
 * game-dev-core defines the interface only.  No SDK, no model name, no
 * provider constant ever enters this package.  Future providers (local LLMs,
 * different APIs) implement this same interface without changing the domain.
 *
 * Graceful failure contract: if compact() throws, ContextContinuityService
 * sets conversation.status = "handoff_pending" and returns a UsageResult
 * with compactionError set.  The conversation remains usable.
 */
export interface ConversationCompactor {
  compact(input: CompactionInput): Promise<CompactionOutput>;
}

// ---------------------------------------------------------------------------
// Usage tracking result
// ---------------------------------------------------------------------------

export interface UsageResult {
  tokenCount: number;
  utilizationPct: number;
  /** True when utilizationPct >= conversation.warningThreshold */
  warning: boolean;
  compactionTriggered: boolean;
  /** Set when auto-compaction succeeded */
  handoffId?: string;
  /** Set when auto-compaction was triggered but failed gracefully */
  compactionError?: string;
}

// ---------------------------------------------------------------------------
// Conversation
// ---------------------------------------------------------------------------

export interface Conversation {
  readonly id: string;
  readonly projectId: string;
  title: string;
  agentRole: AgentRole;
  objective: string;
  /** Work order IDs created or referenced during this conversation */
  workOrderIds: string[];
  /** PI entities touched (read or written) during this conversation */
  touchedEntities: EntityRef[];
  /** IDs of PI entities promoted from conversation artifacts to real PI */
  promotedEntityIds: string[];
  /** Caller-updated token count — reported by the AI integration layer */
  tokenCount: number;
  /** Absolute token count ceiling; default 100 000 */
  tokenThreshold: number;
  /** Fraction 0–1: surface a UI warning at this utilization; default 0.80 */
  warningThreshold: number;
  /** Fraction 0–1: trigger auto-compaction at this utilization; default 0.90 */
  compactionThreshold: number;
  status: ConversationStatus;
  /** ID of the conversation this was resumed from (full lineage chain) */
  parentConversationId?: string;
  /** Set when a handoff has been produced for this conversation */
  handoffId?: string;
  createdAt: string;
  updatedAt: string;
}

/** Subset of WorkHandoff supplied to an agent's context package */
export type HandoffContextSummary = Pick<
  WorkHandoff,
  | "currentObjective"
  | "workCompleted"
  | "workRemaining"
  | "importantContext"
  | "recommendedNextAction"
  | "openQuestions"
  | "constraints"
  | "errors"
  | "pendingPromotions"
>;

// ---------------------------------------------------------------------------
// Work Handoff
// ---------------------------------------------------------------------------

export interface WorkHandoff {
  readonly id: string;
  readonly projectId: string;
  readonly sourceConversationId: string;

  // Narrative (compressed, bounded — see CompactionOutput for char limits)
  currentObjective: string;
  workCompleted: string;
  workRemaining: string;
  importantContext: string;
  recommendedNextAction: string;

  // Live PI references — IDs ONLY; content is always fetched fresh from PI
  requirementIds: string[];
  decisionIds: string[];
  taskIds: string[];
  workOrderIds: string[];
  changeIds: string[];

  // Non-PI artifacts
  touchedFiles: string[];
  testResults: HandoffTestResult[];
  errors: HandoffError[];
  openQuestions: HandoffQuestion[];
  constraints: string[];

  /**
   * IDs of PI entities that were confirmed in Project Intelligence as a
   * direct result of compaction (green-path promotions that succeeded
   * immediately).
   *
   * ONLY contains entities that actually exist in PI at handoff creation time.
   * Yellow/red items that are pending approval appear in pendingPromotions.
   */
  preservedEntityIds: string[];

  /**
   * Knowledge identified during compaction but NOT yet admitted into PI.
   * Includes items awaiting governance approval (yellow/red risk) and items
   * still being processed when the handoff was written.
   *
   * The next context reads these to understand what knowledge was surfaced,
   * what approval is required, and what is outstanding.
   */
  pendingPromotions: PendingPromotion[];

  /** Human-readable description of what was preserved and why */
  compactionSummary: string;

  /** True when produced by auto-compaction; false when created manually */
  autoCompacted: boolean;

  targetAgentRole?: AgentRole;
  status: HandoffStatus;
  createdAt: string;
  expiresAt?: string;
}

// ---------------------------------------------------------------------------
// Restoration context — always live; never from handoff copies
// ---------------------------------------------------------------------------

export interface ConversationRestorationContext {
  handoff: WorkHandoff;
  /** Fetched LIVE from PI at restoration time — not from handoff copies */
  requirements: Requirement[];
  decisions: Decision[];
  tasks: Task[];
  recentTimeline: TimelineEntry[];
  pendingApprovals: ApprovalRequest[];
}

// ---------------------------------------------------------------------------
// Repositories
// ---------------------------------------------------------------------------

export interface ConversationRepository {
  create(
    data: Omit<Conversation, "id" | "createdAt" | "updatedAt">,
  ): Promise<Conversation>;

  findById(id: string): Promise<Conversation | null>;

  findByProject(
    projectId: string,
    filter?: { status?: ConversationStatus; agentRole?: AgentRole },
  ): Promise<Conversation[]>;

  update(
    id: string,
    patch: Partial<Omit<Conversation, "id" | "projectId" | "createdAt">>,
  ): Promise<Conversation>;

  /** Full ancestor chain, oldest → newest */
  lineage(conversationId: string): Promise<Conversation[]>;
}

export interface WorkHandoffRepository {
  create(
    data: Omit<WorkHandoff, "id" | "createdAt">,
  ): Promise<WorkHandoff>;

  findById(id: string): Promise<WorkHandoff | null>;

  /** The handoff produced by the given conversation, if any */
  findByConversation(conversationId: string): Promise<WorkHandoff | null>;

  findByProject(
    projectId: string,
    filter?: { status?: HandoffStatus },
  ): Promise<WorkHandoff[]>;

  update(
    id: string,
    patch: Partial<Omit<WorkHandoff, "id" | "projectId" | "createdAt">>,
  ): Promise<WorkHandoff>;

  /** Mark as consumed and link to the new conversation that picked it up */
  consume(id: string, newConversationId: string): Promise<WorkHandoff>;
}
