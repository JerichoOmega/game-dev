import { pgTable, text, jsonb, timestamp } from "drizzle-orm/pg-core";
import { projectsTable } from "./projects.js";

export const permissionsTable = pgTable("permissions", {
  id:         text("id").primaryKey(),
  scope:      text("scope").notNull(),
  grantedTo:  text("granted_to").notNull(),
  grantedBy:  text("granted_by").notNull(),
  expiresAt:  timestamp("expires_at", { mode: "string" }),
  grantedAt:  timestamp("granted_at", { mode: "string" }).notNull(),
});

export const approvalRequestsTable = pgTable("approval_requests", {
  id:             text("id").primaryKey(),
  projectId:      text("project_id").notNull().references(() => projectsTable.id, { onDelete: "cascade" }),
  subjectId:      text("subject_id").notNull(),
  subjectType:    text("subject_type").notNull(),
  title:          text("title").notNull(),
  description:    text("description").notNull(),
  riskLevel:      text("risk_level").notNull(),
  requestedBy:    text("requested_by").notNull(),
  status:         text("status").notNull(),
  expiresAt:      timestamp("expires_at", { mode: "string" }),
  createdAt:      timestamp("created_at", { mode: "string" }).notNull(),
  updatedAt:      timestamp("updated_at", { mode: "string" }).notNull(),
  /** Phase 2: conversation that triggered this approval request, if any */
  conversationId: text("conversation_id"),
  /** Phase 2: handoff that provides context for this request, if any */
  handoffId:      text("handoff_id"),
});

export const approvalDecisionsTable = pgTable("approval_decisions", {
  id:         text("id").primaryKey(),
  requestId:  text("request_id").notNull().references(() => approvalRequestsTable.id, { onDelete: "cascade" }),
  decision:   text("decision").notNull(),
  decidedBy:  text("decided_by").notNull(),
  notes:      text("notes").notNull(),
  conditions: jsonb("conditions").$type<string[]>(),
  decidedAt:  timestamp("decided_at", { mode: "string" }).notNull(),
});

export type PermissionRow = typeof permissionsTable.$inferSelect;
export type ApprovalRequestRow = typeof approvalRequestsTable.$inferSelect;
export type ApprovalDecisionRow = typeof approvalDecisionsTable.$inferSelect;
