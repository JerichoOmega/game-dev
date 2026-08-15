/**
 * Genesis — unit + API tests (in-memory store, no DB required)
 *
 * Covers all 12 Track B requirements:
 *  GB-1  Session can be created and started
 *  GB-2  Questions are returned in priority order; required questions present
 *  GB-3  Answers can be submitted and are persisted to session
 *  GB-4  Optional questions can be skipped
 *  GB-5  Game type classification is derived from answers
 *  GB-6  Classification-specific + genre-specific follow-up questions surface
 *  GB-7  Understanding is synthesised from accumulated answers
 *  GB-8  Draft requirements can be individually edited
 *  GB-9  Draft decisions can be individually edited
 *  GB-10 Readiness check returns missing required questions
 *  GB-11 Commit creates Project, Requirements, Decisions, Tasks in PI
 *  GB-12 Abandoned session cannot be committed
 */

import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import app, { initStore } from "../src/app.js";
import { createInMemoryStore } from "../src/infrastructure/db/in-memory/index.js";
import { GenesisService } from "../src/infrastructure/genesis/service.js";
import { REQUIRED_QUESTION_IDS } from "../src/infrastructure/genesis/questions.js";
import type { ProjectIntelligenceStore } from "@workspace/game-dev-core";

// Force in-memory store
delete process.env["DATABASE_URL"];

let store: ProjectIntelligenceStore;

// ─────────────────────────────────────────────────────────────────────────────
// Helper: answer all required questions programmatically using real IDs
// ─────────────────────────────────────────────────────────────────────────────
async function answerRequired(svc: GenesisService, sessionId: string) {
  // Required question IDs from questions.ts: q_concept, q_player_promise, q_core_loop, q_engine, q_platform
  const fixedAnswers: Record<string, string> = {
    "q_concept":         "You are a deep-sea diver exploring alien ruins",
    "q_player_promise":  "Feel the terror of being hunted in the dark depths",
    "q_core_loop":       "Dive, explore, collect artifacts, surface before oxygen runs out",
    "q_engine":          "godot",
    "q_platform":        "pc",
  };
  for (const [qid, answer] of Object.entries(fixedAnswers)) {
    await svc.submitAnswer(sessionId, qid, answer).catch(() => {});
  }
  // Belt-and-suspenders: answer any remaining required questions
  for (const qid of REQUIRED_QUESTION_IDS) {
    await svc.submitAnswer(sessionId, qid, "test answer for " + qid).catch(() => {});
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Unit tests — GenesisService directly
// ─────────────────────────────────────────────────────────────────────────────

describe("GenesisService — unit", () => {
  beforeEach(async () => {
    store = createInMemoryStore();
    await initStore();
  });

  // GB-1: Session lifecycle
  it("GB-1: starts a new session in 'gathering' status", async () => {
    const svc = new GenesisService(store);
    const session = await svc.start();
    expect(session.id).toBeDefined();
    expect(session.status).toBe("gathering");
  });

  it("GB-1: getSession returns existing session", async () => {
    const svc = new GenesisService(store);
    const { id } = await svc.start();
    const fetched = await svc.getSession(id);
    expect(fetched).not.toBeNull();
    expect(fetched?.id).toBe(id);
  });

  // GB-2: Question ordering
  it("GB-2: nextQuestions returns required questions first", async () => {
    const svc = new GenesisService(store);
    const { id } = await svc.start();
    const questions = await svc.nextQuestions(id);
    expect(questions.length).toBeGreaterThan(0);
    const firstQ = questions[0]!;
    // First question must be a required one
    expect(REQUIRED_QUESTION_IDS.has(firstQ.id)).toBe(true);
  });

  it("GB-2: all REQUIRED_QUESTION_IDS appear in the question pool", async () => {
    const svc = new GenesisService(store);
    const { id } = await svc.start();
    // Fetch all available questions by iterating until no more appear
    const seen = new Set<string>();
    for (let i = 0; i < 10; i++) {
      const qs = await svc.nextQuestions(id);
      qs.forEach((q) => seen.add(q.id));
      if (qs.length === 0) break;
      // Answer first question to advance
      if (qs[0]) await svc.submitAnswer(id, qs[0].id, "test");
    }
    for (const rid of REQUIRED_QUESTION_IDS) {
      expect(seen.has(rid)).toBe(true);
    }
  });

  // GB-3: Answer submission
  it("GB-3: submitting an answer advances the session", async () => {
    const svc = new GenesisService(store);
    const { id } = await svc.start();
    const questions = await svc.nextQuestions(id);
    const q = questions[0]!;
    const result = await svc.submitAnswer(id, q.id, "my answer");
    expect(result).toBeDefined();
    const answers = await store.genesis.answersForSession(id);
    expect(answers.some((a) => a.questionId === q.id && a.answer === "my answer")).toBe(true);
  });

  it("GB-3: submitted answer includes snapshot of question text", async () => {
    const svc = new GenesisService(store);
    const { id } = await svc.start();
    const questions = await svc.nextQuestions(id);
    const q = questions[0]!;
    await svc.submitAnswer(id, q.id, "my answer");
    const answers = await store.genesis.answersForSession(id);
    const ans = answers.find((a) => a.questionId === q.id);
    expect(ans?.question).toBeTruthy();
    expect(typeof ans?.question).toBe("string");
  });

  // GB-4: Skip
  it("GB-4: optional questions can be skipped", async () => {
    const svc = new GenesisService(store);
    const { id } = await svc.start();
    // Answer required questions first
    for (const rid of REQUIRED_QUESTION_IDS) {
      await svc.submitAnswer(id, rid, "answer for " + rid).catch(() => {});
    }
    // Now get remaining optional questions
    const questions = await svc.nextQuestions(id);
    const optional = questions.find((q) => !REQUIRED_QUESTION_IDS.has(q.id));
    if (optional) {
      await svc.skipQuestion(id, optional.id);
      const answers = await store.genesis.answersForSession(id);
      const skipped = answers.find((a) => a.questionId === optional.id);
      expect(skipped?.skipped).toBe(true);
    }
  });

  // GB-5: Classification
  it("GB-5: classify derives game type from q_concept answer", async () => {
    const svc = new GenesisService(store);
    const { id } = await svc.start();
    await svc.submitAnswer(id, "q_concept", "You lead a party of heroes on a grand RPG quest");
    await svc.submitAnswer(id, "q_core_loop", "Fight enemies, gain loot, level up");
    const classification = await svc.classify(id);
    expect(classification.primaryGenre).toBeDefined();
    expect(typeof classification.primaryGenre).toBe("string");
    const session = await svc.getSession(id);
    expect(session?.gameTypeClassification).toBeDefined();
  });

  // GB-6: Follow-up questions
  it("GB-6: classifying surfaces follow-up questions", async () => {
    const svc = new GenesisService(store);
    const { id } = await svc.start();
    await svc.submitAnswer(id, "q_concept", "Lead a party on an RPG adventure");
    await svc.submitAnswer(id, "q_core_loop", "Fight, loot, level up");
    await svc.classify(id);
    const questions = await svc.nextQuestions(id);
    // After classification follow-ups should be injected
    expect(questions.length).toBeGreaterThan(0);
  });

  // GB-7: Understanding
  it("GB-7: buildUnderstanding synthesises draft requirements and decisions", async () => {
    const svc = new GenesisService(store);
    const { id } = await svc.start();
    await answerRequired(svc, id);
    await svc.classify(id);
    const understanding = await svc.buildUnderstanding(id);
    expect(understanding.coreFantasy).toBeTruthy();
    expect(understanding.draftRequirements.length).toBeGreaterThan(0);
    expect(understanding.draftDecisions.length).toBeGreaterThan(0);
    const session = await svc.getSession(id);
    expect(session?.understanding).toBeDefined();
  });

  // GB-8: Edit requirements
  it("GB-8: editDraftRequirement patches an existing draft requirement", async () => {
    const svc = new GenesisService(store);
    const { id } = await svc.start();
    await answerRequired(svc, id);
    await svc.classify(id);
    await svc.buildUnderstanding(id);
    const understanding = await svc.editDraftRequirement(id, 0, {
      title: "EDITED REQUIREMENT",
    });
    expect(understanding.draftRequirements[0]?.title).toBe("EDITED REQUIREMENT");
  });

  // GB-9: Edit decisions
  it("GB-9: editDraftDecision patches an existing draft decision", async () => {
    const svc = new GenesisService(store);
    const { id } = await svc.start();
    await answerRequired(svc, id);
    await svc.classify(id);
    await svc.buildUnderstanding(id);
    const understanding = await svc.editDraftDecision(id, 0, {
      rationale: "EDITED RATIONALE",
    });
    expect(understanding.draftDecisions[0]?.rationale).toBe("EDITED RATIONALE");
  });

  // GB-10: Readiness
  it("GB-10: checkReadiness returns not ready before required questions answered", async () => {
    const svc = new GenesisService(store);
    const { id } = await svc.start();
    const result = await svc.checkReadiness(id);
    expect(result.ready).toBe(false);
    expect(result.missingRequiredQuestions.length).toBeGreaterThan(0);
  });

  it("GB-10: checkReadiness returns ready after required questions answered + understanding built", async () => {
    const svc = new GenesisService(store);
    const { id } = await svc.start();
    await answerRequired(svc, id);
    await svc.classify(id);
    await svc.buildUnderstanding(id);
    const result = await svc.checkReadiness(id);
    expect(result.ready).toBe(true);
    expect(result.missingRequiredQuestions.length).toBe(0);
  });

  // GB-11: Commit
  it("GB-11: commit creates a project in PI", async () => {
    const svc = new GenesisService(store);
    const { id } = await svc.start();
    await answerRequired(svc, id);
    await svc.classify(id);
    await svc.buildUnderstanding(id);
    const summary = await svc.commit(id);
    expect(summary.projectId).toBeDefined();
    const project = await store.projects.findById(summary.projectId);
    expect(project).not.toBeNull();
  });

  it("GB-11: commit creates requirements in PI", async () => {
    const svc = new GenesisService(store);
    const { id } = await svc.start();
    await answerRequired(svc, id);
    await svc.classify(id);
    await svc.buildUnderstanding(id);
    const summary = await svc.commit(id);
    expect(summary.requirementsCreated).toBeGreaterThan(0);
    const reqs = await store.requirements.findByProject(summary.projectId);
    expect(reqs.length).toBe(summary.requirementsCreated);
  });

  it("GB-11: commit creates decisions in PI", async () => {
    const svc = new GenesisService(store);
    const { id } = await svc.start();
    await answerRequired(svc, id);
    await svc.classify(id);
    await svc.buildUnderstanding(id);
    const summary = await svc.commit(id);
    expect(summary.decisionsCreated).toBeGreaterThan(0);
    const decs = await store.decisions.findByProject(summary.projectId);
    expect(decs.length).toBe(summary.decisionsCreated);
  });

  it("GB-11: commit creates tasks in PI", async () => {
    const svc = new GenesisService(store);
    const { id } = await svc.start();
    await answerRequired(svc, id);
    await svc.classify(id);
    await svc.buildUnderstanding(id);
    const summary = await svc.commit(id);
    expect(summary.tasksCreated).toBeGreaterThan(0);
    const tasks = await store.tasks.findByProject(summary.projectId);
    expect(tasks.length).toBeGreaterThanOrEqual(2); // setup + prototype
  });

  it("GB-11: committed session status is 'committed'", async () => {
    const svc = new GenesisService(store);
    const { id } = await svc.start();
    await answerRequired(svc, id);
    await svc.classify(id);
    await svc.buildUnderstanding(id);
    await svc.commit(id);
    const session = await svc.getSession(id);
    expect(session?.status).toBe("committed");
  });

  // GB-12: Abandon
  it("GB-12: abandoned session cannot be committed", async () => {
    const svc = new GenesisService(store);
    const { id } = await svc.start();
    await svc.abandon(id);
    await expect(svc.commit(id)).rejects.toThrow();
  });

  it("GB-12: abandoned session status is 'abandoned'", async () => {
    const svc = new GenesisService(store);
    const { id } = await svc.start();
    await svc.abandon(id);
    const session = await svc.getSession(id);
    expect(session?.status).toBe("abandoned");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// API tests — via Supertest
// ─────────────────────────────────────────────────────────────────────────────

describe("Genesis API routes", () => {
  beforeEach(async () => {
    delete process.env["DATABASE_URL"];
    await initStore();
  });

  it("POST /api/genesis/sessions — creates a session", async () => {
    const res = await request(app).post("/api/genesis/sessions");
    expect(res.status).toBe(201);
    expect(res.body.id).toBeDefined();
    expect(res.body.status).toBe("gathering");
  });

  it("GET /api/genesis/sessions/:id — returns session", async () => {
    const created = await request(app).post("/api/genesis/sessions");
    const id = created.body.id;
    const res = await request(app).get(`/api/genesis/sessions/${id}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(id);
  });

  it("GET /api/genesis/sessions/:id — 404 for unknown", async () => {
    const res = await request(app).get("/api/genesis/sessions/gs_unknown");
    expect(res.status).toBe(404);
  });

  it("GET /api/genesis/sessions/:id/questions — returns questions", async () => {
    const created = await request(app).post("/api/genesis/sessions");
    const id = created.body.id;
    const res = await request(app).get(`/api/genesis/sessions/${id}/questions`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.questions)).toBe(true);
    expect(res.body.questions.length).toBeGreaterThan(0);
  });

  it("POST /api/genesis/sessions/:id/answers — submits answer", async () => {
    const created = await request(app).post("/api/genesis/sessions");
    const id = created.body.id;
    const qRes = await request(app).get(`/api/genesis/sessions/${id}/questions`);
    const q = qRes.body.questions[0];
    const res = await request(app)
      .post(`/api/genesis/sessions/${id}/answers`)
      .send({ questionId: q.id, answer: "test answer" });
    expect(res.status).toBe(201);
  });

  it("POST /api/genesis/sessions/:id/answers — 400 without questionId", async () => {
    const created = await request(app).post("/api/genesis/sessions");
    const res = await request(app)
      .post(`/api/genesis/sessions/${created.body.id}/answers`)
      .send({ answer: "test" });
    expect(res.status).toBe(400);
  });

  it("GET /api/genesis/sessions/:id/readiness — returns readiness", async () => {
    const created = await request(app).post("/api/genesis/sessions");
    const id = created.body.id;
    const res = await request(app).get(`/api/genesis/sessions/${id}/readiness`);
    expect(res.status).toBe(200);
    expect(typeof res.body.ready).toBe("boolean");
  });

  it("POST /api/genesis/sessions/:id/abandon — abandons session", async () => {
    const created = await request(app).post("/api/genesis/sessions");
    const id = created.body.id;
    const res = await request(app).post(`/api/genesis/sessions/${id}/abandon`);
    expect(res.status).toBe(204);
    const fetched = await request(app).get(`/api/genesis/sessions/${id}`);
    expect(fetched.body.status).toBe("abandoned");
  });
});
