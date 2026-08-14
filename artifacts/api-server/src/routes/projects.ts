import { Router, type IRouter } from "express";
import { getStore } from "../infrastructure/store.js";

const router: IRouter = Router();

/** GET /api/projects */
router.get("/projects", async (_req, res, next) => {
  try {
    const projects = await getStore().projects.findAll();
    res.json(projects);
  } catch (err) { next(err); }
});

/** POST /api/projects */
router.post("/projects", async (req, res, next) => {
  try {
    const project = await getStore().projects.create(req.body);
    res.status(201).json(project);
  } catch (err) { next(err); }
});

/** GET /api/projects/:id */
router.get("/projects/:id", async (req, res, next) => {
  try {
    const project = await getStore().projects.findById(req.params["id"]!);
    if (!project) { res.status(404).json({ error: "Project not found" }); return; }
    res.json(project);
  } catch (err) { next(err); }
});

/** PATCH /api/projects/:id */
router.patch("/projects/:id", async (req, res, next) => {
  try {
    const project = await getStore().projects.update(req.params["id"]!, req.body);
    res.json(project);
  } catch (err) { next(err); }
});

/** DELETE /api/projects/:id */
router.delete("/projects/:id", async (req, res, next) => {
  try {
    await getStore().projects.delete(req.params["id"]!);
    res.status(204).send();
  } catch (err) { next(err); }
});

export default router;
