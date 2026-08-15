import {
  pgTable,
  text,
  jsonb,
  timestamp,
  integer,
  real,
  boolean,
} from "drizzle-orm/pg-core";
import { projectsTable } from "./projects.js";

/**
 * Conversations — bounded interaction sessions tracked against Project
 * Intelligence.
 *
 * parentConversationId and handoffId are stored as plain text (no FK
 * constraint) to avoid a circular dependency between conversations and
 * work_handoffs.  Referential integrity is enforced at the application layer.
 */
export const conversationsTable = pgTable("conversations", {
  id:                   text("id").primaryKey(),
  projectId:            text("project_id")
    .notNull()
    .references(() => projectsTable.id, { onDelete: "cascade" }),
  title:                text("title").notNull(),
  agentRole:            text("agent_role").notNull(),
  objective:            text("objective").notNull(),
  workOrderIds:         jsonb("work_order_ids")
    .$type<string[]>()
    .notNull()
    .default([]),
  touchedEntities:      jsonb("touched_entities").notNull().default([]),
  promotedEntityIds:    jsonb("promoted_entity_ids")
    .$type<string[]>()
    .notNull()
    .default([]),
  tokenCount:           integer("token_count").notNull().default(0),
  tokenThreshold:       integer("token_threshold").notNull().default(100000),
  /** Fraction 0–1; UI warning threshold */
  warningThreshold:     real("warning_threshold").notNull().default(0.80),
  /** Fraction 0–1; auto-compaction trigger */
  compactionThreshold:  real("compaction_threshold").notNull().default(0.90),
  status:               text("status").notNull().default("active"),
  /** No FK — avoids self-referential constraint complexity */
  parentConversationId: text("parent_conversation_id"),
  /** No FK — avoids circular dependency with work_handoffs */
  handoffId:            text("handoff_id"),
  createdAt:            timestamp("created_at", { mode: "string" }).notNull(),
  updatedAt:            timestamp("updated_at", { mode: "string" }).notNull(),
});

/**
 * Work Handoffs — structured courier documents produced when a conversation
 * approaches its context threshold.
 *
 * sourceConversationId is a plain text column (no FK) to avoid a circular
 * dependency with conversationsTable.handoffId.  Referential integrity is
 * enforced at the application layer.
 *
 * KEY INVARIANTS (enforced by ContextContinuityService, not the schema):
 *   - preservedEntityIds contains ONLY entity IDs confirmed in PI.
 *   - pendingPromotions contains knowledge identified but not yet in PI.
 *   - All other ID arrays (requirementIds, decisionIds, etc.) are live PI
 *     references — content is fetched fresh at restoration time.
 */
export const workHandoffsTable = pgTable("work_handoffs", {
  id:                    text("id").primaryKey(),
  projectId:             text("project_id")
    .notNull()
    .references(() => projectsTable.id, { onDelete: "cascade" }),
  /** No FK — avoids circular dependency with conversations.handoff_id */
  sourceConversationId:  text("source_conversation_id").notNull(),

  // Narrative fields
  currentObjective:      text("current_objective").notNull(),
  workCompleted:         text("work_completed").notNull(),
  workRemaining:         text("work_remaining").notNull(),
  importantContext:      text("important_context").notNull(),
  recommendedNextAction: text("recommended_next_action").notNull(),

  // Live PI ID references (content fetched fresh at restoration)
  requirementIds:        jsonb("requirement_ids")
    .$type<string[]>()
    .notNull()
    .default([]),
  decisionIds:           jsonb("decision_ids")
    .$type<string[]>()
    .notNull()
    .default([]),
  taskIds:               jsonb("task_ids")
    .$type<string[]>()
    .notNull()
    .default([]),
  workOrderIds:          jsonb("work_order_ids")
    .$type<string[]>()
    .notNull()
    .default([]),
  changeIds:             jsonb("change_ids")
    .$type<string[]>()
    .notNull()
    .default([]),

  // Non-PI artifacts
  touchedFiles:          jsonb("touched_files")
    .$type<string[]>()
    .notNull()
    .default([]),
  testResults:           jsonb("test_results").notNull().default([]),
  errors:                jsonb("errors").notNull().default([]),
  openQuestions:         jsonb("open_questions").notNull().default([]),
  constraints:           jsonb("constraints")
    .$type<string[]>()
    .notNull()
    .default([]),

  /**
   * IDs of PI entities CONFIRMED in Project Intelligence as a result of
   * compaction.  ONLY entities that actually exist in PI at handoff time.
   */
  preservedEntityIds:    jsonb("preserved_entity_ids")
    .$type<string[]>()
    .notNull()
    .default([]),

  /**
   * Knowledge identified during compaction but NOT yet in PI.
   * Contains PendingPromotion objects awaiting governance approval.
   */
  pendingPromotions:     jsonb("pending_promotions").notNull().default([]),

  compactionSummary:     text("compaction_summary").notNull().default(""),
  autoCompacted:         boolean("auto_compacted").notNull().default(false),

  targetAgentRole:       text("target_agent_role"),
  status:                text("status").notNull().default("draft"),
  createdAt:             timestamp("created_at", { mode: "string" }).notNull(),
  expiresAt:             timestamp("expires_at", { mode: "string" }),
});

export type ConversationRow  = typeof conversationsTable.$inferSelect;
export type WorkHandoffRow   = typeof workHandoffsTable.$inferSelect;
