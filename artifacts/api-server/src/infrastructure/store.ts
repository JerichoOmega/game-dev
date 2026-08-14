/**
 * Store factory — selects DrizzleStore (production) or InMemoryStore (dev/test).
 *
 * If DATABASE_URL is present, loads DrizzleStore via dynamic import so the
 * db package (which throws on missing DATABASE_URL) is never imported unless
 * a real database is available.
 *
 * If DATABASE_URL is absent, falls back to the in-memory store so the server
 * can still run in development or test mode without a database.
 */

import type { ProjectIntelligenceStore } from "@workspace/game-dev-core";
import { createInMemoryStore } from "./db/in-memory/index.js";

let _store: ProjectIntelligenceStore | null = null;

export async function initStore(): Promise<ProjectIntelligenceStore> {
  if (_store) return _store;

  if (process.env["DATABASE_URL"]) {
    // Dynamic import so that @workspace/db is only evaluated when DATABASE_URL exists.
    const { createDrizzleStore } = await import("./db/store.js");
    _store = createDrizzleStore();
  } else {
    _store = createInMemoryStore();
  }

  return _store;
}

/** Synchronous accessor — must call initStore() first on startup. */
export function getStore(): ProjectIntelligenceStore {
  if (!_store) {
    throw new Error("Store not initialized. Call initStore() before getStore().");
  }
  return _store;
}
