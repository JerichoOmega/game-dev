/**
 * Genesis API routes
 *
 * POST   /api/genesis/sessions                       — start a new genesis session
 * GET    /api/genesis/sessions/:id                   — get session state
 * GET    /api/genesis/sessions/:id/questions         — next questions
 * POST   /api/genesis/sessions/:id/answers           — submit an answer
 * POST   /api/genesis/sessions/:id/skip              — skip an optional question
 * POST   /api/genesis/sessions/:id/classify          — (re)classify game type
 * POST   /api/genesis/sessions/:id/understand        — synthesise understanding
 * GET    /api/genesis/sessions/:id/readiness         — check commit readiness
 * PATCH  /api/genesis/sessions/:id/requirements/:idx — edit draft requirement
 * PATCH  /api/genesis/sessions/:id/decisions/:idx    — edit draft decision
 * PATCH  /api/genesis/sessions/:id/understanding     — patch scalar fields
 * POST   /api/genesis/sessions/:id/commit            — commit → create PI entities
 * POST   /api/genesis/sessions/:id/abandon           — abandon session
 */

import { Router, type Request, type Response, type NextFunction } from "express";
import { getStore } from "../infrastructure/store.js";
import { GenesisService } from "../infrastructure/genesis/service.js";

const router = Router();

function svc() {
  return new GenesisService(getStore());
}

function sid(req: Request): string { return String(req.params["id"]); }

/** POST /api/genesis/sessions */
router.post("/genesis/sessions", async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const session = await svc().start();
    return res.status(201).json(session);
  } catch (err) { return next(err); }
});

/** GET /api/genesis/sessions/:id */
router.get("/genesis/sessions/:id", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const session = await svc().getSession(sid(req));
    if (!session) return res.status(404).json({ error: "GenesisSession not found" });
    return res.json(session);
  } catch (err) { return next(err); }
});

/** GET /api/genesis/sessions/:id/questions */
router.get("/genesis/sessions/:id/questions", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const questions = await svc().nextQuestions(sid(req));
    return res.json({ questions });
  } catch (err) { return next(err); }
});

/** GET /api/genesis/sessions/:id/readiness */
router.get("/genesis/sessions/:id/readiness", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await svc().checkReadiness(sid(req));
    return res.json(result);
  } catch (err) { return next(err); }
});

/** POST /api/genesis/sessions/:id/answers */
router.post("/genesis/sessions/:id/answers", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { questionId, answer } = req.body as { questionId: string; answer: string };
    if (!questionId || answer === undefined)
      return res.status(400).json({ error: "questionId and answer are required" });
    const result = await svc().submitAnswer(sid(req), questionId, answer);
    return res.status(201).json(result);
  } catch (err) { return next(err); }
});

/** POST /api/genesis/sessions/:id/skip */
router.post("/genesis/sessions/:id/skip", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { questionId } = req.body as { questionId: string };
    if (!questionId) return res.status(400).json({ error: "questionId is required" });
    const result = await svc().skipQuestion(sid(req), questionId);
    return res.json(result);
  } catch (err) { return next(err); }
});

/** POST /api/genesis/sessions/:id/classify */
router.post("/genesis/sessions/:id/classify", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const classification = await svc().classify(sid(req));
    return res.json(classification);
  } catch (err) { return next(err); }
});

/** POST /api/genesis/sessions/:id/understand */
router.post("/genesis/sessions/:id/understand", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const understanding = await svc().buildUnderstanding(sid(req));
    return res.json(understanding);
  } catch (err) { return next(err); }
});

/** PATCH /api/genesis/sessions/:id/requirements/:idx */
router.patch("/genesis/sessions/:id/requirements/:idx", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const idx = parseInt(String(req.params["idx"]), 10);
    if (isNaN(idx)) return res.status(400).json({ error: "Index must be a number" });
    const understanding = await svc().editDraftRequirement(sid(req), idx, req.body);
    return res.json(understanding);
  } catch (err) { return next(err); }
});

/** PATCH /api/genesis/sessions/:id/decisions/:idx */
router.patch("/genesis/sessions/:id/decisions/:idx", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const idx = parseInt(String(req.params["idx"]), 10);
    if (isNaN(idx)) return res.status(400).json({ error: "Index must be a number" });
    const understanding = await svc().editDraftDecision(sid(req), idx, req.body);
    return res.json(understanding);
  } catch (err) { return next(err); }
});

/** PATCH /api/genesis/sessions/:id/understanding */
router.patch("/genesis/sessions/:id/understanding", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const understanding = await svc().editUnderstanding(sid(req), req.body);
    return res.json(understanding);
  } catch (err) { return next(err); }
});

/** POST /api/genesis/sessions/:id/commit */
router.post("/genesis/sessions/:id/commit", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const summary = await svc().commit(sid(req));
    return res.status(201).json(summary);
  } catch (err) { return next(err); }
});

/** POST /api/genesis/sessions/:id/abandon */
router.post("/genesis/sessions/:id/abandon", async (req: Request, res: Response, next: NextFunction) => {
  try {
    await svc().abandon(sid(req));
    return res.status(204).send();
  } catch (err) { return next(err); }
});

export default router;
