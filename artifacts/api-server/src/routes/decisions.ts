import { Router, type IRouter } from "express";
import { getStore } from "../infrastructure/store.js";

const router: IRouter = Router();

/** GET /api/projects/:projectId/decisions */
router.get("/projects/:projectId/decisions", async (req, res, next) => {
  try {
    const decisions = await getStore().decisions.findByProject(req.params["projectId"]!);
    res.json(decisions);
  } catch (err) { next(err); }
});

/** POST /api/projects/:projectId/decisions */
router.post("/projects/:projectId/decisions", async (req, res, next) => {
  try {
    const decision = await getStore().decisions.create({
      ...req.body,
      projectId: req.params["projectId"]!,
    });
    res.status(201).json(decision);
  } catch (err) { next(err); }
});

/** GET /api/projects/:projectId/decisions/:id */
router.get("/projects/:projectId/decisions/:id", async (req, res, next) => {
  try {
    const decision = await getStore().decisions.findById(req.params["id"]!);
    if (!decision) { res.status(404).json({ error: "Decision not found" }); return; }
    res.json(decision);
  } catch (err) { next(err); }
});

/** PATCH /api/projects/:projectId/decisions/:id */
router.patch("/projects/:projectId/decisions/:id", async (req, res, next) => {
  try {
    const decision = await getStore().decisions.update(req.params["id"]!, req.body);
    res.json(decision);
  } catch (err) { next(err); }
});

/** POST /api/projects/:projectId/decisions/:id/supersede */
router.post("/projects/:projectId/decisions/:id/supersede", async (req, res, next) => {
  try {
    const { newDecisionId, reason } = req.body;
    const decision = await getStore().decisions.supersede(req.params["id"]!, newDecisionId, reason);
    res.json(decision);
  } catch (err) { next(err); }
});

/** GET /api/projects/:projectId/decisions/:id/revisions */
router.get("/projects/:projectId/decisions/:id/revisions", async (req, res, next) => {
  try {
    const revisions = await getStore().decisions.revisions(req.params["id"]!);
    res.json(revisions);
  } catch (err) { next(err); }
});

export default router;
