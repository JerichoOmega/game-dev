import { pgTable, text, jsonb, timestamp, numeric } from "drizzle-orm/pg-core";
import { projectsTable } from "./projects.js";

export const tasksTable = pgTable("tasks", {
  id:             text("id").primaryKey(),
  projectId:      text("project_id").notNull().references(() => projectsTable.id, { onDelete: "cascade" }),
  title:          text("title").notNull(),
  description:    text("description").notNull(),
  type:           text("type").notNull(),
  status:         text("status").notNull(),
  priority:       text("priority").notNull(),
  targets:        jsonb("targets").notNull().default([]),
  blockedBy:      jsonb("blocked_by").$type<string[]>().notNull().default([]),
  assignee:       text("assignee"),
  estimatedHours: numeric("estimated_hours"),
  actualHours:    numeric("actual_hours"),
  createdAt:      timestamp("created_at", { mode: "string" }).notNull(),
  updatedAt:      timestamp("updated_at", { mode: "string" }).notNull(),
  completedAt:    timestamp("completed_at", { mode: "string" }),
});

export const workOrdersTable = pgTable("work_orders", {
  id:              text("id").primaryKey(),
  projectId:       text("project_id").notNull().references(() => projectsTable.id, { onDelete: "cascade" }),
  title:           text("title").notNull(),
  intent:          text("intent").notNull(),
  instructions:    jsonb("instructions").notNull().default([]),
  status:          text("status").notNull(),
  targetAgentRole: text("target_agent_role").notNull(),
  riskLevel:       text("risk_level").notNull(),
  approvalId:      text("approval_id"),
  agentRunId:      text("agent_run_id"),
  readScope:       jsonb("read_scope").notNull().default([]),
  writeScope:      jsonb("write_scope").notNull().default([]),
  createdBy:       text("created_by").notNull(),
  createdAt:       timestamp("created_at", { mode: "string" }).notNull(),
  updatedAt:       timestamp("updated_at", { mode: "string" }).notNull(),
  /** Phase 2: conversation that produced this work order, if any */
  conversationId:  text("conversation_id"),
});

export type TaskRow = typeof tasksTable.$inferSelect;
export type WorkOrderRow = typeof workOrdersTable.$inferSelect;
