import type {
  Agent, AgentRole, AgentStatus, AgentRun, AgentRunStatus, AgentOutput,
  Review, ReviewDecision, AgentRepository, PermissionScope,
} from "@workspace/game-dev-core";
import { generateId, now } from "@workspace/game-dev-core";
import { eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "@workspace/db/schema";
import { agentsTable, agentRunsTable, reviewsTable } from "@workspace/db/schema";

type DB = NodePgDatabase<typeof schema>;

// ---------------------------------------------------------------------------
// JSONB mapping helpers
// ---------------------------------------------------------------------------

/**
 * Map the grantedScopes JSONB column.
 * The schema uses $type<string[]>(); we cast to the narrower PermissionScope[]
 * at the infrastructure boundary — no `as any` required.
 */
function toPermissionScopeArray(raw: string[]): PermissionScope[] {
  return raw as PermissionScope[];
}

/**
 * Map the output JSONB column to AgentOutput.
 * Validates the minimum required shape without using `as any`.
 */
function toAgentOutput(raw: unknown): AgentOutput | undefined {
  if (raw === null || raw === undefined || typeof raw !== "object") return undefined;
  const v = raw as Record<string, unknown>;
  if (typeof v["runId"] !== "string" || typeof v["summary"] !== "string") return undefined;
  return {
    runId: v["runId"],
    items: Array.isArray(v["items"]) ? (v["items"] as AgentOutput["items"]) : [],
    summary: v["summary"],
    requiresApproval: Boolean(v["requiresApproval"]),
    producedAt: typeof v["producedAt"] === "string" ? v["producedAt"] : now(),
  };
}

// ---------------------------------------------------------------------------
// Row → domain mappers
// ---------------------------------------------------------------------------

function rowToAgent(row: typeof agentsTable.$inferSelect): Agent {
  return {
    id: row.id,
    projectId: row.projectId,
    role: row.role as AgentRole,
    status: row.status as AgentStatus,
    modelProvider: row.modelProvider ?? undefined,
    modelId: row.modelId ?? undefined,
    grantedScopes: toPermissionScopeArray(row.grantedScopes),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function rowToRun(row: typeof agentRunsTable.$inferSelect): AgentRun {
  return {
    id: row.id,
    projectId: row.projectId,
    agentId: row.agentId,
    workOrderId: row.workOrderId,
    status: row.status as AgentRunStatus,
    startedAt: row.startedAt ?? undefined,
    completedAt: row.completedAt ?? undefined,
    output: toAgentOutput(row.output),
    error: row.error ?? undefined,
    tokenUsage: row.tokenUsage ?? undefined,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function rowToReview(row: typeof reviewsTable.$inferSelect): Review {
  return {
    id: row.id,
    runId: row.runId,
    decision: row.decision as ReviewDecision,
    reviewedBy: row.reviewedBy,
    notes: row.notes,
    requestedChanges: (row.requestedChanges as string[] | null) ?? undefined,
    reviewedAt: row.reviewedAt,
  };
}

// ---------------------------------------------------------------------------
// Repository
// ---------------------------------------------------------------------------

export class DrizzleAgentRepository implements AgentRepository {
  constructor(private db: DB) {}

  async createAgent(data: Omit<Agent, "id" | "createdAt" | "updatedAt">): Promise<Agent> {
    const id = generateId("agent");
    const createdAt = now();
    const updatedAt = createdAt;
    await this.db.insert(agentsTable).values({
      id, createdAt, updatedAt,
      projectId: data.projectId,
      role: data.role,
      status: data.status,
      modelProvider: data.modelProvider ?? null,
      modelId: data.modelId ?? null,
      grantedScopes: data.grantedScopes,
    });
    return { ...data, id, createdAt, updatedAt };
  }

  async findAgent(id: string): Promise<Agent | null> {
    const [row] = await this.db.select().from(agentsTable).where(eq(agentsTable.id, id));
    return row ? rowToAgent(row) : null;
  }

  async agentsForProject(projectId: string): Promise<Agent[]> {
    const rows = await this.db.select().from(agentsTable).where(eq(agentsTable.projectId, projectId));
    return rows.map(rowToAgent);
  }

  async updateAgent(id: string, patch: Partial<Omit<Agent, "id" | "projectId" | "createdAt">>): Promise<Agent> {
    const updatedAt = now();
    await this.db.update(agentsTable).set({ ...patch, updatedAt }).where(eq(agentsTable.id, id));
    const result = await this.findAgent(id);
    if (!result) throw new Error(`Agent not found: ${id}`);
    return result;
  }

  async createRun(data: Omit<AgentRun, "id" | "createdAt" | "updatedAt">): Promise<AgentRun> {
    const id = generateId("run");
    const createdAt = now();
    const updatedAt = createdAt;
    await this.db.insert(agentRunsTable).values({
      id, createdAt, updatedAt,
      projectId: data.projectId,
      agentId: data.agentId,
      workOrderId: data.workOrderId,
      status: data.status,
      startedAt: data.startedAt ?? null,
      completedAt: data.completedAt ?? null,
      output: data.output ?? null,
      error: data.error ?? null,
      tokenUsage: data.tokenUsage ?? null,
    });
    return { ...data, id, createdAt, updatedAt };
  }

  async findRun(id: string): Promise<AgentRun | null> {
    const [row] = await this.db.select().from(agentRunsTable).where(eq(agentRunsTable.id, id));
    return row ? rowToRun(row) : null;
  }

  async runsForWorkOrder(workOrderId: string): Promise<AgentRun[]> {
    const rows = await this.db.select().from(agentRunsTable).where(eq(agentRunsTable.workOrderId, workOrderId));
    return rows.map(rowToRun);
  }

  async updateRun(
    id: string,
    patch: Partial<Omit<AgentRun, "id" | "projectId" | "createdAt">>,
  ): Promise<AgentRun> {
    const updatedAt = now();
    await this.db.update(agentRunsTable).set({ ...patch, updatedAt }).where(eq(agentRunsTable.id, id));
    const result = await this.findRun(id);
    if (!result) throw new Error(`AgentRun not found: ${id}`);
    return result;
  }

  async addReview(data: Omit<Review, "id" | "reviewedAt">): Promise<Review> {
    const id = generateId("rev");
    const reviewedAt = now();
    await this.db.insert(reviewsTable).values({
      id,
      runId: data.runId,
      decision: data.decision,
      reviewedBy: data.reviewedBy,
      notes: data.notes,
      requestedChanges: data.requestedChanges ?? null,
      reviewedAt,
    });
    return { ...data, id, reviewedAt };
  }

  async reviewsForRun(runId: string): Promise<Review[]> {
    const rows = await this.db.select().from(reviewsTable).where(eq(reviewsTable.runId, runId));
    return rows.map(rowToReview);
  }
}
