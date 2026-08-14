/**
 * PostgreSQL integration tests — Drizzle repositories against a real database.
 *
 * Environment requirement: DATABASE_URL must point to a provisioned PostgreSQL
 * instance with the Phase 1 schema already applied (via `pnpm --filter
 * @workspace/db run migrate` or `pnpm --filter @workspace/db run push`).
 *
 * If DATABASE_URL is absent, the suite is skipped cleanly rather than faked.
 *
 * These tests validate:
 *   - project insert + read-back
 *   - requirement persistence (REQ-* ID format)
 *   - decision persistence (DEC-* ID format)
 *   - relationship persistence + graph traversal
 *   - history record + retrieval
 *   - game bible persist → stale → regenerate cycle
 */

import { describe, it, expect, beforeAll, afterAll } from "vitest";

// ── Skip the entire suite if no DATABASE_URL is present ─────────────────────
const HAS_DB = Boolean(process.env["DATABASE_URL"]);

// ── Unique run prefix so parallel CI runs don't interfere ───────────────────
const RUN_ID = `pg-test-${Date.now()}`;

// ── Lazily imported store (only when DATABASE_URL is set) ────────────────────
let store: import("@workspace/game-dev-core").ProjectIntelligenceStore;

// ── Cleanup tracking ─────────────────────────────────────────────────────────
const createdProjectIds: string[] = [];

describe.skipIf(!HAS_DB)("PostgreSQL integration — Drizzle repositories", () => {
  beforeAll(async () => {
    // Dynamic import avoids loading @workspace/db when DATABASE_URL is absent.
    const { createDrizzleStore } = await import(
      "../src/infrastructure/db/store.js"
    );
    store = createDrizzleStore();
  });

  afterAll(async () => {
    // Best-effort cleanup: remove created projects and dependent rows.
    // Deletion order respects FK constraints (children before parent).
    if (!store) return;
    const { db, pool } = await import("@workspace/db");
    const {
      requirementsTable, decisionsTable, relationshipsTable,
      changesTable, commitsTable, gameBibleSectionsTable,
      requirementRevisionsTable, decisionRevisionsTable,
      tasksTable, workOrdersTable, evidenceTable,
    } = await import("@workspace/db/schema");
    const { inArray } = await import("drizzle-orm");

    if (!createdProjectIds.length) return;

    // Delete children first
    await db.delete(requirementRevisionsTable);
    await db.delete(decisionRevisionsTable);
    for (const pid of createdProjectIds) {
      await db.delete(requirementsTable).where(
        (await import("drizzle-orm")).eq(requirementsTable.projectId, pid),
      );
      await db.delete(decisionsTable).where(
        (await import("drizzle-orm")).eq(decisionsTable.projectId, pid),
      );
      await db.delete(relationshipsTable).where(
        (await import("drizzle-orm")).eq(relationshipsTable.projectId, pid),
      );
      await db.delete(changesTable).where(
        (await import("drizzle-orm")).eq(changesTable.projectId, pid),
      );
      await db.delete(commitsTable).where(
        (await import("drizzle-orm")).eq(commitsTable.projectId, pid),
      );
      await db.delete(gameBibleSectionsTable).where(
        (await import("drizzle-orm")).eq(gameBibleSectionsTable.projectId, pid),
      );
      await db.delete(tasksTable).where(
        (await import("drizzle-orm")).eq(tasksTable.projectId, pid),
      );
      await db.delete(workOrdersTable).where(
        (await import("drizzle-orm")).eq(workOrdersTable.projectId, pid),
      );
      await db.delete(evidenceTable).where(
        (await import("drizzle-orm")).eq(evidenceTable.projectId, pid),
      );
    }
    const { projectsTable } = await import("@workspace/db/schema");
    await db.delete(projectsTable).where(inArray(projectsTable.id, createdProjectIds));

    await pool.end();
  });

  // ── Helpers ───────────────────────────────────────────────────────────────

  async function createProject(suffix: string) {
    const project = await store.projects.create({
      name: `${RUN_ID}-${suffix}`,
      description: "Integration test project",
      status: "active",
      engine: "godot",
      visibility: "private",
    });
    createdProjectIds.push(project.id);
    return project;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 1. Project insert + read-back
  // ─────────────────────────────────────────────────────────────────────────

  it("inserts a project and reads it back with identical fields", async () => {
    const project = await createProject("proj-rw");

    const found = await store.projects.findById(project.id);
    expect(found).not.toBeNull();
    expect(found!.id).toBe(project.id);
    expect(found!.name).toBe(project.name);
    expect(found!.status).toBe("active");
    expect(found!.engine).toBe("godot");
  });

  it("lists a project in findByStatus results", async () => {
    const project = await createProject("proj-list");

    const results = await store.projects.findAll({ status: "active" });
    expect(results.some((p) => p.id === project.id)).toBe(true);
  });

  // ─────────────────────────────────────────────────────────────────────────
  // 2. Requirement persistence (REQ-* format IDs)
  // ─────────────────────────────────────────────────────────────────────────

  it("persists a requirement and reads it back with a REQ-* ID", async () => {
    const project = await createProject("req");

    const req = await store.requirements.create({
      projectId: project.id,
      title: "Player can jump",
      description: "The player character must be able to jump over obstacles.",
      type: "functional",
      status: "proposed",
      priority: "high",
      source: "design-doc",
      affectedSystems: ["movement"],
      relatedDecisions: [],
      implementationRefs: [],
      tests: [],
      evidence: [],
    });

    // ID must follow the REQ-FUNC-NNN pattern
    expect(req.id).toMatch(/^REQ-FUNC-\d+$/);

    const found = await store.requirements.findById(req.id);
    expect(found).not.toBeNull();
    expect(found!.title).toBe("Player can jump");
    expect(found!.type).toBe("functional");
    expect(found!.affectedSystems).toContain("movement");
  });

  // ─────────────────────────────────────────────────────────────────────────
  // 3. Decision persistence (DEC-* format IDs)
  // ─────────────────────────────────────────────────────────────────────────

  it("persists a decision and reads it back with a DEC-* ID", async () => {
    const project = await createProject("dec");

    const dec = await store.decisions.create({
      projectId: project.id,
      title: "Use Godot 4 physics engine",
      context: "Need a reliable physics system for platformer mechanics.",
      rationale: "Godot 4 built-in physics is mature and well-documented.",
      category: "technical",
      status: "accepted",
      riskLevel: "low",
      source: "team",
      affectedSystems: ["movement", "collision"],
      relatedRequirements: [],
      supersedes: [],
    });

    expect(dec.id).toMatch(/^DEC-\d{4}$/);

    const found = await store.decisions.findById(dec.id);
    expect(found).not.toBeNull();
    expect(found!.title).toBe("Use Godot 4 physics engine");
    expect(found!.status).toBe("accepted");
    expect(found!.affectedSystems).toContain("movement");
  });

  // ─────────────────────────────────────────────────────────────────────────
  // 4. Relationship persistence + graph traversal
  // ─────────────────────────────────────────────────────────────────────────

  it("persists a relationship and traverses inbound/outbound edges", async () => {
    const project = await createProject("graph");

    const req = await store.requirements.create({
      projectId: project.id,
      title: "Combat system",
      description: "Combat mechanics",
      type: "functional",
      status: "proposed",
      priority: "high",
      source: "design",
      affectedSystems: [],
      relatedDecisions: [],
      implementationRefs: [],
      tests: [],
      evidence: [],
    });

    const dec = await store.decisions.create({
      projectId: project.id,
      title: "Use hitbox system",
      context: "Combat requires hitboxes",
      rationale: "Standard approach for 2D games",
      category: "technical",
      status: "accepted",
      riskLevel: "low",
      source: "team",
      affectedSystems: [],
      relatedRequirements: [],
      supersedes: [],
    });

    const rel = await store.graph.addRelationship({
      projectId: project.id,
      from: { kind: "requirement", id: req.id },
      type: "implemented_by",
      to: { kind: "decision", id: dec.id },
      createdBy: "test",
    });

    expect(rel.id).toBeTruthy();

    // Outbound from requirement → should find the relationship
    const outbound = await store.graph.outbound(
      { kind: "requirement", id: req.id },
      "implemented_by",
    );
    expect(outbound).toHaveLength(1);
    expect(outbound[0]!.to.id).toBe(dec.id);

    // Inbound to decision ← should find the relationship
    const inbound = await store.graph.inbound(
      { kind: "decision", id: dec.id },
      "implemented_by",
    );
    expect(inbound).toHaveLength(1);
    expect(inbound[0]!.from.id).toBe(req.id);

    // impactedBy: entities reachable from requirement via outbound edges
    const impacted = await store.graph.impactedBy({ kind: "requirement", id: req.id });
    expect(impacted.some((e) => e.id === dec.id)).toBe(true);
  });

  // ─────────────────────────────────────────────────────────────────────────
  // 5. History — record + retrieve
  // ─────────────────────────────────────────────────────────────────────────

  it("records a change and retrieves it for the project and entity", async () => {
    const project = await createProject("history");

    const change = await store.history.recordChange({
      projectId: project.id,
      category: "requirement_created",
      subject: { kind: "requirement", id: "REQ-FUNC-001" },
      summary: "Created initial jump requirement",
      initiatedBy: "test-user",
    });

    expect(change.id).toBeTruthy();
    expect(change.category).toBe("requirement_created");

    // changesForProject
    const projectChanges = await store.history.changesForProject(project.id);
    expect(projectChanges.some((c) => c.id === change.id)).toBe(true);

    // changesForEntity
    const entityChanges = await store.history.changesForEntity({
      kind: "requirement",
      id: "REQ-FUNC-001",
    });
    expect(entityChanges.some((c) => c.id === change.id)).toBe(true);

    // timeline
    const timeline = await store.history.timeline(project.id);
    expect(timeline.some((e) => e.id === change.id)).toBe(true);
  });

  it("records a commit and finds it by SHA prefix", async () => {
    const project = await createProject("commit");

    const commit = await store.history.recordCommit({
      projectId: project.id,
      sha: "abc123def456",
      message: "Initial commit",
      author: "dev@example.com",
      branch: "main",
      changeIds: [],
      touchedEntities: [],
      committedAt: new Date().toISOString(),
      source: "human",
    });

    const found = await store.history.findCommit(project.id, "abc123");
    expect(found).not.toBeNull();
    expect(found!.sha).toBe("abc123def456");
    expect(found!.message).toBe("Initial commit");
  });

  // ─────────────────────────────────────────────────────────────────────────
  // 6. Game Bible — persist → stale → regenerate cycle
  // ─────────────────────────────────────────────────────────────────────────

  it("persists a Game Bible section and reads it back", async () => {
    const project = await createProject("bible-persist");
    const now = new Date().toISOString();

    await store.gameBible.upsertSection({
      projectId: project.id,
      type: "vision",
      title: "Game Vision",
      content: "# Vision\nA dark fantasy platformer with souls-like combat.",
      sourceEntityIds: [],
      generatedAt: now,
      generatedBy: "template",
      stale: false,
    });

    const section = await store.gameBible.findSection(project.id, "vision");
    expect(section).not.toBeNull();
    expect(section!.type).toBe("vision");
    expect(section!.stale).toBe(false);
    expect(section!.content).toContain("dark fantasy");
  });

  it("marks a Game Bible section stale after a project change", async () => {
    const project = await createProject("bible-stale");
    const now = new Date().toISOString();

    // 1. Persist a fresh bible section
    await store.gameBible.upsertSection({
      projectId: project.id,
      type: "requirements",
      title: "Requirements",
      content: "# Requirements\n- REQ-FUNC-001: Player can jump",
      sourceEntityIds: ["REQ-FUNC-001"],
      generatedAt: now,
      generatedBy: "template",
      stale: false,
    });

    // 2. Simulate a project change → mark stale
    await store.gameBible.markStale(project.id, ["requirements"]);

    const stale = await store.gameBible.findSection(project.id, "requirements");
    expect(stale!.stale).toBe(true);

    // 3. Regenerate — upsert replaces content, clears stale flag
    const refreshed = new Date().toISOString();
    await store.gameBible.upsertSection({
      projectId: project.id,
      type: "requirements",
      title: "Requirements",
      content: "# Requirements\n- REQ-FUNC-001: Player can jump\n- REQ-FUNC-002: Player can double-jump",
      sourceEntityIds: ["REQ-FUNC-001", "REQ-FUNC-002"],
      generatedAt: refreshed,
      generatedBy: "template",
      stale: false,
    });

    const current = await store.gameBible.findSection(project.id, "requirements");
    expect(current!.stale).toBe(false);
    expect(current!.content).toContain("double-jump");
    expect(current!.sourceEntityIds).toContain("REQ-FUNC-002");
  });

  it("assembles a full GameBible from multiple sections", async () => {
    const project = await createProject("bible-full");
    const now = new Date().toISOString();

    const sectionTypes = ["vision", "requirements", "decisions"] as const;
    for (const type of sectionTypes) {
      await store.gameBible.upsertSection({
        projectId: project.id,
        type,
        title: `${type} section`,
        content: `# ${type}`,
        sourceEntityIds: [],
        generatedAt: now,
        generatedBy: "template",
        stale: false,
      });
    }

    const bible = await store.gameBible.findByProject(project.id);
    expect(bible).not.toBeNull();
    expect(bible!.sections["vision"]).toBeDefined();
    expect(bible!.sections["requirements"]).toBeDefined();
    expect(bible!.sections["decisions"]).toBeDefined();
    expect(bible!.hasStaleSection).toBe(false);
  });
});

// ── Document environment requirement when DATABASE_URL is absent ─────────────

describe.skipIf(HAS_DB)("PostgreSQL integration — environment not available", () => {
  it("skips because DATABASE_URL is not set", () => {
    console.info(
      [
        "",
        "  PostgreSQL integration tests SKIPPED.",
        "  To run them, provision a PostgreSQL database and set DATABASE_URL.",
        "  Then apply the schema: pnpm --filter @workspace/db run migrate",
        "",
      ].join("\n"),
    );
    expect(true).toBe(true);
  });
});
