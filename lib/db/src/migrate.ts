/**
 * Programmatic migration runner for the Game Dev schema.
 *
 * Usage:
 *   pnpm --filter @workspace/db run migrate
 *
 * Works correctly in two situations:
 *
 *   1. Empty database — applies migration 0000 (creates all 20 tables).
 *   2. Schema already present via `drizzle-kit push` — the schema exists but
 *      Drizzle's migration journal (drizzle.__drizzle_migrations) does not.
 *      The runner detects this, computes the correct SHA-256 hash of the
 *      initial migration SQL, seeds the journal, then calls migrate() normally
 *      (which becomes a no-op for already-applied entries and applies any
 *      future migrations correctly).
 *
 * This makes the migrate script idempotent and CI-safe regardless of how the
 * schema was first provisioned.
 */

import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { sql } from "drizzle-orm";
import pg from "pg";
import path from "path";
import { fileURLToPath } from "url";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const { Pool } = pg;

if (!process.env["DATABASE_URL"]) {
  console.error("DATABASE_URL must be set before running migrations.");
  process.exit(1);
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsFolder = path.resolve(__dirname, "../drizzle");

/** File that contains the initial migration SQL. */
const INITIAL_MIGRATION_SQL = path.join(
  migrationsFolder,
  "0000_melted_ricochet.sql",
);

/** When `drizzle-kit generate` ran (from the journal entry). */
const INITIAL_MIGRATION_FOLDER_MILLIS = 1786749860610;

/** Drizzle stores migrations in a dedicated schema, not public. */
const MIGRATIONS_SCHEMA = "drizzle";
const MIGRATIONS_TABLE = "__drizzle_migrations";

const pool = new Pool({ connectionString: process.env["DATABASE_URL"] });
const db = drizzle(pool);

async function tableExistsInSchema(schema: string, tableName: string): Promise<boolean> {
  const result = await db.execute(sql`
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = ${schema} AND table_name = ${tableName}
    LIMIT 1
  `);
  return result.rows.length > 0;
}

async function schemaExists(schemaName: string): Promise<boolean> {
  const result = await db.execute(sql`
    SELECT 1 FROM information_schema.schemata
    WHERE schema_name = ${schemaName}
    LIMIT 1
  `);
  return result.rows.length > 0;
}

async function publicTableExists(tableName: string): Promise<boolean> {
  return tableExistsInSchema("public", tableName);
}

async function seedJournalIfNeeded(): Promise<void> {
  // Check if the journal table exists and already has entries.
  const dSchema = await schemaExists(MIGRATIONS_SCHEMA);
  const journalTableExists = dSchema && await tableExistsInSchema(MIGRATIONS_SCHEMA, MIGRATIONS_TABLE);

  if (journalTableExists) {
    // Journal exists — check if it has at least one entry. If it does, migrate()
    // will compare hashes and skip already-applied migrations. If it's empty,
    // we still need to seed it (can happen if a previous seeding was incomplete).
    const result = await db.execute(sql`
      SELECT COUNT(*) as cnt FROM drizzle.__drizzle_migrations
    `);
    const count = Number((result.rows[0] as { cnt: string }).cnt);
    if (count > 0) return; // Already seeded — nothing to do.
  }

  // Check if schema was already applied via push (tables exist in public).
  const schemaAlreadyApplied = await publicTableExists("projects");
  if (!schemaAlreadyApplied) return; // Empty DB — let migrate() handle it.

  console.log(
    "  Detected schema applied via push — seeding migration journal.",
  );

  // Compute the exact SHA-256 hash that Drizzle's migrator expects.
  const migrationSql = readFileSync(INITIAL_MIGRATION_SQL, "utf8");
  const hash = createHash("sha256").update(migrationSql).digest("hex");

  // Create the drizzle schema and journal table (matching Drizzle's exact DDL).
  await db.execute(sql`CREATE SCHEMA IF NOT EXISTS drizzle`);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS drizzle.__drizzle_migrations (
      id         SERIAL PRIMARY KEY,
      hash       text NOT NULL,
      created_at BIGINT
    )
  `);

  // Insert the sentinel row so migrate() treats migration 0000 as already done.
  await db.execute(sql`
    INSERT INTO drizzle.__drizzle_migrations (hash, created_at)
    VALUES (${hash}, ${INITIAL_MIGRATION_FOLDER_MILLIS})
    ON CONFLICT DO NOTHING
  `);

  console.log(`  Seeded journal with hash ${hash.slice(0, 16)}… — migration 0000 marked as applied.`);
}

console.log("Running migrations from:", migrationsFolder);

try {
  await seedJournalIfNeeded();
  await migrate(db, { migrationsFolder });
  console.log("✓ Migrations applied successfully.");
} catch (err) {
  console.error("✗ Migration failed:", err);
  process.exit(1);
} finally {
  await pool.end();
}
