import { pgTable, text, jsonb, timestamp } from "drizzle-orm/pg-core";
import { projectsTable } from "./projects.js";

export const decisionsTable = pgTable("decisions", {
  id:                  text("id").primaryKey(),
  projectId:           text("project_id").notNull().references(() => projectsTable.id, { onDelete: "cascade" }),
  title:               text("title").notNull(),
  context:             text("context").notNull(),
  rationale:           text("rationale").notNull(),
  alternatives:        jsonb("alternatives").$type<string[]>(),
  consequences:        text("consequences"),
  category:            text("category").notNull(),
  status:              text("status").notNull(),
  riskLevel:           text("risk_level").notNull(),
  source:              text("source").notNull(),
  approval:            jsonb("approval"),
  affectedSystems:     jsonb("affected_systems").$type<string[]>().notNull().default([]),
  relatedRequirements: jsonb("related_requirements").$type<string[]>().notNull().default([]),
  supersedes:          jsonb("supersedes").$type<string[]>().notNull().default([]),
  supersededBy:        text("superseded_by"),
  createdAt:           timestamp("created_at", { mode: "string" }).notNull(),
  updatedAt:           timestamp("updated_at", { mode: "string" }).notNull(),
});

export const decisionRevisionsTable = pgTable("decision_revisions", {
  id:           text("id").primaryKey(),
  decisionId:   text("decision_id").notNull().references(() => decisionsTable.id, { onDelete: "cascade" }),
  snapshot:     jsonb("snapshot").notNull(),
  changedBy:    text("changed_by").notNull(),
  changeReason: text("change_reason").notNull(),
  createdAt:    timestamp("created_at", { mode: "string" }).notNull(),
});

export type DecisionRow = typeof decisionsTable.$inferSelect;
export type DecisionRevisionRow = typeof decisionRevisionsTable.$inferSelect;
