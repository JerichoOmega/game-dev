import { pgTable, text, jsonb, timestamp, integer } from "drizzle-orm/pg-core";
import { projectsTable } from "./projects.js";

export const agentsTable = pgTable("agents", {
  id:            text("id").primaryKey(),
  projectId:     text("project_id").notNull().references(() => projectsTable.id, { onDelete: "cascade" }),
  role:          text("role").notNull(),
  status:        text("status").notNull(),
  modelProvider: text("model_provider"),
  modelId:       text("model_id"),
  grantedScopes: jsonb("granted_scopes").$type<string[]>().notNull().default([]),
  createdAt:     timestamp("created_at", { mode: "string" }).notNull(),
  updatedAt:     timestamp("updated_at", { mode: "string" }).notNull(),
});

export const agentRunsTable = pgTable("agent_runs", {
  id:             text("id").primaryKey(),
  projectId:      text("project_id").notNull().references(() => projectsTable.id, { onDelete: "cascade" }),
  agentId:        text("agent_id").notNull().references(() => agentsTable.id, { onDelete: "cascade" }),
  workOrderId:    text("work_order_id").notNull(),
  status:         text("status").notNull(),
  startedAt:      timestamp("started_at", { mode: "string" }),
  completedAt:    timestamp("completed_at", { mode: "string" }),
  output:         jsonb("output"),
  error:          text("error"),
  tokenUsage:     integer("token_usage"),
  createdAt:      timestamp("created_at", { mode: "string" }).notNull(),
  updatedAt:      timestamp("updated_at", { mode: "string" }).notNull(),
  /** Phase 2: conversation this run belongs to, if any */
  conversationId: text("conversation_id"),
});

export const reviewsTable = pgTable("reviews", {
  id:               text("id").primaryKey(),
  runId:            text("run_id").notNull().references(() => agentRunsTable.id, { onDelete: "cascade" }),
  decision:         text("decision").notNull(),
  reviewedBy:       text("reviewed_by").notNull(),
  notes:            text("notes").notNull(),
  requestedChanges: jsonb("requested_changes").$type<string[]>(),
  reviewedAt:       timestamp("reviewed_at", { mode: "string" }).notNull(),
});

export type AgentRow = typeof agentsTable.$inferSelect;
export type AgentRunRow = typeof agentRunsTable.$inferSelect;
export type ReviewRow = typeof reviewsTable.$inferSelect;
