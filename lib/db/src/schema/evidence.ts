import { pgTable, text, jsonb, timestamp, boolean, integer } from "drizzle-orm/pg-core";
import { projectsTable } from "./projects.js";

export const evidenceTable = pgTable("evidence", {
  id:               text("id").primaryKey(),
  projectId:        text("project_id").notNull().references(() => projectsTable.id, { onDelete: "cascade" }),
  type:             text("type").notNull(),
  status:           text("status").notNull(),
  title:            text("title").notNull(),
  description:      text("description").notNull(),
  artifactPath:     text("artifact_path"),
  artifactUrl:      text("artifact_url"),
  producedBy:       text("produced_by").notNull(),
  capturedAt:       timestamp("captured_at", { mode: "string" }).notNull(),
  humanVerified:    boolean("human_verified").notNull().default(false),
  humanVerifiedBy:  text("human_verified_by"),
  humanVerifiedAt:  timestamp("human_verified_at", { mode: "string" }),
  notes:            text("notes"),
  // test_run specific extra fields
  suiteName:        text("suite_name"),
  totalTests:       integer("total_tests"),
  passed:           integer("passed"),
  failed:           integer("failed"),
  skipped:          integer("skipped"),
  createdAt:        timestamp("created_at", { mode: "string" }).notNull(),
  updatedAt:        timestamp("updated_at", { mode: "string" }).notNull(),
});

export const testCaseResultsTable = pgTable("test_case_results", {
  id:         text("id").primaryKey(),
  evidenceId: text("evidence_id").notNull().references(() => evidenceTable.id, { onDelete: "cascade" }),
  name:       text("name").notNull(),
  outcome:    text("outcome").notNull(),
  durationMs: integer("duration_ms"),
  message:    text("message"),
});

export type EvidenceRow = typeof evidenceTable.$inferSelect;
export type TestCaseResultRow = typeof testCaseResultsTable.$inferSelect;
