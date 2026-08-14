import { Router, type IRouter } from "express";
import { getStore } from "../infrastructure/store.js";
import type { EntityRef, RelationshipType } from "@workspace/game-dev-core";

const router: IRouter = Router();

/** GET /api/projects/:projectId/relationships?kind=&id= */
router.get("/projects/:projectId/relationships", async (req, res, next) => {
  try {
    const { kind, id } = req.query as { kind?: string; id?: string };
    if (!kind || !id) {
      res.status(400).json({ error: "Query params 'kind' and 'id' are required" });
      return;
    }
    const entity: EntityRef = { kind: kind as EntityRef["kind"], id };
    const relationships = await getStore().graph.relationshipsFor(entity);
    res.json(relationships);
  } catch (err) { next(err); }
});

/** POST /api/projects/:projectId/relationships */
router.post("/projects/:projectId/relationships", async (req, res, next) => {
  try {
    const rel = await getStore().graph.addRelationship({
      ...req.body,
      projectId: req.params["projectId"]!,
    });
    res.status(201).json(rel);
  } catch (err) { next(err); }
});

/** DELETE /api/projects/:projectId/relationships/:id */
router.delete("/projects/:projectId/relationships/:id", async (req, res, next) => {
  try {
    await getStore().graph.removeRelationship(req.params["id"]!);
    res.status(204).send();
  } catch (err) { next(err); }
});

/** POST /api/projects/:projectId/relationships/impact — change impact analysis */
router.post("/projects/:projectId/relationships/impact", async (req, res, next) => {
  try {
    const { entity, depth } = req.body as { entity: EntityRef; depth?: number };
    const impacted = await getStore().graph.impactedBy(entity, depth);
    res.json({ subject: entity, impacted });
  } catch (err) { next(err); }
});

/** POST /api/projects/:projectId/relationships/query — graph traversal query */
router.post("/projects/:projectId/relationships/query", async (req, res, next) => {
  try {
    const result = await getStore().graph.query(req.body);
    res.json(result);
  } catch (err) { next(err); }
});

export default router;
