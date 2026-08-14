import { pgTable, text, jsonb, timestamp } from "drizzle-orm/pg-core";
import { projectsTable } from "./projects.js";

export const requirementsTable = pgTable("requirements", {
  id:                 text("id").primaryKey(),
  projectId:          text("project_id").notNull().references(() => projectsTable.id, { onDelete: "cascade" }),
  title:              text("title").notNull(),
  description:        text("description").notNull(),
  type:               text("type").notNull(),
  status:             text("status").notNull(),
  priority:           text("priority").notNull(),
  source:             text("source").notNull(),
  affectedSystems:    jsonb("affected_systems").$type<string[]>().notNull().default([]),
  relatedDecisions:   jsonb("related_decisions").$type<string[]>().notNull().default([]),
  implementationRefs: jsonb("implementation_refs").$type<string[]>().notNull().default([]),
  tests:              jsonb("tests").$type<string[]>().notNull().default([]),
  evidence:           jsonb("evidence").$type<string[]>().notNull().default([]),
  supersededBy:       text("superseded_by"),
  createdAt:          timestamp("created_at", { mode: "string" }).notNull(),
  updatedAt:          timestamp("updated_at", { mode: "string" }).notNull(),
});

export const requirementRevisionsTable = pgTable("requirement_revisions", {
  id:            text("id").primaryKey(),
  requirementId: text("requirement_id").notNull().references(() => requirementsTable.id, { onDelete: "cascade" }),
  snapshot:      jsonb("snapshot").notNull(),
  changedBy:     text("changed_by").notNull(),
  changeReason:  text("change_reason").notNull(),
  createdAt:     timestamp("created_at", { mode: "string" }).notNull(),
});

export type RequirementRow = typeof requirementsTable.$inferSelect;
export type RequirementRevisionRow = typeof requirementRevisionsTable.$inferSelect;
