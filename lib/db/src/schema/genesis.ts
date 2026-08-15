import { pgTable, text, jsonb, timestamp, boolean } from "drizzle-orm/pg-core";
import { projectsTable } from "./projects.js";

export const genesisSessionsTable = pgTable("genesis_sessions", {
  id:             text("id").primaryKey(),
  status:         text("status").notNull(),
  /** GameTypeClassification | null */
  classification: jsonb("classification"),
  /** GenesisUnderstanding | null — updated as user edits drafts */
  understanding:  jsonb("understanding"),
  /** Set only after a successful commit */
  projectId:      text("project_id").references(() => projectsTable.id, { onDelete: "set null" }),
  createdAt:      timestamp("created_at", { mode: "string" }).notNull(),
  updatedAt:      timestamp("updated_at", { mode: "string" }).notNull(),
});

export const genesisAnswersTable = pgTable("genesis_answers", {
  id:         text("id").primaryKey(),
  sessionId:  text("session_id")
    .notNull()
    .references(() => genesisSessionsTable.id, { onDelete: "cascade" }),
  questionId: text("question_id").notNull(),
  /** Snapshot of the question text at the time the answer was recorded */
  question:   text("question").notNull(),
  answer:     text("answer").notNull(),
  skipped:    boolean("skipped").notNull().default(false),
  answeredAt: timestamp("answered_at", { mode: "string" }).notNull(),
});

export type GenesisSessionRow = typeof genesisSessionsTable.$inferSelect;
export type GenesisAnswerRow  = typeof genesisAnswersTable.$inferSelect;
