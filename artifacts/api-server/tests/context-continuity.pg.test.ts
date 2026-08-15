/**
 * Context Continuity — PostgreSQL Drizzle integration tests.
 *
 * Skipped cleanly when DATABASE_URL is absent.
 * Tests DrizzleConversationRepository and DrizzleWorkHandoffRepository.
 */

import { describe, it, expect, beforeAll, afterAll } from "vitest";

const HAS_DB = Boolean(process.env["DATABASE_URL"]);
const RUN_ID = `cc-pg-${Date.now()}`;

let store: import("@workspace/game-dev-core").ProjectIntelligenceStore;
const createdProjectIds: string[] = [];
const createdConvIds:    string[] = [];
const createdHandoffIds: string[] = [];

describe.skipIf(!HAS_DB)("Context Continuity — PostgreSQL Drizzle integration", () => {
  beforeAll(async () => {
    const { createDrizzleStore } = await import(
      "../src/infrastructure/db/store.js"
    );
    store = createDrizzleStore();
  });

  afterAll(async () => {
    const { db } = await import("@workspace/db");
    const { conversationsTable, workHandoffsTable, projectsTable } = await import("@workspace/db/schema");
    const { inArray, eq } = await import("drizzle-orm");

    if (createdHandoffIds.length) {
      await db.delete(workHandoffsTable).where(inArray(workHandoffsTable.id, createdHandoffIds));
    }
    if (createdConvIds.length) {
      await db.delete(conversationsTable).where(inArray(conversationsTable.id, createdConvIds));
    }
    for (const pid of createdProjectIds) {
      await db.delete(projectsTable).where(eq(projectsTable.id, pid));
    }
  });

  async function makeProject() {
    const p = await store.projects.create({
      name:        `CC PG Test ${RUN_ID}`,
      description: "PG test project",
      status:      "active",
      engine:      "godot",
      visibility:  "private",
    });
    createdProjectIds.push(p.id);
    return p;
  }

  // ── Conversation tests ───────────────────────────────────────────────────

  it("creates a conversation and reads it back", async () => {
    const p = await makeProject();
    const conv = await store.conversations.create({
      projectId:           p.id,
      agentRole:           "architect",
      title:               "Design session",
      objective:           "Design save system",
      workOrderIds:        [],
      touchedEntities:     [],
      promotedEntityIds:   [],
      tokenCount:          0,
      tokenThreshold:      100_000,
      warningThreshold:    0.8,
      compactionThreshold: 0.9,
      status:              "active",
    });
    createdConvIds.push(conv.id);
    expect(conv.id).toBeDefined();
    expect(conv.agentRole).toBe("architect");
    expect(conv.status).toBe("active");

    const fetched = await store.conversations.findById(conv.id);
    expect(fetched?.id).toBe(conv.id);
  });

  it("updates conversation status", async () => {
    const p = await makeProject();
    const conv = await store.conversations.create({
      projectId: p.id, agentRole: "engineer",
      title: "T", objective: "O",
      workOrderIds: [], touchedEntities: [], promotedEntityIds: [],
      tokenCount: 0, tokenThreshold: 100_000,
      warningThreshold: 0.8, compactionThreshold: 0.9,
      status: "active",
    });
    createdConvIds.push(conv.id);
    const updated = await store.conversations.update(conv.id, { status: "completed" });
    expect(updated.status).toBe("completed");
    const fetched = await store.conversations.findById(conv.id);
    expect(fetched?.status).toBe("completed");
  });

  it("updates tokenCount and touchedEntities", async () => {
    const p = await makeProject();
    const conv = await store.conversations.create({
      projectId: p.id, agentRole: "engineer",
      title: "T", objective: "O",
      workOrderIds: [], touchedEntities: [], promotedEntityIds: [],
      tokenCount: 0, tokenThreshold: 100_000,
      warningThreshold: 0.8, compactionThreshold: 0.9,
      status: "active",
    });
    createdConvIds.push(conv.id);
    const updated = await store.conversations.update(conv.id, {
      tokenCount:      5_000,
      touchedEntities: [{ kind: "requirement", id: "req-1", label: "Test" }],
    });
    expect(updated.tokenCount).toBe(5_000);
    expect(updated.touchedEntities.length).toBe(1);
    expect(updated.touchedEntities[0]?.kind).toBe("requirement");
  });

  it("findByProject filters by status", async () => {
    const p = await makeProject();
    const c1 = await store.conversations.create({
      projectId: p.id, agentRole: "engineer", title: "Active", objective: "O",
      workOrderIds: [], touchedEntities: [], promotedEntityIds: [],
      tokenCount: 0, tokenThreshold: 100_000,
      warningThreshold: 0.8, compactionThreshold: 0.9, status: "active",
    });
    const c2 = await store.conversations.create({
      projectId: p.id, agentRole: "engineer", title: "Done", objective: "O",
      workOrderIds: [], touchedEntities: [], promotedEntityIds: [],
      tokenCount: 0, tokenThreshold: 100_000,
      warningThreshold: 0.8, compactionThreshold: 0.9, status: "completed",
    });
    createdConvIds.push(c1.id, c2.id);

    const active = await store.conversations.findByProject(p.id, { status: "active" });
    expect(active.every((c) => c.status === "active")).toBe(true);
    expect(active.some((c) => c.id === c1.id)).toBe(true);
    expect(active.some((c) => c.id === c2.id)).toBe(false);
  });

  it("lineage walks parentConversationId chain", async () => {
    const p = await makeProject();
    const makeConv = (title: string, parentConversationId?: string) =>
      store.conversations.create({
        projectId: p.id, agentRole: "engineer", title, objective: "O",
        workOrderIds: [], touchedEntities: [], promotedEntityIds: [],
        tokenCount: 0, tokenThreshold: 100_000,
        warningThreshold: 0.8, compactionThreshold: 0.9, status: "active",
        parentConversationId,
      });
    const parent = await makeConv("Parent");
    const child  = await makeConv("Child", parent.id);
    createdConvIds.push(parent.id, child.id);

    const lineage = await store.conversations.lineage(child.id);
    expect(lineage.length).toBe(2);
    expect(lineage[0]!.id).toBe(parent.id);
    expect(lineage[1]!.id).toBe(child.id);
  });

  // ── WorkHandoff tests ────────────────────────────────────────────────────

  it("creates a work handoff and reads it back", async () => {
    const p    = await makeProject();
    const conv = await store.conversations.create({
      projectId: p.id, agentRole: "engineer", title: "T", objective: "O",
      workOrderIds: [], touchedEntities: [], promotedEntityIds: [],
      tokenCount: 0, tokenThreshold: 100_000,
      warningThreshold: 0.8, compactionThreshold: 0.9, status: "active",
    });
    createdConvIds.push(conv.id);

    const handoff = await store.handoffs.create({
      projectId:             p.id,
      sourceConversationId:  conv.id,
      currentObjective:      "Build feature X",
      workCompleted:         "Data model done",
      workRemaining:         "API endpoints",
      importantContext:      "Auth token",
      recommendedNextAction: "Read docs",
      requirementIds:        [],
      decisionIds:           [],
      taskIds:               [],
      workOrderIds:          [],
      changeIds:             [],
      touchedFiles:          [],
      testResults:           [],
      errors:                [],
      openQuestions:         [],
      constraints:           [],
      preservedEntityIds:    [],
      pendingPromotions:     [],
      compactionSummary:     "Data model done",
      autoCompacted:         false,
      status:                "ready",
    });
    createdHandoffIds.push(handoff.id);

    expect(handoff.id).toBeDefined();
    expect(handoff.status).toBe("ready");

    const fetched = await store.handoffs.findById(handoff.id);
    expect(fetched?.id).toBe(handoff.id);
    expect(fetched?.sourceConversationId).toBe(conv.id);
  });

  it("consume marks handoff as consumed", async () => {
    const p    = await makeProject();
    const conv = await store.conversations.create({
      projectId: p.id, agentRole: "engineer", title: "T", objective: "O",
      workOrderIds: [], touchedEntities: [], promotedEntityIds: [],
      tokenCount: 0, tokenThreshold: 100_000,
      warningThreshold: 0.8, compactionThreshold: 0.9, status: "active",
    });
    createdConvIds.push(conv.id);

    const handoff = await store.handoffs.create({
      projectId: p.id, sourceConversationId: conv.id,
      currentObjective: "X", workCompleted: "Y", workRemaining: "Z",
      importantContext: "C", recommendedNextAction: "R",
      requirementIds: [], decisionIds: [], taskIds: [], workOrderIds: [],
      changeIds: [], touchedFiles: [], testResults: [], errors: [],
      openQuestions: [], constraints: [], preservedEntityIds: [],
      pendingPromotions: [], compactionSummary: "Y", autoCompacted: false, status: "ready",
    });
    createdHandoffIds.push(handoff.id);

    const consumed = await store.handoffs.consume(handoff.id, "new-conv-id");
    expect(consumed.status).toBe("consumed");
    const fetched = await store.handoffs.findById(handoff.id);
    expect(fetched?.status).toBe("consumed");
  });

  it("findByProject filters handoffs by status", async () => {
    const p    = await makeProject();
    const conv = await store.conversations.create({
      projectId: p.id, agentRole: "engineer", title: "T", objective: "O",
      workOrderIds: [], touchedEntities: [], promotedEntityIds: [],
      tokenCount: 0, tokenThreshold: 100_000,
      warningThreshold: 0.8, compactionThreshold: 0.9, status: "active",
    });
    createdConvIds.push(conv.id);

    const makeHandoff = (status: string) => store.handoffs.create({
      projectId: p.id, sourceConversationId: conv.id,
      currentObjective: "X", workCompleted: "Y", workRemaining: "Z",
      importantContext: "C", recommendedNextAction: "R",
      requirementIds: [], decisionIds: [], taskIds: [], workOrderIds: [],
      changeIds: [], touchedFiles: [], testResults: [], errors: [],
      openQuestions: [], constraints: [], preservedEntityIds: [],
      pendingPromotions: [], compactionSummary: "Y", autoCompacted: false,
      status: status as any,
    });

    const h1 = await makeHandoff("ready");
    const h2 = await makeHandoff("consumed");
    createdHandoffIds.push(h1.id, h2.id);

    const ready = await store.handoffs.findByProject(p.id, { status: "ready" });
    expect(ready.some((h) => h.id === h1.id)).toBe(true);
    expect(ready.some((h) => h.id === h2.id)).toBe(false);
  });
});
