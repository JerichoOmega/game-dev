/**
 * Phase 1 — Persistence tests
 *
 * Verifies that each repository satisfies its contract using
 * the in-memory store (no database required).
 */

import { describe, it, expect, beforeEach } from "vitest";
import type { ProjectIntelligenceStore } from "@workspace/game-dev-core";
import { makeStore, PROJECT_FIXTURE, REQUIREMENT_FIXTURE, DECISION_FIXTURE } from "./helpers.js";

describe("ProjectRepository", () => {
  let store: ProjectIntelligenceStore;
  beforeEach(() => { store = makeStore(); });

  it("creates and retrieves a project", async () => {
    const project = await store.projects.create(PROJECT_FIXTURE);
    expect(project.id).toBeDefined();
    expect(project.name).toBe("Hollow Depths");
    expect(project.createdAt).toBeDefined();
    const fetched = await store.projects.findById(project.id);
    expect(fetched).toEqual(project);
  });

  it("returns null for unknown id", async () => {
    const result = await store.projects.findById("proj_unknown");
    expect(result).toBeNull();
  });

  it("lists all projects", async () => {
    await store.projects.create(PROJECT_FIXTURE);
    await store.projects.create({ ...PROJECT_FIXTURE, name: "Another Game" });
    const all = await store.projects.findAll();
    expect(all).toHaveLength(2);
  });

  it("updates a project", async () => {
    const project = await store.projects.create(PROJECT_FIXTURE);
    const updated = await store.projects.update(project.id, { name: "Abyssal Depths" });
    expect(updated.name).toBe("Abyssal Depths");
    expect(updated.id).toBe(project.id);
  });

  it("deletes a project", async () => {
    const project = await store.projects.create(PROJECT_FIXTURE);
    await store.projects.delete(project.id);
    const fetched = await store.projects.findById(project.id);
    expect(fetched).toBeNull();
  });
});

describe("RequirementRepository", () => {
  let store: ProjectIntelligenceStore;
  let projectId: string;

  beforeEach(async () => {
    store = makeStore();
    const p = await store.projects.create(PROJECT_FIXTURE);
    projectId = p.id;
  });

  it("creates a requirement with a stable REQ-* id", async () => {
    const req = await store.requirements.create({ ...REQUIREMENT_FIXTURE, projectId });
    expect(req.id).toMatch(/^REQ-/);
    expect(req.projectId).toBe(projectId);
  });

  it("finds requirements by project", async () => {
    await store.requirements.create({ ...REQUIREMENT_FIXTURE, projectId });
    await store.requirements.create({ ...REQUIREMENT_FIXTURE, projectId, title: "Player can dive" });
    const reqs = await store.requirements.findByProject(projectId);
    expect(reqs).toHaveLength(2);
  });

  it("updates a requirement", async () => {
    const req = await store.requirements.create({ ...REQUIREMENT_FIXTURE, projectId });
    const updated = await store.requirements.update(req.id, { status: "implemented" });
    expect(updated.status).toBe("implemented");
  });

  it("deprecates a requirement", async () => {
    const req1 = await store.requirements.create({ ...REQUIREMENT_FIXTURE, projectId });
    const req2 = await store.requirements.create({ ...REQUIREMENT_FIXTURE, projectId, title: "Player can glide" });
    const deprecated = await store.requirements.deprecate(req1.id, req2.id, "Replaced by glide mechanic");
    expect(deprecated.status).toBe("deprecated");
    expect(deprecated.supersededBy).toBe(req2.id);
  });

  it("returns revisions", async () => {
    const req = await store.requirements.create({ ...REQUIREMENT_FIXTURE, projectId });
    await store.requirements.update(req.id, { status: "implemented" });
    const revisions = await store.requirements.revisions(req.id);
    expect(revisions.length).toBeGreaterThanOrEqual(1);
  });
});

describe("DecisionRepository", () => {
  let store: ProjectIntelligenceStore;
  let projectId: string;

  beforeEach(async () => {
    store = makeStore();
    const p = await store.projects.create(PROJECT_FIXTURE);
    projectId = p.id;
  });

  it("creates a decision with a stable DEC-* id", async () => {
    const dec = await store.decisions.create({ ...DECISION_FIXTURE, projectId });
    expect(dec.id).toMatch(/^DEC-/);
    expect(dec.projectId).toBe(projectId);
  });

  it("finds decisions by project", async () => {
    await store.decisions.create({ ...DECISION_FIXTURE, projectId });
    const decisions = await store.decisions.findByProject(projectId);
    expect(decisions).toHaveLength(1);
  });

  it("finds decisions by system", async () => {
    await store.decisions.create({ ...DECISION_FIXTURE, projectId });
    const bySystem = await store.decisions.findBySystem("physics");
    expect(bySystem).toHaveLength(1);
  });

  it("supersedes a decision", async () => {
    const dec1 = await store.decisions.create({ ...DECISION_FIXTURE, projectId });
    const dec2 = await store.decisions.create({ ...DECISION_FIXTURE, projectId, title: "Use custom physics" });
    const old = await store.decisions.supersede(dec1.id, dec2.id, "Custom physics preferred");
    expect(old.status).toBe("superseded");
    expect(old.supersededBy).toBe(dec2.id);
  });
});
