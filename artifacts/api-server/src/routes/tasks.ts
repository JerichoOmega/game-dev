import { Router, type IRouter } from "express";
import { getStore } from "../infrastructure/store.js";
import type { TaskStatus, TaskType, WorkOrderStatus } from "@workspace/game-dev-core";

const router: IRouter = Router();

// ── Tasks ──────────────────────────────────────────────────────────────────

/** GET /api/projects/:projectId/tasks */
router.get("/projects/:projectId/tasks", async (req, res, next) => {
  try {
    const { status, type } = req.query as { status?: TaskStatus; type?: TaskType };
    const tasks = await getStore().tasks.findByProject(
      req.params["projectId"]!,
      { status, type },
    );
    res.json(tasks);
  } catch (err) { next(err); }
});

/** POST /api/projects/:projectId/tasks */
router.post("/projects/:projectId/tasks", async (req, res, next) => {
  try {
    const task = await getStore().tasks.create({
      ...req.body,
      projectId: req.params["projectId"]!,
    });
    res.status(201).json(task);
  } catch (err) { next(err); }
});

/** GET /api/projects/:projectId/tasks/:id */
router.get("/projects/:projectId/tasks/:id", async (req, res, next) => {
  try {
    const task = await getStore().tasks.findById(req.params["id"]!);
    if (!task) { res.status(404).json({ error: "Task not found" }); return; }
    res.json(task);
  } catch (err) { next(err); }
});

/** PATCH /api/projects/:projectId/tasks/:id */
router.patch("/projects/:projectId/tasks/:id", async (req, res, next) => {
  try {
    const task = await getStore().tasks.update(req.params["id"]!, req.body);
    res.json(task);
  } catch (err) { next(err); }
});

/** POST /api/projects/:projectId/tasks/:id/complete */
router.post("/projects/:projectId/tasks/:id/complete", async (req, res, next) => {
  try {
    const { actualHours } = req.body;
    const task = await getStore().tasks.complete(req.params["id"]!, actualHours);
    res.json(task);
  } catch (err) { next(err); }
});

// ── Work Orders ────────────────────────────────────────────────────────────

/** GET /api/projects/:projectId/work-orders */
router.get("/projects/:projectId/work-orders", async (req, res, next) => {
  try {
    const { status } = req.query as { status?: WorkOrderStatus };
    const orders = await getStore().workOrders.findByProject(
      req.params["projectId"]!,
      { status },
    );
    res.json(orders);
  } catch (err) { next(err); }
});

/** POST /api/projects/:projectId/work-orders */
router.post("/projects/:projectId/work-orders", async (req, res, next) => {
  try {
    const order = await getStore().workOrders.create({
      ...req.body,
      projectId: req.params["projectId"]!,
    });
    res.status(201).json(order);
  } catch (err) { next(err); }
});

/** GET /api/projects/:projectId/work-orders/:id */
router.get("/projects/:projectId/work-orders/:id", async (req, res, next) => {
  try {
    const order = await getStore().workOrders.findById(req.params["id"]!);
    if (!order) { res.status(404).json({ error: "WorkOrder not found" }); return; }
    res.json(order);
  } catch (err) { next(err); }
});

/** PATCH /api/projects/:projectId/work-orders/:id */
router.patch("/projects/:projectId/work-orders/:id", async (req, res, next) => {
  try {
    const order = await getStore().workOrders.update(req.params["id"]!, req.body);
    res.json(order);
  } catch (err) { next(err); }
});

/** POST /api/projects/:projectId/work-orders/:id/dispatch */
router.post("/projects/:projectId/work-orders/:id/dispatch", async (req, res, next) => {
  try {
    const { agentRunId } = req.body;
    const order = await getStore().workOrders.dispatch(req.params["id"]!, agentRunId);
    res.json(order);
  } catch (err) { next(err); }
});

export default router;
