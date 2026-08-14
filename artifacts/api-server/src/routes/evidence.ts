import { Router, type IRouter } from "express";
import { getStore } from "../infrastructure/store.js";
import type { EvidenceType, EvidenceStatus } from "@workspace/game-dev-core";

const router: IRouter = Router();

/** GET /api/projects/:projectId/evidence */
router.get("/projects/:projectId/evidence", async (req, res, next) => {
  try {
    const { type, status } = req.query as { type?: EvidenceType; status?: EvidenceStatus };
    const evidence = await getStore().evidence.findByProject(
      req.params["projectId"]!,
      { type, status },
    );
    res.json(evidence);
  } catch (err) { next(err); }
});

/** POST /api/projects/:projectId/evidence */
router.post("/projects/:projectId/evidence", async (req, res, next) => {
  try {
    const ev = await getStore().evidence.create({
      ...req.body,
      projectId: req.params["projectId"]!,
    });
    res.status(201).json(ev);
  } catch (err) { next(err); }
});

/** GET /api/projects/:projectId/evidence/:id */
router.get("/projects/:projectId/evidence/:id", async (req, res, next) => {
  try {
    const ev = await getStore().evidence.findById(req.params["id"]!);
    if (!ev) { res.status(404).json({ error: "Evidence not found" }); return; }
    res.json(ev);
  } catch (err) { next(err); }
});

/** PATCH /api/projects/:projectId/evidence/:id */
router.patch("/projects/:projectId/evidence/:id", async (req, res, next) => {
  try {
    const ev = await getStore().evidence.update(req.params["id"]!, req.body);
    res.json(ev);
  } catch (err) { next(err); }
});

/** POST /api/projects/:projectId/evidence/:id/verify */
router.post("/projects/:projectId/evidence/:id/verify", async (req, res, next) => {
  try {
    const { verifiedBy, notes } = req.body;
    const ev = await getStore().evidence.humanVerify(req.params["id"]!, verifiedBy, notes);
    res.json(ev);
  } catch (err) { next(err); }
});

export default router;
