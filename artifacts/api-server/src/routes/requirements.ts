import { Router, type IRouter } from "express";
import { getStore } from "../infrastructure/store.js";

const router: IRouter = Router();

/** GET /api/projects/:projectId/requirements */
router.get("/projects/:projectId/requirements", async (req, res, next) => {
  try {
    const reqs = await getStore().requirements.findByProject(req.params["projectId"]!);
    res.json(reqs);
  } catch (err) { next(err); }
});

/** POST /api/projects/:projectId/requirements */
router.post("/projects/:projectId/requirements", async (req, res, next) => {
  try {
    const req_ = await getStore().requirements.create({
      ...req.body,
      projectId: req.params["projectId"]!,
    });
    res.status(201).json(req_);
  } catch (err) { next(err); }
});

/** GET /api/projects/:projectId/requirements/:id */
router.get("/projects/:projectId/requirements/:id", async (req, res, next) => {
  try {
    const req_ = await getStore().requirements.findById(req.params["id"]!);
    if (!req_) { res.status(404).json({ error: "Requirement not found" }); return; }
    res.json(req_);
  } catch (err) { next(err); }
});

/** PATCH /api/projects/:projectId/requirements/:id */
router.patch("/projects/:projectId/requirements/:id", async (req, res, next) => {
  try {
    const req_ = await getStore().requirements.update(req.params["id"]!, req.body);
    res.json(req_);
  } catch (err) { next(err); }
});

/** POST /api/projects/:projectId/requirements/:id/deprecate */
router.post("/projects/:projectId/requirements/:id/deprecate", async (req, res, next) => {
  try {
    const { supersededBy, reason } = req.body;
    const req_ = await getStore().requirements.deprecate(req.params["id"]!, supersededBy, reason);
    res.json(req_);
  } catch (err) { next(err); }
});

/** GET /api/projects/:projectId/requirements/:id/revisions */
router.get("/projects/:projectId/requirements/:id/revisions", async (req, res, next) => {
  try {
    const revisions = await getStore().requirements.revisions(req.params["id"]!);
    res.json(revisions);
  } catch (err) { next(err); }
});

export default router;
