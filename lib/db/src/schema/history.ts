import { pgTable, text, jsonb, timestamp } from "drizzle-orm/pg-core";
import { projectsTable } from "./projects.js";

export const changesTable = pgTable("changes", {
  id:             text("id").primaryKey(),
  projectId:      text("project_id").notNull().references(() => projectsTable.id, { onDelete: "cascade" }),
  category:       text("category").notNull(),
  subjectKind:    text("subject_kind").notNull(),
  subjectId:      text("subject_id").notNull(),
  beforeSnapshot: jsonb("before_snapshot"),
  afterSnapshot:  jsonb("after_snapshot"),
  summary:        text("summary").notNull(),
  initiatedBy:    text("initiated_by").notNull(),
  workOrderId:    text("work_order_id"),
  commitId:       text("commit_id"),
  occurredAt:     timestamp("occurred_at", { mode: "string" }).notNull(),
});

export const commitsTable = pgTable("commits", {
  id:              text("id").primaryKey(),
  projectId:       text("project_id").notNull().references(() => projectsTable.id, { onDelete: "cascade" }),
  sha:             text("sha").notNull(),
  message:         text("message").notNull(),
  author:          text("author").notNull(),
  branch:          text("branch").notNull(),
  changeIds:       jsonb("change_ids").$type<string[]>().notNull().default([]),
  touchedEntities: jsonb("touched_entities").notNull().default([]),
  committedAt:     timestamp("committed_at", { mode: "string" }).notNull(),
  source:          text("source").notNull(),
});

export type ChangeRow = typeof changesTable.$inferSelect;
export type CommitRow = typeof commitsTable.$inferSelect;
