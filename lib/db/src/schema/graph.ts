import { pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { projectsTable } from "./projects.js";

export const relationshipsTable = pgTable("relationships", {
  id:        text("id").primaryKey(),
  projectId: text("project_id").notNull().references(() => projectsTable.id, { onDelete: "cascade" }),
  fromKind:  text("from_kind").notNull(),
  fromId:    text("from_id").notNull(),
  fromLabel: text("from_label"),
  type:      text("type").notNull(),
  toKind:    text("to_kind").notNull(),
  toId:      text("to_id").notNull(),
  toLabel:   text("to_label"),
  notes:     text("notes"),
  createdBy: text("created_by").notNull(),
  createdAt: timestamp("created_at", { mode: "string" }).notNull(),
});

export type RelationshipRow = typeof relationshipsTable.$inferSelect;
