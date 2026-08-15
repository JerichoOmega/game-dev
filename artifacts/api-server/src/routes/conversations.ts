/**
 * Conversations & Work Handoffs API routes
 *
 * Conversations:
 * POST   /api/projects/:projectId/conversations                    — start
 * GET    /api/projects/:projectId/conversations                    — list
 * GET    /api/projects/:projectId/conversations/:id               — get
 * POST   /api/projects/:projectId/conversations/:id/usage         — track tokens
 * POST   /api/projects/:projectId/conversations/:id/touch         — mark entity touched
 * POST   /api/projects/:projectId/conversations/:id/promote       — promote to PI
 * POST   /api/projects/:projectId/conversations/:id/complete      — complete
 * GET    /api/projects/:projectId/conversations/:id/lineage       — lineage chain
 * POST   /api/projects/:projectId/conversations/:id/handoff       — create manual handoff
 *
 * Handoffs:
 * GET    /api/projects/:projectId/handoffs                        — list
 * GET    /api/projects/:projectId/handoffs/:id                   — get
 * GET    /api/projects/:projectId/handoffs/:id/restoration       — live restoration context
 * POST   /api/projects/:projectId/handoffs/:id/consume           — consume handoff
 */

import { Router, type Request, type Response, type NextFunction } from "express";
import { getStore } from "../infrastructure/store.js";
import { ContextContinuityService } from "../infrastructure/conversations/service.js";
import type { ConversationStatus, AgentRole, HandoffStatus } from "@workspace/game-dev-core";

const router = Router();

function svc() {
  return new ContextContinuityService(getStore());
}

function pid(req: Request): string { return String(req.params["projectId"]); }
function cid(req: Request): string { return String(req.params["id"]); }

// ============================================================================
// Conversations
// ============================================================================

/** POST /api/projects/:projectId/conversations */
router.post("/projects/:projectId/conversations", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const conv = await svc().startConversation({
      projectId:            pid(req),
      agentRole:            req.body.agentRole as AgentRole,
      title:                req.body.title as string,
      objective:            req.body.objective as string,
      parentConversationId: req.body.parentConversationId as string | undefined,
      sourceHandoffId:      req.body.sourceHandoffId as string | undefined,
    });
    return res.status(201).json(conv);
  } catch (err) { return next(err); }
});

/** GET /api/projects/:projectId/conversations */
router.get("/projects/:projectId/conversations", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filter: { status?: ConversationStatus; agentRole?: AgentRole } = {};
    if (req.query["status"])    filter.status    = req.query["status"] as ConversationStatus;
    if (req.query["agentRole"]) filter.agentRole = req.query["agentRole"] as AgentRole;
    const conversations = await svc().listByProject(pid(req), filter);
    return res.json(conversations);
  } catch (err) { return next(err); }
});

/** GET /api/projects/:projectId/conversations/:id */
router.get("/projects/:projectId/conversations/:id", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const conv = await svc().getConversation(cid(req));
    if (!conv || conv.projectId !== pid(req))
      return res.status(404).json({ error: "Conversation not found" });
    return res.json(conv);
  } catch (err) { return next(err); }
});

/** POST /api/projects/:projectId/conversations/:id/usage */
router.post("/projects/:projectId/conversations/:id/usage", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tokensAdded = Number(req.body.tokensAdded ?? 0);
    const result = await svc().trackUsage(cid(req), tokensAdded);
    return res.json(result);
  } catch (err) { return next(err); }
});

/** POST /api/projects/:projectId/conversations/:id/touch */
router.post("/projects/:projectId/conversations/:id/touch", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { kind, id: entityId, label } = req.body as { kind: string; id: string; label?: string };
    if (!kind || !entityId) return res.status(400).json({ error: "kind and id are required" });
    await svc().touchEntity(cid(req), { kind, id: entityId, label } as any);
    return res.status(204).send();
  } catch (err) { return next(err); }
});

/** POST /api/projects/:projectId/conversations/:id/promote */
router.post("/projects/:projectId/conversations/:id/promote", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await svc().promoteToPI(cid(req), req.body);
    return res.status(201).json(result);
  } catch (err) { return next(err); }
});

/** POST /api/projects/:projectId/conversations/:id/complete */
router.post("/projects/:projectId/conversations/:id/complete", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const conv = await svc().completeConversation(cid(req));
    return res.json(conv);
  } catch (err) { return next(err); }
});

/** GET /api/projects/:projectId/conversations/:id/lineage */
router.get("/projects/:projectId/conversations/:id/lineage", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const lineage = await svc().conversationLineage(cid(req));
    return res.json(lineage);
  } catch (err) { return next(err); }
});

/** POST /api/projects/:projectId/conversations/:id/handoff */
router.post("/projects/:projectId/conversations/:id/handoff", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const handoff = await svc().createHandoffManual(cid(req), req.body);
    return res.status(201).json(handoff);
  } catch (err) { return next(err); }
});

// ============================================================================
// Handoffs
// ============================================================================

/** GET /api/projects/:projectId/handoffs */
router.get("/projects/:projectId/handoffs", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filter = req.query["status"]
      ? { status: req.query["status"] as HandoffStatus }
      : undefined;
    const handoffs = await svc().listHandoffs(pid(req), filter);
    return res.json(handoffs);
  } catch (err) { return next(err); }
});

/** GET /api/projects/:projectId/handoffs/:id */
router.get("/projects/:projectId/handoffs/:id", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const handoff = await svc().getHandoff(cid(req));
    if (!handoff || handoff.projectId !== pid(req))
      return res.status(404).json({ error: "WorkHandoff not found" });
    return res.json(handoff);
  } catch (err) { return next(err); }
});

/** GET /api/projects/:projectId/handoffs/:id/restoration */
router.get("/projects/:projectId/handoffs/:id/restoration", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ctx = await svc().buildRestorationContext(cid(req));
    return res.json(ctx);
  } catch (err) { return next(err); }
});

/** POST /api/projects/:projectId/handoffs/:id/consume */
router.post("/projects/:projectId/handoffs/:id/consume", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { newConversationId } = req.body as { newConversationId: string };
    if (!newConversationId) return res.status(400).json({ error: "newConversationId is required" });
    const handoff = await svc().consumeHandoff(cid(req), newConversationId);
    return res.json(handoff);
  } catch (err) { return next(err); }
});

export default router;
