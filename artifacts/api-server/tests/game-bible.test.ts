/**
 * Phase 1 — Game Bible tests
 *
 * Verifies generation, persistence, staleness tracking, and upsert semantics.
 */

import { describe, it, expect, beforeEach } from "vitest";
import type { ProjectIntelligenceStore } from "@workspace/game-dev-core";
import {
  generateVision,
  generateRequirements,
  generateDecisions,
  generateDevelopmentStatus,
  generateSystems,
} from "../src/infrastructure/intelligence/game-bible-generator.js";
import { makeStore, PROJECT_FIXTURE, REQUIREMENT_FIXTURE, DECISION_FIXTURE } from "./helpers.js";

describe("GameBibleRepository + Generator", () => {
  let store: ProjectIntelligenceStore;
  let projectId: string;

  beforeEach(async () => {
    store = makeStore();
    const p = await store.projects.create(PROJECT_FIXTURE);
    projectId = p.id;
  });

  it("returns null when no sections exist", async () => {
    const bible = await store.gameBible.findByProject(projectId);
    expect(bible).toBeNull();
  });

  it("generates and persists a vision section", async () => {
    const project = await store.projects.findById(projectId);
    const section = generateVision(project!);
    expect(section.type).toBe("vision");
    expect(section.content).toContain("Hollow Depths");
    await store.gameBible.upsertSection({ ...section, projectId });
    const fetched = await store.gameBible.findSection(projectId, "vision");
    expect(fetched).not.toBeNull();
    expect(fetched!.content).toContain("Hollow Depths");
  });

  it("generates requirements section with tabular content", async () => {
    const project = await store.projects.findById(projectId);
    const req = await store.requirements.create({ ...REQUIREMENT_FIXTURE, projectId });
    const reqs = await store.requirements.findByProject(projectId);
    const section = generateRequirements(project!, reqs);
    expect(section.type).toBe("requirements");
    expect(section.content).toContain(req.id);
    expect(section.content).toContain("player can swim");
  });

  it("generates decisions section", async () => {
    const project = await store.projects.findById(projectId);
    const dec = await store.decisions.create({ ...DECISION_FIXTURE, projectId });
    const decisions = await store.decisions.findByProject(projectId);
    const section = generateDecisions(project!, decisions);
    expect(section.content).toContain(dec.id);
    expect(section.content).toContain("Godot");
  });

  it("generates development status section", async () => {
    const project = await store.projects.findById(projectId);
    const section = generateDevelopmentStatus(project!, 10, 5, 3, 2);
    expect(section.type).toBe("development_status");
    expect(section.content).toContain("50%");
  });

  it("generates systems section from requirements", async () => {
    const project = await store.projects.findById(projectId);
    await store.requirements.create({ ...REQUIREMENT_FIXTURE, projectId });
    const reqs = await store.requirements.findByProject(projectId);
    const section = generateSystems(project!, reqs);
    expect(section.type).toBe("systems");
    expect(section.content).toContain("movement");
    expect(section.content).toContain("physics");
  });

  it("returns full game bible after multiple upserts", async () => {
    const project = await store.projects.findById(projectId);
    const reqs = await store.requirements.findByProject(projectId);
    const decisions = await store.decisions.findByProject(projectId);

    await store.gameBible.upsertSection({ ...generateVision(project!), projectId });
    await store.gameBible.upsertSection({ ...generateRequirements(project!, reqs), projectId });
    await store.gameBible.upsertSection({ ...generateDecisions(project!, decisions), projectId });

    const bible = await store.gameBible.findByProject(projectId);
    expect(bible).not.toBeNull();
    expect(bible!.sections["vision"]).toBeDefined();
    expect(bible!.sections["requirements"]).toBeDefined();
    expect(bible!.sections["decisions"]).toBeDefined();
  });

  it("marks sections stale", async () => {
    const project = await store.projects.findById(projectId);
    await store.gameBible.upsertSection({ ...generateVision(project!), projectId });

    const before = await store.gameBible.findSection(projectId, "vision");
    expect(before!.stale).toBe(false);

    await store.gameBible.markStale(projectId, ["vision"]);
    const after = await store.gameBible.findSection(projectId, "vision");
    expect(after!.stale).toBe(true);
  });

  it("upserts overwrite previous content", async () => {
    const project = await store.projects.findById(projectId);
    const first = generateVision(project!);
    await store.gameBible.upsertSection({ ...first, projectId });

    const second = { ...first, title: "Updated Vision", content: "New content", projectId };
    await store.gameBible.upsertSection(second);

    const fetched = await store.gameBible.findSection(projectId, "vision");
    expect(fetched!.title).toBe("Updated Vision");
    expect(fetched!.content).toBe("New content");
  });
});
