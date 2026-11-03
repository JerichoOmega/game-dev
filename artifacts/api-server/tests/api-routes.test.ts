/**
 * Phase 1 — API route integration tests
 *
 * Uses Supertest to hit the Express app with an in-memory store.
 * The store singleton is initialized once before the suite.
 *
 * Each describe block creates its own project so tests are isolated.
 * Tests within each block are self-contained — they do not rely on
 * state set by a sibling `it()` call.
 */

import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import app, { initStore } from "../src/app.js";

// Force in-memory store by ensuring DATABASE_URL is absent
delete process.env["DATABASE_URL"];

beforeAll(async () => {
  await initStore();
});

// ── Health ──────────────────────────────────────────────────────────────────

describe("GET /api/healthz", () => {
  it("returns 200 ok", async () => {
    const res = await request(app).get("/api/healthz");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
  });
});

// ── Projects ─────────────────────────────────────────────────────────────────

describe("Projects API", () => {
  const projectPayload = {
    name: "Test Game",
    description: "A test game project",
    status: "active",
    engine: "godot",
    visibility: "private",
  };

  it("POST /api/projects — creates a project", async () => {
    const res = await request(app).post("/api/projects").send(projectPayload);
    expect(res.status).toBe(201);
    expect(res.body.id).toBeDefined();
    expect(res.body.name).toBe("Test Game");
  });

  it("GET /api/projects — lists projects", async () => {
    await request(app).post("/api/projects").send(projectPayload);
    const res = await request(app).get("/api/projects");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);
  });

  it("GET /api/projects/:id — retrieves a project by id", async () => {
    const created = await request(app).post("/api/projects").send(projectPayload);
    const projectId = created.body.id;
    const res = await request(app).get(`/api/projects/${projectId}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(projectId);
  });

  it("GET /api/projects/:id — returns 404 for unknown id", async () => {
    const res = await request(app).get("/api/projects/proj_unknown");
    expect(res.status).toBe(404);
  });

  it("PATCH /api/projects/:id — updates a project", async () => {
    const created = await request(app).post("/api/projects").send(projectPayload);
    const projectId = created.body.id;
    const res = await request(app).patch(`/api/projects/${projectId}`).send({ name: "Updated Game" });
    expect(res.status).toBe(200);
    expect(res.body.name).toBe("Updated Game");
  });
});

// ── Requirements ──────────────────────────────────────────────────────────────

describe("Requirements API", () => {
  const reqPayload = {
    title: "Player can swim",
    description: "Player must move through water.",
    type: "functional",
    status: "active",
    priority: "high",
    source: "design-doc",
    affectedSystems: ["movement"],
    relatedDecisions: [],
    implementationRefs: [],
    tests: [],
    evidence: [],
  };

  async function createProject() {
    const res = await request(app).post("/api/projects").send({
      name: "Req Test Game",
      description: "For requirement tests",
      status: "active",
      engine: "godot",
      visibility: "private",
    });
    return res.body.id as string;
  }

  async function createRequirement(projectId: string) {
    const res = await request(app)
      .post(`/api/projects/${projectId}/requirements`)
      .send(reqPayload);
    return res.body.id as string;
  }

  it("POST — creates a requirement with REQ-* id", async () => {
    const projectId = await createProject();
    const res = await request(app)
      .post(`/api/projects/${projectId}/requirements`)
      .send(reqPayload);
    expect(res.status).toBe(201);
    expect(res.body.id).toMatch(/^REQ-/);
  });

  it("GET list — returns requirements for a project", async () => {
    const projectId = await createProject();
    await createRequirement(projectId);
    const res = await request(app).get(`/api/projects/${projectId}/requirements`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);
  });

  it("GET by id — retrieves a specific requirement", async () => {
    const projectId = await createProject();
    const reqId = await createRequirement(projectId);
    const res = await request(app).get(`/api/projects/${projectId}/requirements/${reqId}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(reqId);
  });

  it("PATCH — updates a requirement status", async () => {
    const projectId = await createProject();
    const reqId = await createRequirement(projectId);
    const res = await request(app)
      .patch(`/api/projects/${projectId}/requirements/${reqId}`)
      .send({ status: "implemented" });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("implemented");
  });

  it("GET revisions — returns revision history", async () => {
    const projectId = await createProject();
    const reqId = await createRequirement(projectId);
    await request(app)
      .patch(`/api/projects/${projectId}/requirements/${reqId}`)
      .send({ status: "implemented" });
    const res = await request(app).get(`/api/projects/${projectId}/requirements/${reqId}/revisions`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);
  });
});

// ── Decisions ─────────────────────────────────────────────────────────────────

describe("Decisions API", () => {
  const decPayload = {
    title: "Use Godot physics",
    context: "We need physics.",
    rationale: "Godot is sufficient.",
    category: "technology",
    status: "accepted",
    riskLevel: "low",
    source: "tech-lead",
    affectedSystems: ["physics"],
    relatedRequirements: [],
    supersedes: [],
  };

  async function createProject() {
    const res = await request(app).post("/api/projects").send({
      name: "Dec Test Game",
      description: "For decision tests",
      status: "active",
      engine: "godot",
      visibility: "private",
    });
    return res.body.id as string;
  }

  async function createDecision(projectId: string) {
    const res = await request(app)
      .post(`/api/projects/${projectId}/decisions`)
      .send(decPayload);
    return res.body.id as string;
  }

  it("POST — creates a decision with DEC-* id", async () => {
    const projectId = await createProject();
    const res = await request(app)
      .post(`/api/projects/${projectId}/decisions`)
      .send(decPayload);
    expect(res.status).toBe(201);
    expect(res.body.id).toMatch(/^DEC-/);
  });

  it("GET list — returns decisions for a project", async () => {
    const projectId = await createProject();
    await createDecision(projectId);
    const res = await request(app).get(`/api/projects/${projectId}/decisions`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  it("PATCH — updates a decision", async () => {
    const projectId = await createProject();
    const decId = await createDecision(projectId);
    const res = await request(app)
      .patch(`/api/projects/${projectId}/decisions/${decId}`)
      .send({ status: "proposed" });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("proposed");
  });
});

// ── Intelligence ──────────────────────────────────────────────────────────────

describe("Intelligence API", () => {
  async function createProject() {
    const res = await request(app).post("/api/projects").send({
      name: "Intel Test Game",
      description: "For intelligence tests",
      status: "active",
      engine: "godot",
      visibility: "private",
    });
    return res.body.id as string;
  }

  it("GET health — returns health summary", async () => {
    const projectId = await createProject();
    const res = await request(app).get(`/api/projects/${projectId}/intelligence/health`);
    expect(res.status).toBe(200);
    expect(res.body.projectId).toBe(projectId);
    expect(typeof res.body.activeRequirements).toBe("number");
  });

  it("GET overview — returns the Creative Director project projection", async () => {
    const projectId = await createProject();
    const res = await request(app).get(`/api/projects/${projectId}/intelligence/overview`);
    expect(res.status).toBe(200);
    expect(res.body.project.id).toBe(projectId);
    expect(res.body.development.phase).toBe("Discovery");
    expect(Array.isArray(res.body.activeTasks)).toBe(true);
    expect(Array.isArray(res.body.recentChanges)).toBe(true);
  });

  it("GET work-queue — returns empty persisted queues for a new project", async () => {
    const projectId = await createProject();
    const res = await request(app).get(`/api/projects/${projectId}/intelligence/work-queue`);
    expect(res.status).toBe(200);
    expect(res.body.projectId).toBe(projectId);
    expect(res.body.pendingApprovals).toEqual([]);
    expect(res.body.agentRuns).toEqual([]);
    expect(res.body.warnings).toEqual([]);
  });

  it("GET systems — returns system summaries", async () => {
    const projectId = await createProject();
    const res = await request(app).get(`/api/projects/${projectId}/intelligence/systems`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  it("GET timeline — returns timeline entries", async () => {
    const projectId = await createProject();
    const res = await request(app).get(`/api/projects/${projectId}/intelligence/timeline`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  it("POST generate — generates game bible sections", async () => {
    const projectId = await createProject();
    const res = await request(app)
      .post(`/api/projects/${projectId}/game-bible/generate`)
      .send({ sections: ["vision", "requirements", "decisions"] });
    expect(res.status).toBe(200);
    expect(res.body.generated).toContain("vision");
    expect(res.body.generated).toContain("requirements");
    expect(res.body.generated).toContain("decisions");
  });

  it("GET game-bible — retrieves generated bible", async () => {
    const projectId = await createProject();
    await request(app)
      .post(`/api/projects/${projectId}/game-bible/generate`)
      .send({ sections: ["vision"] });
    const res = await request(app).get(`/api/projects/${projectId}/game-bible`);
    expect(res.status).toBe(200);
    expect(res.body.projectId).toBe(projectId);
    expect(res.body.sections).toBeDefined();
  });

  it("GET game-bible — returns 404 before generation", async () => {
    const projectId = await createProject();
    const res = await request(app).get(`/api/projects/${projectId}/game-bible`);
    expect(res.status).toBe(404);
  });
});

// ── Evidence ──────────────────────────────────────────────────────────────────

describe("Evidence API", () => {
  async function createProject() {
    const res = await request(app).post("/api/projects").send({
      name: "Evidence Test Game",
      description: "For evidence tests",
      status: "active",
      engine: "godot",
      visibility: "private",
    });
    return res.body.id as string;
  }

  async function createEvidence(projectId: string) {
    const res = await request(app)
      .post(`/api/projects/${projectId}/evidence`)
      .send({
        type: "manual_qa",
        status: "accepted",
        title: "Manual QA sign-off",
        description: "Player swimming manually verified.",
        producedBy: "user:qa-lead",
        capturedAt: new Date().toISOString(),
        humanVerified: false,
      });
    return res.body.id as string;
  }

  it("POST — creates evidence", async () => {
    const projectId = await createProject();
    const res = await request(app)
      .post(`/api/projects/${projectId}/evidence`)
      .send({
        type: "manual_qa",
        status: "accepted",
        title: "Manual QA sign-off",
        description: "Verified by hand.",
        producedBy: "user:qa",
        capturedAt: new Date().toISOString(),
        humanVerified: false,
      });
    expect(res.status).toBe(201);
    expect(res.body.id).toBeDefined();
  });

  it("POST verify — human-verifies evidence", async () => {
    const projectId = await createProject();
    const evId = await createEvidence(projectId);
    const res = await request(app)
      .post(`/api/projects/${projectId}/evidence/${evId}/verify`)
      .send({ verifiedBy: "user:lead", notes: "All good." });
    expect(res.status).toBe(200);
    expect(res.body.humanVerified).toBe(true);
    expect(res.body.humanVerifiedBy).toBe("user:lead");
  });

  it("GET list — returns evidence for a project", async () => {
    const projectId = await createProject();
    await createEvidence(projectId);
    const res = await request(app).get(`/api/projects/${projectId}/evidence`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);
  });
});

// ── History ────────────────────────────────────────────────────────────────────

describe("History API", () => {
  async function createProject() {
    const res = await request(app).post("/api/projects").send({
      name: "History Test Game",
      description: "For history tests",
      status: "active",
      engine: "godot",
      visibility: "private",
    });
    return res.body.id as string;
  }

  it("POST changes — records a change", async () => {
    const projectId = await createProject();
    const res = await request(app)
      .post(`/api/projects/${projectId}/history/changes`)
      .send({
        category: "requirement_added",
        subject: { kind: "requirement", id: "REQ-FUNC-001" },
        summary: "Added swimming requirement",
        initiatedBy: "user:alice",
      });
    expect(res.status).toBe(201);
    expect(res.body.id).toBeDefined();
    expect(res.body.occurredAt).toBeDefined();
  });

  it("GET history — returns changes for a project", async () => {
    const projectId = await createProject();
    await request(app)
      .post(`/api/projects/${projectId}/history/changes`)
      .send({
        category: "requirement_added",
        subject: { kind: "requirement", id: "REQ-FUNC-001" },
        summary: "Test change",
        initiatedBy: "user:alice",
      });
    const res = await request(app).get(`/api/projects/${projectId}/history`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);
  });
});
