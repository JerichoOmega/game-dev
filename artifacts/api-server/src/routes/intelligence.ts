import { Router, type IRouter } from "express";
import { getStore } from "../infrastructure/store.js";
import { ProjectIntelligenceService } from "../infrastructure/intelligence/service.js";
import {
  generateVision,
  generateRequirements,
  generateDecisions,
  generateDevelopmentStatus,
  generateSystems,
} from "../infrastructure/intelligence/game-bible-generator.js";
import type { GameBibleSectionType } from "@workspace/game-dev-core";

const router: IRouter = Router();

function svc() {
  return new ProjectIntelligenceService(getStore());
}

/** GET /api/projects/:projectId/intelligence/health */
router.get("/projects/:projectId/intelligence/health", async (req, res, next) => {
  try {
    const summary = await svc().healthSummary(req.params["projectId"]!);
    res.json(summary);
  } catch (err) { next(err); }
});

/** GET /api/projects/:projectId/intelligence/overview */
router.get("/projects/:projectId/intelligence/overview", async (req, res, next) => {
  try {
    const overview = await svc().overview(req.params["projectId"]!);
    res.json(overview);
  } catch (err) { next(err); }
});

/** GET /api/projects/:projectId/intelligence/work-queue */
router.get("/projects/:projectId/intelligence/work-queue", async (req, res, next) => {
  try {
    const workQueue = await svc().workQueue(req.params["projectId"]!);
    res.json(workQueue);
  } catch (err) { next(err); }
});

/** GET /api/projects/:projectId/intelligence/systems */
router.get("/projects/:projectId/intelligence/systems", async (req, res, next) => {
  try {
    const systems = await svc().systemSummaries(req.params["projectId"]!);
    res.json(systems);
  } catch (err) { next(err); }
});

/** GET /api/projects/:projectId/intelligence/timeline */
router.get("/projects/:projectId/intelligence/timeline", async (req, res, next) => {
  try {
    const { since, limit } = req.query as { since?: string; limit?: string };
    const entries = await svc().timeline(
      req.params["projectId"]!,
      since,
      limit ? Number(limit) : 50,
    );
    res.json(entries);
  } catch (err) { next(err); }
});

/** GET /api/projects/:projectId/intelligence/agent-runs */
router.get("/projects/:projectId/intelligence/agent-runs", async (req, res, next) => {
  try {
    const runs = await svc().activeAgentRuns(req.params["projectId"]!);
    res.json(runs);
  } catch (err) { next(err); }
});

/** GET /api/projects/:projectId/intelligence/pending-approvals */
router.get("/projects/:projectId/intelligence/pending-approvals", async (req, res, next) => {
  try {
    const approvals = await svc().pendingApprovals(req.params["projectId"]!);
    res.json(approvals);
  } catch (err) { next(err); }
});

/** POST /api/projects/:projectId/intelligence/impact */
router.post("/projects/:projectId/intelligence/impact", async (req, res, next) => {
  try {
    const result = await svc().analyzeChangeImpact(req.body);
    res.json(result);
  } catch (err) { next(err); }
});

/** POST /api/projects/:projectId/intelligence/agent-context */
router.post("/projects/:projectId/intelligence/agent-context", async (req, res, next) => {
  try {
    const { workOrderId } = req.body;
    const ctx = await svc().buildAgentContext(req.params["projectId"]!, workOrderId);
    res.json(ctx);
  } catch (err) { next(err); }
});

// ── Game Bible ─────────────────────────────────────────────────────────────

/** GET /api/projects/:projectId/game-bible */
router.get("/projects/:projectId/game-bible", async (req, res, next) => {
  try {
    const bible = await getStore().gameBible.findByProject(req.params["projectId"]!);
    if (!bible) { res.status(404).json({ error: "Game Bible not found — regenerate first" }); return; }
    res.json(bible);
  } catch (err) { next(err); }
});

/** POST /api/projects/:projectId/game-bible/generate — regenerate sections */
router.post("/projects/:projectId/game-bible/generate", async (req, res, next) => {
  try {
    const { projectId } = req.params;
    const store = getStore();
    const sections: GameBibleSectionType[] | undefined = req.body.sections;

    const [project, reqs, decisions, tasks] = await Promise.all([
      store.projects.findById(projectId!),
      store.requirements.findByProject(projectId!),
      store.decisions.findByProject(projectId!),
      store.tasks.findByProject(projectId!),
    ]);
    if (!project) { res.status(404).json({ error: "Project not found" }); return; }

    const all: GameBibleSectionType[] = ["vision", "requirements", "decisions", "development_status", "systems"];
    const toGenerate = sections ?? all;

    const reqCount = reqs.length;
    const implementedCount = reqs.filter((r) => r.status === "implemented" || r.status === "verified").length;
    const verifiedCount = reqs.filter((r) => r.status === "verified").length;
    const openTaskCount = tasks.filter((t) => t.status !== "done" && t.status !== "cancelled").length;

    const upserted: string[] = [];
    for (const type of toGenerate) {
      let section;
      if (type === "vision")             section = generateVision(project);
      else if (type === "requirements")  section = generateRequirements(project, reqs);
      else if (type === "decisions")     section = generateDecisions(project, decisions);
      else if (type === "development_status") section = generateDevelopmentStatus(project, reqCount, implementedCount, verifiedCount, openTaskCount);
      else if (type === "systems")       section = generateSystems(project, reqs);
      else continue;
      await store.gameBible.upsertSection(section);
      upserted.push(type);
    }

    const bible = await store.gameBible.findByProject(projectId!);
    res.json({ generated: upserted, bible });
  } catch (err) { next(err); }
});

/** POST /api/projects/:projectId/game-bible/mark-stale */
router.post("/projects/:projectId/game-bible/mark-stale", async (req, res, next) => {
  try {
    const { types } = req.body as { types: GameBibleSectionType[] };
    await getStore().gameBible.markStale(req.params["projectId"]!, types);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ── History ────────────────────────────────────────────────────────────────

/** GET /api/projects/:projectId/history */
router.get("/projects/:projectId/history", async (req, res, next) => {
  try {
    const { limit } = req.query as { limit?: string };
    const changes = await getStore().history.changesForProject(
      req.params["projectId"]!,
      limit ? Number(limit) : 100,
    );
    res.json(changes);
  } catch (err) { next(err); }
});

/** POST /api/projects/:projectId/history/changes */
router.post("/projects/:projectId/history/changes", async (req, res, next) => {
  try {
    const change = await getStore().history.recordChange({
      ...req.body,
      projectId: req.params["projectId"]!,
    });
    res.status(201).json(change);
  } catch (err) { next(err); }
});

/** POST /api/projects/:projectId/history/commits */
router.post("/projects/:projectId/history/commits", async (req, res, next) => {
  try {
    const commit = await getStore().history.recordCommit({
      ...req.body,
      projectId: req.params["projectId"]!,
    });
    res.status(201).json(commit);
  } catch (err) { next(err); }
});

export default router;
