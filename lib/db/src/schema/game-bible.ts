import { pgTable, text, jsonb, timestamp, boolean, primaryKey } from "drizzle-orm/pg-core";
import { projectsTable } from "./projects.js";

export const gameBibleSectionsTable = pgTable("game_bible_sections", {
  projectId:       text("project_id").notNull().references(() => projectsTable.id, { onDelete: "cascade" }),
  type:            text("type").notNull(),
  title:           text("title").notNull(),
  content:         text("content").notNull(),
  sourceEntityIds: jsonb("source_entity_ids").$type<string[]>().notNull().default([]),
  generatedAt:     timestamp("generated_at", { mode: "string" }).notNull(),
  generatedBy:     text("generated_by").notNull(),
  stale:           boolean("stale").notNull().default(false),
}, (t) => [primaryKey({ columns: [t.projectId, t.type] })]);

export type GameBibleSectionRow = typeof gameBibleSectionsTable.$inferSelect;
