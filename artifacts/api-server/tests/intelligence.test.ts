/**
 * Phase 1 — ProjectIntelligenceService tests
 *
 * Verifies the high-level intelligence queries that compose repositories.
 */

import { describe, it, expect, beforeEach } from "vitest";
import type { ProjectIntelligenceStore } from "@workspace/game-dev-core";
import { ProjectIntelligenceService } from "../src/infrastructure/intelligence/service.js";
import { makeStore, PROJECT_FIXTURE, REQUIREMENT_FIXTURE, DECISION_FIXTURE } from "./helpers.js";

describe("ProjectIntelligenceService", () => {
  let store: ProjectIntelligenceStore;
  let svc: ProjectIntelligenceService;
  let projectId: string;

  beforeEach(async () => {
    store = makeStore();
    svc = new ProjectIntelligenceService(store);
    const p = await store.projects.create(PROJECT_FIXTURE);
    projectId = p.id;
  });

  describe("healthSummary", () => {
    it("returns zero counts for an empty project", async () => {
      const summary = await svc.healthSummary(projectId);
      expect(summary.projectId).toBe(projectId);
      expect(summary.activeRequirements).toBe(0);
      expect(summary.openTasks).toBe(0);
      expect(summary.pendingApprovals).toBe(0);
    });

    it("counts active requirements correctly", async () => {
      await store.requirements.create({ ...REQUIREMENT_FIXTURE, projectId });
      await store.requirements.create({ ...REQUIREMENT_FIXTURE, projectId, title: "Req 2", status: "draft" });
      const summary = await svc.healthSummary(projectId);
      expect(summary.activeRequirements).toBe(1);
    });

    it("counts implemented and verified requirements", async () => {
      await store.requirements.create({ ...REQUIREMENT_FIXTURE, projectId, status: "implemented" });
      await store.requirements.create({ ...REQUIREMENT_FIXTURE, projectId, status: "verified", title: "R2" });
      const summary = await svc.healthSummary(projectId);
      expect(summary.implementedRequirements).toBe(1);
      expect(summary.verifiedRequirements).toBe(1);
    });

    it("counts pending approvals", async () => {
      await store.approvals.createRequest({
        projectId,
        subjectId: "wo_123",
        subjectType: "work_order",
        title: "Approve physics rewrite",
        description: "Requires rebuilding the physics system.",
        riskLevel: "red",
        requestedBy: "agent:architect",
        status: "pending",
      });
      const summary = await svc.healthSummary(projectId);
      expect(summary.pendingApprovals).toBe(1);
    });
  });

  describe("overview", () => {
    it("projects persisted Genesis-provenanced identity and current work", async () => {
      const coreLoop = await store.requirements.create({
        ...REQUIREMENT_FIXTURE,
        projectId,
        title: "Core roguelite gameplay loop",
        description: "Explore, choose a route, and survive the descent.",
        source: "genesis:core_loop",
        affectedSystems: ["roguelite"],
      });
      await store.requirements.create({
        ...REQUIREMENT_FIXTURE,
        projectId,
        title: "Core player experience",
        description: "Players feel clever and tense while making risky choices.",
        source: "genesis:player_promise",
        affectedSystems: ["roguelite", "ux"],
      });
      const task = await store.tasks.create({
        projectId,
        title: "Prototype the first descent",
        description: "Build the first playable slice.",
        type: "implementation",
        status: "in_progress",
        priority: "high",
        targets: [{ kind: "requirement", id: coreLoop.id }],
        blockedBy: [],
      });
      await store.decisions.create({
        ...DECISION_FIXTURE,
        projectId,
        title: "Use authored route seeds",
      });

      const overview = await svc.overview(projectId);

      expect(overview.project.id).toBe(projectId);
      expect(overview.identity.genre).toBe("roguelite");
      expect(overview.identity.playerPromise).toContain("clever and tense");
      expect(overview.identity.coreLoop).toContain("survive the descent");
      expect(overview.development.phase).toBe("Active build");
      expect(overview.development.currentMilestone).toBe("Prototype the first descent");
      expect(overview.activeTasks.map((item) => item.id)).toContain(task.id);
      expect(overview.importantDecisions).toHaveLength(1);
      expect(overview.health.projectId).toBe(projectId);
    });

    it("returns a useful persisted overview for an empty project", async () => {
      const overview = await svc.overview(projectId);

      expect(overview.identity).toEqual({});
      expect(overview.development.phase).toBe("Discovery");
      expect(overview.development.roadmap).toEqual([]);
      expect(overview.recentChanges).toEqual([]);
    });
  });

  describe("systemSummaries", () => {
    it("derives systems from requirement affectedSystems", async () => {
      await store.requirements.create({ ...REQUIREMENT_FIXTURE, projectId });
      const summaries = await svc.systemSummaries(projectId);
      expect(summaries.length).toBeGreaterThan(0);
      const slugs = summaries.map((s) => s.slug);
      expect(slugs).toContain("movement");
      expect(slugs).toContain("physics");
    });

    it("returns empty array when no requirements exist", async () => {
      const summaries = await svc.systemSummaries(projectId);
      expect(summaries).toHaveLength(0);
    });
  });

  describe("timeline", () => {
    it("returns entries from history in reverse chronological order", async () => {
      const req = await store.requirements.create({ ...REQUIREMENT_FIXTURE, projectId });
      await store.history.recordChange({
        projectId,
        category: "requirement_added",
        subject: { kind: "requirement", id: req.id },
        summary: "REQ added",
        initiatedBy: "user:alice",
      });
      const entries = await svc.timeline(projectId);
      expect(entries.length).toBeGreaterThan(0);
      expect(entries[0]!.type).toBe("change");
    });
  });

  describe("pendingApprovals", () => {
    it("returns only pending requests", async () => {
      await store.approvals.createRequest({
        projectId,
        subjectId: "wo_1",
        subjectType: "work_order",
        title: "Approve X",
        description: "...",
        riskLevel: "red",
        requestedBy: "agent:director",
        status: "pending",
      });
      const req2 = await store.approvals.createRequest({
        projectId,
        subjectId: "wo_2",
        subjectType: "work_order",
        title: "Approve Y",
        description: "...",
        riskLevel: "yellow",
        requestedBy: "agent:director",
        status: "pending",
      });
      // Approve req2 so it's no longer pending
      await store.approvals.decide(req2.id, {
        requestId: req2.id,
        decision: "approved",
        decidedBy: "user:lead",
        notes: "Looks good.",
      });
      const pending = await svc.pendingApprovals(projectId);
      expect(pending).toHaveLength(1);
      expect(pending[0]!.subjectId).toBe("wo_1");
    });
  });

  describe("analyzeChangeImpact", () => {
    it("returns low risk when no relationships exist", async () => {
      const req = await store.requirements.create({ ...REQUIREMENT_FIXTURE, projectId });
      const result = await svc.analyzeChangeImpact({
        subject: { kind: "requirement", id: req.id },
        proposedChange: "Change the swimming mechanic",
      });
      expect(result.overallRiskLevel).toBe("low");
      expect(result.affectedEntities).toHaveLength(0);
    });

    it("identifies affected entities through graph traversal", async () => {
      const req = await store.requirements.create({ ...REQUIREMENT_FIXTURE, projectId });
      const dec = await store.decisions.create({ ...DECISION_FIXTURE, projectId });
      await store.graph.addRelationship({
        projectId,
        from: { kind: "requirement", id: req.id },
        type: "references",
        to: { kind: "decision", id: dec.id },
        createdBy: "test",
      });
      const result = await svc.analyzeChangeImpact({
        subject: { kind: "requirement", id: req.id },
        proposedChange: "Modify swimming mechanic",
      });
      expect(result.affectedEntities.length).toBeGreaterThan(0);
    });
  });
});
