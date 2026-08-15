/**
 * Genesis — PostgreSQL Drizzle integration tests.
 *
 * Skipped cleanly when DATABASE_URL is absent.
 * Tests DrizzleGenesisSessionRepository against a real DB.
 */

import { describe, it, expect, beforeAll, afterAll } from "vitest";

const HAS_DB = Boolean(process.env["DATABASE_URL"]);
const RUN_ID = `genesis-pg-${Date.now()}`;

let store: import("@workspace/game-dev-core").ProjectIntelligenceStore;
const sessionIds: string[] = [];

describe.skipIf(!HAS_DB)("Genesis — PostgreSQL Drizzle integration", () => {
  beforeAll(async () => {
    const { createDrizzleStore } = await import(
      "../src/infrastructure/db/store.js"
    );
    store = createDrizzleStore();
  });

  afterAll(async () => {
    if (!sessionIds.length) return;
    const { db } = await import("@workspace/db");
    const { genesisAnswersTable, genesisSessionsTable } = await import("@workspace/db/schema");
    const { inArray } = await import("drizzle-orm");
    await db.delete(genesisAnswersTable).where(
      inArray(genesisAnswersTable.sessionId, sessionIds),
    );
    await db.delete(genesisSessionsTable).where(
      inArray(genesisSessionsTable.id, sessionIds),
    );
  });

  it("creates a genesis session and reads it back", async () => {
    const session = await store.genesis.create({
      status: "gathering",
    });
    sessionIds.push(session.id);
    expect(session.id).toBeDefined();
    expect(session.status).toBe("gathering");

    const fetched = await store.genesis.findById(session.id);
    expect(fetched).not.toBeNull();
    expect(fetched?.id).toBe(session.id);
  });

  it("addAnswer persists an answer and is reflected in answersForSession", async () => {
    const session = await store.genesis.create({ status: "gathering" });
    sessionIds.push(session.id);
    await store.genesis.addAnswer(session.id, {
      sessionId:  session.id,
      questionId: "core_fantasy",
      question:   "What is the core fantasy?",
      answer:     "Be a deep-sea diver",
      skipped:    false,
      answeredAt: new Date().toISOString(),
    });
    const answers = await store.genesis.answersForSession(session.id);
    expect(answers.length).toBe(1);
    expect(answers[0]?.questionId).toBe("core_fantasy");
    expect(answers[0]?.answer).toBe("Be a deep-sea diver");
    expect(answers[0]?.question).toBe("What is the core fantasy?");
  });

  it("updateStatus persists status change", async () => {
    const session = await store.genesis.create({ status: "gathering" });
    sessionIds.push(session.id);
    const updated = await store.genesis.updateStatus(session.id, "classifying");
    expect(updated.status).toBe("classifying");
    const fetched = await store.genesis.findById(session.id);
    expect(fetched?.status).toBe("classifying");
  });

  it("updateClassification persists classification JSONB", async () => {
    const session = await store.genesis.create({ status: "gathering" });
    sessionIds.push(session.id);
    const classification = {
      primaryGenre:    "action-adventure",
      subGenres:       ["roguelite"],
      mechanicsFamily: "action",
      perspectiveType: "third-person",
      confidence:      0.85,
    } as any;
    await store.genesis.updateClassification(session.id, classification);
    const fetched = await store.genesis.findById(session.id);
    expect(fetched?.gameTypeClassification?.primaryGenre).toBe("action-adventure");
  });

  it("updateUnderstanding persists understanding JSONB", async () => {
    const session = await store.genesis.create({ status: "gathering" });
    sessionIds.push(session.id);
    const understanding = {
      coreFantasy:       "Explore alien oceans",
      coreGameplayLoop:  "Dive → collect → surface",
      genre:             { primaryGenre: "action-adventure", subGenres: [] } as any,
      platform:          ["pc"],
      engineSelection:   { engine: "godot" } as any,
      draftRequirements: [],
      draftDecisions:    [],
      openQuestions:     [],
    } as any;
    await store.genesis.updateUnderstanding(session.id, understanding);
    const fetched = await store.genesis.findById(session.id);
    expect(fetched?.understanding?.coreFantasy).toBe("Explore alien oceans");
  });

  it("findActive excludes committed and abandoned sessions", async () => {
    const active    = await store.genesis.create({ status: "gathering" });
    const committed = await store.genesis.create({ status: "committed" });
    const abandoned = await store.genesis.create({ status: "abandoned" });
    sessionIds.push(active.id, committed.id, abandoned.id);

    const activeSessions = await store.genesis.findActive();
    const ids = activeSessions.map((s) => s.id);
    expect(ids).toContain(active.id);
    expect(ids).not.toContain(committed.id);
    expect(ids).not.toContain(abandoned.id);
  });
});
