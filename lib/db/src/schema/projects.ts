import { pgTable, text, jsonb, timestamp } from "drizzle-orm/pg-core";

export const projectsTable = pgTable("projects", {
  id:             text("id").primaryKey(),
  name:           text("name").notNull(),
  description:    text("description").notNull(),
  status:         text("status").notNull(),
  engine:         text("engine").notNull(),
  visibility:     text("visibility").notNull(),
  repositoryPath: text("repository_path"),
  repositoryUrl:  text("repository_url"),
  defaultBranch:  text("default_branch"),
  createdAt:      timestamp("created_at", { mode: "string" }).notNull(),
  updatedAt:      timestamp("updated_at", { mode: "string" }).notNull(),
});

export const projectSettingsTable = pgTable("project_settings", {
  projectId:       text("project_id").primaryKey().references(() => projectsTable.id, { onDelete: "cascade" }),
  version:         text("version").notNull(),
  engineVersion:   text("engine_version"),
  targetPlatforms: jsonb("target_platforms").$type<string[]>().notNull().default([]),
  languages:       jsonb("languages").$type<string[]>().notNull().default([]),
  metadata:        jsonb("metadata").$type<Record<string, string>>().notNull().default({}),
});

export type ProjectRow = typeof projectsTable.$inferSelect;
export type ProjectSettingsRow = typeof projectSettingsTable.$inferSelect;
