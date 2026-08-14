import { Router, type IRouter } from "express";
import healthRouter from "./health.js";
import projectsRouter from "./projects.js";
import requirementsRouter from "./requirements.js";
import decisionsRouter from "./decisions.js";
import relationshipsRouter from "./relationships.js";
import tasksRouter from "./tasks.js";
import evidenceRouter from "./evidence.js";
import intelligenceRouter from "./intelligence.js";

const router: IRouter = Router();

router.use(healthRouter);
router.use(projectsRouter);
router.use(requirementsRouter);
router.use(decisionsRouter);
router.use(relationshipsRouter);
router.use(tasksRouter);
router.use(evidenceRouter);
router.use(intelligenceRouter);

export default router;
