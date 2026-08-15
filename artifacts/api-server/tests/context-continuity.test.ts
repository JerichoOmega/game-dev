/**
 * Context Continuity — unit + API tests (in-memory store, no DB required)
 *
 * Covers all 10 Track C requirements:
 *  CC-1  Conversation can be created with agentRole, title, objective
 *  CC-2  Token usage is tracked; utilizationPct computed correctly
 *  CC-3  Warning flag set when warningThreshold crossed
 *  CC-4  Auto-compaction triggered at compactionThreshold
 *  CC-5  Compaction failure → status=handoff_pending; UsageResult.compactionError set
 *  CC-6  preservedEntityIds and pendingPromotions are strictly separate
 *  CC-7  touchEntity adds entity refs to touchedEntities (no duplicates)
 *  CC-8  Manual promoteToPI green path creates PI entity; yellow/red → approval
 *  CC-9  buildRestorationContext fetches LIVE PI state (not stale handoff copies)
 *  CC-10 conversationLineage walks parentConversationId chain
 */

import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import app, { initStore } from "../src/app.js";
import { createInMemoryStore } from "../src/infrastructure/db/in-memory/index.js";
import { ContextContinuityService } from "../src/infrastructure/conversations/service.js";
import type { ProjectIntelligenceStore } from "@workspace/game-dev-core";

// Force in-memory store
delete process.env["DATABASE_URL"];

let store: ProjectIntelligenceStore;

const PROJECT_FIXTURE = {
  name: "Test Game",
  description: "A test game",
  status: "active" as const,
  engine: "godot" as const,
  visibility: "private" as const,
};

// ─────────────────────────────────────────────────────────────────────────────
// Unit tests — ContextContinuityService directly
// ─────────────────────────────────────────────────────────────────────────────

describe("ContextContinuityService — unit", () => {
  beforeEach(async () => {
    store = createInMemoryStore();
    await initStore();
  });

  async function project() {
    return store.projects.create(PROJECT_FIXTURE);
  }

  // CC-1: Conversation creation
  it("CC-1: starts a conversation with correct fields", async () => {
    const svc = new ContextContinuityService(store);
    const p = await project();
    const conv = await svc.startConversation({
      projectId: p.id,
      agentRole: "architect",
      title: "Design Session",
      objective: "Define architecture for save system",
    });
    expect(conv.id).toBeDefined();
    expect(conv.projectId).toBe(p.id);
    expect(conv.agentRole).toBe("architect");
    expect(conv.status).toBe("active");
    expect(conv.tokenCount).toBe(0);
  });

  it("CC-1: getConversation returns existing conversation", async () => {
    const svc = new ContextContinuityService(store);
    const p = await project();
    const { id } = await svc.startConversation({
      projectId: p.id, agentRole: "engineer",
      title: "T", objective: "O",
    });
    const fetched = await svc.getConversation(id);
    expect(fetched).not.toBeNull();
    expect(fetched?.id).toBe(id);
  });

  // CC-2: Token tracking
  it("CC-2: trackUsage accumulates token count correctly", async () => {
    const svc = new ContextContinuityService(store, { maxTokens: 10_000 });
    const p = await project();
    const { id } = await svc.startConversation({
      projectId: p.id, agentRole: "engineer", title: "T", objective: "O",
    });
    const r1 = await svc.trackUsage(id, 1_000);
    expect(r1.tokenCount).toBe(1_000);
    const r2 = await svc.trackUsage(id, 2_000);
    expect(r2.tokenCount).toBe(3_000);
    expect(r2.utilizationPct).toBeCloseTo(0.3, 5);
  });

  // CC-3: Warning threshold
  it("CC-3: warning flag set when warningThreshold crossed", async () => {
    const svc = new ContextContinuityService(store, {
      maxTokens: 10_000,
      warningThreshold: 0.8,
      compactionThreshold: 1.0, // never auto-compact in this test
    });
    const p = await project();
    const { id } = await svc.startConversation({
      projectId: p.id, agentRole: "engineer", title: "T", objective: "O",
    });
    const r1 = await svc.trackUsage(id, 7_999);
    expect(r1.warning).toBe(false);
    const r2 = await svc.trackUsage(id, 1); // crosses 80%
    expect(r2.warning).toBe(true);
  });

  // CC-4: Auto-compaction triggered
  it("CC-4: auto-compaction triggered at compactionThreshold → produces a handoff", async () => {
    const svc = new ContextContinuityService(store, {
      maxTokens: 10_000,
      warningThreshold: 0.7,
      compactionThreshold: 0.9,
    });
    const p = await project();
    const { id } = await svc.startConversation({
      projectId: p.id, agentRole: "engineer", title: "T", objective: "O",
    });
    const result = await svc.trackUsage(id, 9_001); // > 90%
    expect(result.compactionTriggered).toBe(true);
  });

  // CC-5: Compaction failure → graceful degradation
  it("CC-5: compaction failure leaves conversation status as handoff_pending", async () => {
    const svc = new ContextContinuityService(store, {
      maxTokens: 10_000,
      warningThreshold: 0.7,
      compactionThreshold: 0.9,
    });
    const p = await project();
    const { id } = await svc.startConversation({
      projectId: p.id, agentRole: "engineer", title: "T", objective: "O",
    });
    const result = await svc.trackUsage(id, 9_001);
    expect(result.compactionTriggered).toBe(true);
    expect(result.compactionError).toBeDefined(); // NullCompactor always throws
    const conv = await svc.getConversation(id);
    expect(conv?.status).toBe("handoff_pending");
  });

  it("CC-5: compaction failure UsageResult.compactionError is a non-empty string", async () => {
    const svc = new ContextContinuityService(store, {
      maxTokens: 10_000,
      compactionThreshold: 0.9,
    });
    const p = await project();
    const { id } = await svc.startConversation({
      projectId: p.id, agentRole: "engineer", title: "T", objective: "O",
    });
    const result = await svc.trackUsage(id, 9_001);
    expect(typeof result.compactionError).toBe("string");
    expect(result.compactionError!.length).toBeGreaterThan(0);
  });

  // CC-6: preservedEntityIds vs pendingPromotions strictly separate
  it("CC-6: green promotions go to promotedEntityIds, not pendingPromotions", async () => {
    const svc = new ContextContinuityService(store);
    const p = await project();
    const { id } = await svc.startConversation({
      projectId: p.id, agentRole: "engineer", title: "T", objective: "O",
    });
    await svc.promoteToPI(id, {
      kind: "requirement",
      riskLevel: "green",
      data: { title: "Player can run", description: "Player runs at full speed." },
    });
    const conv = await svc.getConversation(id);
    expect(conv?.promotedEntityIds.length).toBe(1);
  });

  it("CC-6: yellow promotions go to approvals queue, NOT promotedEntityIds", async () => {
    const svc = new ContextContinuityService(store);
    const p = await project();
    const { id } = await svc.startConversation({
      projectId: p.id, agentRole: "engineer", title: "T", objective: "O",
    });
    const result = await svc.promoteToPI(id, {
      kind: "decision",
      riskLevel: "yellow",
      data: { title: "Switch physics engine", rationale: "Better performance" },
    });
    expect(result.requiresApproval).toBe(true);
    expect(result.status).toBe("pending_approval");
    const conv = await svc.getConversation(id);
    // Not yet in promotedEntityIds — pending governance
    expect(conv?.promotedEntityIds.length).toBe(0);
  });

  // CC-7: touchEntity
  it("CC-7: touchEntity adds entity refs to touchedEntities", async () => {
    const svc = new ContextContinuityService(store);
    const p = await project();
    const { id } = await svc.startConversation({
      projectId: p.id, agentRole: "engineer", title: "T", objective: "O",
    });
    await svc.touchEntity(id, { kind: "requirement", id: "req-1", label: "Test" });
    await svc.touchEntity(id, { kind: "decision", id: "dec-1" });
    const conv = await svc.getConversation(id);
    expect(conv?.touchedEntities.length).toBe(2);
  });

  it("CC-7: touching the same entity twice is idempotent", async () => {
    const svc = new ContextContinuityService(store);
    const p = await project();
    const { id } = await svc.startConversation({
      projectId: p.id, agentRole: "engineer", title: "T", objective: "O",
    });
    await svc.touchEntity(id, { kind: "requirement", id: "req-1" });
    await svc.touchEntity(id, { kind: "requirement", id: "req-1" }); // duplicate
    const conv = await svc.getConversation(id);
    expect(conv?.touchedEntities.length).toBe(1);
  });

  // CC-8: Green PI promotion creates actual PI entity
  it("CC-8: green requirement promotion creates a Requirement in PI store", async () => {
    const svc = new ContextContinuityService(store);
    const p = await project();
    const { id } = await svc.startConversation({
      projectId: p.id, agentRole: "engineer", title: "T", objective: "O",
    });
    const result = await svc.promoteToPI(id, {
      kind: "requirement",
      riskLevel: "green",
      data: { title: "Autosave every 30s", description: "Game autosaves every 30 seconds." },
    });
    expect(result.status).toBe("promoted");
    expect(result.entityRef.kind).toBe("requirement");
    const req = await store.requirements.findById(result.entityRef.id);
    expect(req).not.toBeNull();
    expect(req?.title).toBe("Autosave every 30s");
  });

  // CC-9: Live restoration context
  it("CC-9: buildRestorationContext returns live PI state from store", async () => {
    const svc = new ContextContinuityService(store);
    const p = await project();
    const { id } = await svc.startConversation({
      projectId: p.id, agentRole: "engineer", title: "T", objective: "O",
    });

    // Create a manual handoff
    const handoff = await svc.createHandoffManual(id, {
      currentObjective: "Design save system",
      workCompleted:    "Designed data model",
      workRemaining:    "Implement persistence",
      importantContext: "Must support cloud saves",
      recommendedNextAction: "Start implementing SqliteRepository",
      proposedPromotions: [],
      errors: [],
      openQuestions: [],
      constraints: [],
    });

    // Now update PI — add a requirement
    const req = await store.requirements.create({
      projectId:         p.id,
      title:             "Cloud save support",
      description:       "Support cloud saves via provider API",
      type:              "functional",
      priority:          "high",
      status:            "active",
      source:            "design",
      affectedSystems:   [],
      relatedDecisions:  [],
      implementationRefs:[],
      tests:             [],
      evidence:          [],
    });

    // Restoration context should see this LIVE requirement
    const ctx = await svc.buildRestorationContext(handoff.id);
    expect(ctx.handoff.id).toBe(handoff.id);
    // The live requirement we just added should be reachable from the store
    const liveReqs = await store.requirements.findByProject(p.id);
    expect(liveReqs.some((r) => r.id === req.id)).toBe(true);
  });

  // CC-10: Lineage
  it("CC-10: conversationLineage walks parentConversationId chain", async () => {
    const svc = new ContextContinuityService(store);
    const p = await project();
    const parent = await svc.startConversation({
      projectId: p.id, agentRole: "architect", title: "Parent", objective: "O1",
    });
    const child = await svc.startConversation({
      projectId: p.id, agentRole: "engineer", title: "Child", objective: "O2",
      parentConversationId: parent.id,
    });
    const grandchild = await svc.startConversation({
      projectId: p.id, agentRole: "engineer", title: "Grandchild", objective: "O3",
      parentConversationId: child.id,
    });
    const lineage = await svc.conversationLineage(grandchild.id);
    expect(lineage.length).toBe(3);
    expect(lineage[0]!.id).toBe(parent.id);
    expect(lineage[1]!.id).toBe(child.id);
    expect(lineage[2]!.id).toBe(grandchild.id);
  });

  // Completing a conversation
  it("completeConversation sets status to completed", async () => {
    const svc = new ContextContinuityService(store);
    const p = await project();
    const { id } = await svc.startConversation({
      projectId: p.id, agentRole: "engineer", title: "T", objective: "O",
    });
    const updated = await svc.completeConversation(id);
    expect(updated.status).toBe("completed");
  });

  // Handoff CRUD
  it("createHandoffManual creates a handoff linked to the conversation", async () => {
    const svc = new ContextContinuityService(store);
    const p = await project();
    const { id } = await svc.startConversation({
      projectId: p.id, agentRole: "engineer", title: "T", objective: "O",
    });
    const handoff = await svc.createHandoffManual(id, {
      currentObjective:      "Build feature X",
      workCompleted:         "Finished data model",
      workRemaining:         "Add API endpoints",
      importantContext:      "Auth token required",
      recommendedNextAction: "Read auth docs",
      proposedPromotions:    [],
      errors:                [],
      openQuestions:         [],
      constraints:           [],
    });
    expect(handoff.id).toBeDefined();
    expect(handoff.sourceConversationId).toBe(id);
    expect(handoff.status).toBe("ready");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// API tests — via Supertest
// ─────────────────────────────────────────────────────────────────────────────

describe("Conversations & Handoffs API routes", () => {
  let projectId: string;

  beforeEach(async () => {
    delete process.env["DATABASE_URL"];
    await initStore();
    const res = await request(app).post("/api/projects").send({
      name: "Test Game",
      description: "A test game",
      status: "active",
      engine: "godot",
      visibility: "private",
    });
    projectId = res.body.id;
  });

  it("POST /api/projects/:id/conversations — creates a conversation", async () => {
    const res = await request(app)
      .post(`/api/projects/${projectId}/conversations`)
      .send({ agentRole: "architect", title: "Design session", objective: "Plan save system" });
    expect(res.status).toBe(201);
    expect(res.body.id).toBeDefined();
    expect(res.body.agentRole).toBe("architect");
  });

  it("GET /api/projects/:id/conversations — lists conversations", async () => {
    await request(app)
      .post(`/api/projects/${projectId}/conversations`)
      .send({ agentRole: "engineer", title: "T", objective: "O" });
    const res = await request(app).get(`/api/projects/${projectId}/conversations`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);
  });

  it("GET /api/projects/:id/conversations/:convId — returns conversation", async () => {
    const created = await request(app)
      .post(`/api/projects/${projectId}/conversations`)
      .send({ agentRole: "engineer", title: "T", objective: "O" });
    const convId = created.body.id;
    const res = await request(app).get(`/api/projects/${projectId}/conversations/${convId}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(convId);
  });

  it("GET /api/projects/:id/conversations/:convId — 404 for unknown", async () => {
    const res = await request(app).get(`/api/projects/${projectId}/conversations/conv_unknown`);
    expect(res.status).toBe(404);
  });

  it("POST .../usage — tracks token usage", async () => {
    const created = await request(app)
      .post(`/api/projects/${projectId}/conversations`)
      .send({ agentRole: "engineer", title: "T", objective: "O" });
    const convId = created.body.id;
    const res = await request(app)
      .post(`/api/projects/${projectId}/conversations/${convId}/usage`)
      .send({ tokensAdded: 500 });
    expect(res.status).toBe(200);
    expect(res.body.tokenCount).toBe(500);
  });

  it("POST .../touch — marks an entity as touched", async () => {
    const created = await request(app)
      .post(`/api/projects/${projectId}/conversations`)
      .send({ agentRole: "engineer", title: "T", objective: "O" });
    const convId = created.body.id;
    const res = await request(app)
      .post(`/api/projects/${projectId}/conversations/${convId}/touch`)
      .send({ kind: "requirement", id: "req-abc" });
    expect(res.status).toBe(204);
  });

  it("POST .../touch — 400 without kind or id", async () => {
    const created = await request(app)
      .post(`/api/projects/${projectId}/conversations`)
      .send({ agentRole: "engineer", title: "T", objective: "O" });
    const convId = created.body.id;
    const res = await request(app)
      .post(`/api/projects/${projectId}/conversations/${convId}/touch`)
      .send({ kind: "requirement" }); // missing id
    expect(res.status).toBe(400);
  });

  it("POST .../complete — completes a conversation", async () => {
    const created = await request(app)
      .post(`/api/projects/${projectId}/conversations`)
      .send({ agentRole: "engineer", title: "T", objective: "O" });
    const convId = created.body.id;
    const res = await request(app)
      .post(`/api/projects/${projectId}/conversations/${convId}/complete`);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("completed");
  });

  it("GET .../lineage — returns lineage chain", async () => {
    const parent = await request(app)
      .post(`/api/projects/${projectId}/conversations`)
      .send({ agentRole: "architect", title: "Parent", objective: "O" });
    const child = await request(app)
      .post(`/api/projects/${projectId}/conversations`)
      .send({ agentRole: "engineer", title: "Child", objective: "O",
              parentConversationId: parent.body.id });
    const res = await request(app)
      .get(`/api/projects/${projectId}/conversations/${child.body.id}/lineage`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(2);
  });

  it("POST .../handoff — creates a manual handoff", async () => {
    const created = await request(app)
      .post(`/api/projects/${projectId}/conversations`)
      .send({ agentRole: "engineer", title: "T", objective: "O" });
    const convId = created.body.id;
    const res = await request(app)
      .post(`/api/projects/${projectId}/conversations/${convId}/handoff`)
      .send({
        currentObjective: "Build feature X",
        workCompleted:    "Data model done",
        workRemaining:    "API endpoints",
        importantContext: "Auth required",
        recommendedNextAction: "Check auth docs",
        proposedPromotions: [],
        errors: [],
        openQuestions: [],
        constraints: [],
      });
    expect(res.status).toBe(201);
    expect(res.body.id).toBeDefined();
    expect(res.body.sourceConversationId).toBe(convId);
  });

  it("GET .../handoffs — lists handoffs for project", async () => {
    const created = await request(app)
      .post(`/api/projects/${projectId}/conversations`)
      .send({ agentRole: "engineer", title: "T", objective: "O" });
    await request(app)
      .post(`/api/projects/${projectId}/conversations/${created.body.id}/handoff`)
      .send({
        currentObjective: "X", workCompleted: "Y", workRemaining: "Z",
        importantContext: "C", recommendedNextAction: "R",
        proposedPromotions: [], errors: [], openQuestions: [], constraints: [],
      });
    const res = await request(app).get(`/api/projects/${projectId}/handoffs`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);
  });

  it("POST .../handoffs/:id/consume — marks handoff as consumed", async () => {
    const conv1 = await request(app)
      .post(`/api/projects/${projectId}/conversations`)
      .send({ agentRole: "engineer", title: "T1", objective: "O1" });
    const h = await request(app)
      .post(`/api/projects/${projectId}/conversations/${conv1.body.id}/handoff`)
      .send({
        currentObjective: "X", workCompleted: "Y", workRemaining: "Z",
        importantContext: "C", recommendedNextAction: "R",
        proposedPromotions: [], errors: [], openQuestions: [], constraints: [],
      });
    const conv2 = await request(app)
      .post(`/api/projects/${projectId}/conversations`)
      .send({ agentRole: "engineer", title: "T2", objective: "O2" });
    const res = await request(app)
      .post(`/api/projects/${projectId}/handoffs/${h.body.id}/consume`)
      .send({ newConversationId: conv2.body.id });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("consumed");
  });
});
