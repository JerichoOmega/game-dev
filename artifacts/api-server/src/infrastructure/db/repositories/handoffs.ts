/**
 * DrizzleWorkHandoffRepository — full Phase 2 Track C implementation.
 */

import type {
  WorkHandoff,
  HandoffStatus,
  WorkHandoffRepository,
  PendingPromotion,
  HandoffTestResult,
  HandoffError,
  HandoffQuestion,
} from "@workspace/game-dev-core";
import type { AgentRole } from "@workspace/game-dev-core";
import { generateId, now } from "@workspace/game-dev-core";
import { eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "@workspace/db/schema";
import { workHandoffsTable } from "@workspace/db/schema";

type DB = NodePgDatabase<typeof schema>;

// ---------------------------------------------------------------------------
// Mappers
// ---------------------------------------------------------------------------

function toStringArray(raw: unknown): string[] {
  return Array.isArray(raw) ? (raw as string[]) : [];
}

function toPendingPromotions(raw: unknown): PendingPromotion[] {
  if (!Array.isArray(raw)) return [];
  return raw as PendingPromotion[];
}

function toTestResults(raw: unknown): HandoffTestResult[] {
  if (!Array.isArray(raw)) return [];
  return raw as HandoffTestResult[];
}

function toErrors(raw: unknown): HandoffError[] {
  if (!Array.isArray(raw)) return [];
  return raw as HandoffError[];
}

function toQuestions(raw: unknown): HandoffQuestion[] {
  if (!Array.isArray(raw)) return [];
  return raw as HandoffQuestion[];
}

function rowToHandoff(row: typeof workHandoffsTable.$inferSelect): WorkHandoff {
  return {
    id:                    row.id,
    projectId:             row.projectId,
    sourceConversationId:  row.sourceConversationId,
    currentObjective:      row.currentObjective,
    workCompleted:         row.workCompleted,
    workRemaining:         row.workRemaining,
    importantContext:      row.importantContext,
    recommendedNextAction: row.recommendedNextAction,
    requirementIds:        toStringArray(row.requirementIds),
    decisionIds:           toStringArray(row.decisionIds),
    taskIds:               toStringArray(row.taskIds),
    workOrderIds:          toStringArray(row.workOrderIds),
    changeIds:             toStringArray(row.changeIds),
    touchedFiles:          toStringArray(row.touchedFiles),
    testResults:           toTestResults(row.testResults),
    errors:                toErrors(row.errors),
    openQuestions:         toQuestions(row.openQuestions),
    constraints:           toStringArray(row.constraints),
    preservedEntityIds:    toStringArray(row.preservedEntityIds),
    pendingPromotions:     toPendingPromotions(row.pendingPromotions),
    compactionSummary:     row.compactionSummary,
    autoCompacted:         row.autoCompacted,
    targetAgentRole:       row.targetAgentRole as AgentRole | undefined,
    status:                row.status as HandoffStatus,
    createdAt:             row.createdAt,
    expiresAt:             row.expiresAt ?? undefined,
  };
}

// ---------------------------------------------------------------------------
// Repository
// ---------------------------------------------------------------------------

export class DrizzleWorkHandoffRepository implements WorkHandoffRepository {
  constructor(private readonly db: DB) {}

  async create(data: Omit<WorkHandoff, "id" | "createdAt">): Promise<WorkHandoff> {
    const id = generateId("hoff");
    const ts = now();
    await this.db.insert(workHandoffsTable).values({
      id,
      projectId:             data.projectId,
      sourceConversationId:  data.sourceConversationId,
      currentObjective:      data.currentObjective,
      workCompleted:         data.workCompleted,
      workRemaining:         data.workRemaining,
      importantContext:      data.importantContext,
      recommendedNextAction: data.recommendedNextAction,
      requirementIds:        data.requirementIds,
      decisionIds:           data.decisionIds,
      taskIds:               data.taskIds,
      workOrderIds:          data.workOrderIds,
      changeIds:             data.changeIds,
      touchedFiles:          data.touchedFiles,
      testResults:           data.testResults,
      errors:                data.errors,
      openQuestions:         data.openQuestions,
      constraints:           data.constraints,
      preservedEntityIds:    data.preservedEntityIds,
      pendingPromotions:     data.pendingPromotions,
      compactionSummary:     data.compactionSummary,
      autoCompacted:         data.autoCompacted,
      targetAgentRole:       data.targetAgentRole ?? null,
      status:                data.status,
      createdAt:             ts,
      expiresAt:             data.expiresAt ?? null,
    });
    return this.findById(id).then((h) => h!);
  }

  async findById(id: string): Promise<WorkHandoff | null> {
    const [row] = await this.db
      .select()
      .from(workHandoffsTable)
      .where(eq(workHandoffsTable.id, id));
    return row ? rowToHandoff(row) : null;
  }

  async findByConversation(conversationId: string): Promise<WorkHandoff | null> {
    const [row] = await this.db
      .select()
      .from(workHandoffsTable)
      .where(eq(workHandoffsTable.sourceConversationId, conversationId));
    return row ? rowToHandoff(row) : null;
  }

  async findByProject(
    projectId: string,
    filter?: { status?: HandoffStatus },
  ): Promise<WorkHandoff[]> {
    const rows = await this.db
      .select()
      .from(workHandoffsTable)
      .where(eq(workHandoffsTable.projectId, projectId));
    return rows
      .map(rowToHandoff)
      .filter((h) => !filter?.status || h.status === filter.status);
  }

  async update(
    id: string,
    patch: Partial<Omit<WorkHandoff, "id" | "projectId" | "createdAt">>,
  ): Promise<WorkHandoff> {
    const updateFields: Record<string, unknown> = {};
    if (patch.status !== undefined)              updateFields["status"]              = patch.status;
    if (patch.currentObjective !== undefined)    updateFields["currentObjective"]    = patch.currentObjective;
    if (patch.workCompleted !== undefined)       updateFields["workCompleted"]       = patch.workCompleted;
    if (patch.workRemaining !== undefined)       updateFields["workRemaining"]       = patch.workRemaining;
    if (patch.importantContext !== undefined)    updateFields["importantContext"]    = patch.importantContext;
    if (patch.recommendedNextAction !== undefined) updateFields["recommendedNextAction"] = patch.recommendedNextAction;
    if (patch.preservedEntityIds !== undefined)  updateFields["preservedEntityIds"]  = patch.preservedEntityIds;
    if (patch.pendingPromotions !== undefined)   updateFields["pendingPromotions"]   = patch.pendingPromotions;
    if (patch.requirementIds !== undefined)      updateFields["requirementIds"]      = patch.requirementIds;
    if (patch.decisionIds !== undefined)         updateFields["decisionIds"]         = patch.decisionIds;
    if (patch.taskIds !== undefined)             updateFields["taskIds"]             = patch.taskIds;
    if (patch.targetAgentRole !== undefined)     updateFields["targetAgentRole"]     = patch.targetAgentRole ?? null;
    if (patch.compactionSummary !== undefined)   updateFields["compactionSummary"]   = patch.compactionSummary;
    if (patch.expiresAt !== undefined)           updateFields["expiresAt"]           = patch.expiresAt ?? null;

    await this.db
      .update(workHandoffsTable)
      .set(updateFields)
      .where(eq(workHandoffsTable.id, id));
    return this.findById(id).then((h) => h!);
  }

  async consume(id: string, _newConversationId: string): Promise<WorkHandoff> {
    return this.update(id, { status: "consumed" });
  }
}
