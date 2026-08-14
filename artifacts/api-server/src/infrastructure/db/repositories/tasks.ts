import type {
  Task, TaskStatus, TaskType, WorkOrder, WorkOrderStatus,
  TaskRepository, WorkOrderRepository, EntityRef, WorkOrderInstruction,
} from "@workspace/game-dev-core";
import { generateId, now } from "@workspace/game-dev-core";
import { eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "@workspace/db/schema";
import { tasksTable, workOrdersTable } from "@workspace/db/schema";

type DB = NodePgDatabase<typeof schema>;

// ---------------------------------------------------------------------------
// JSONB mapping helpers — no unsafe `as any` beyond the initial unknown boundary
// ---------------------------------------------------------------------------

function toEntityRef(raw: unknown): EntityRef {
  const v = raw as Record<string, unknown>;
  return {
    kind: v["kind"] as EntityRef["kind"],
    id: v["id"] as string,
    ...(typeof v["label"] === "string" ? { label: v["label"] } : {}),
  };
}

function toEntityRefArray(raw: unknown): EntityRef[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(toEntityRef);
}

function toWorkOrderInstruction(raw: unknown): WorkOrderInstruction {
  const v = raw as Record<string, unknown>;
  return {
    sequence: v["sequence"] as number,
    description: v["description"] as string,
    taskIds: Array.isArray(v["taskIds"]) ? (v["taskIds"] as string[]) : [],
    expectedOutput: typeof v["expectedOutput"] === "string" ? v["expectedOutput"] : "",
  };
}

function toWorkOrderInstructionArray(raw: unknown): WorkOrderInstruction[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(toWorkOrderInstruction);
}

// ---------------------------------------------------------------------------
// Row → domain mappers
// ---------------------------------------------------------------------------

function rowToTask(row: typeof tasksTable.$inferSelect): Task {
  return {
    id: row.id,
    projectId: row.projectId,
    title: row.title,
    description: row.description,
    type: row.type as TaskType,
    status: row.status as TaskStatus,
    priority: row.priority as Task["priority"],
    targets: toEntityRefArray(row.targets),
    blockedBy: Array.isArray(row.blockedBy) ? (row.blockedBy as string[]) : [],
    assignee: row.assignee ?? undefined,
    estimatedHours: row.estimatedHours ? Number(row.estimatedHours) : undefined,
    actualHours: row.actualHours ? Number(row.actualHours) : undefined,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    completedAt: row.completedAt ?? undefined,
  };
}

function rowToWorkOrder(row: typeof workOrdersTable.$inferSelect): WorkOrder {
  return {
    id: row.id,
    projectId: row.projectId,
    title: row.title,
    intent: row.intent,
    instructions: toWorkOrderInstructionArray(row.instructions),
    status: row.status as WorkOrderStatus,
    targetAgentRole: row.targetAgentRole as WorkOrder["targetAgentRole"],
    riskLevel: row.riskLevel as WorkOrder["riskLevel"],
    approvalId: row.approvalId ?? undefined,
    agentRunId: row.agentRunId ?? undefined,
    readScope: toEntityRefArray(row.readScope),
    writeScope: toEntityRefArray(row.writeScope),
    createdBy: row.createdBy,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

// ---------------------------------------------------------------------------
// Repositories
// ---------------------------------------------------------------------------

export class DrizzleTaskRepository implements TaskRepository {
  constructor(private db: DB) {}

  async create(data: Omit<Task, "id" | "createdAt" | "updatedAt">): Promise<Task> {
    const id = generateId("task");
    const createdAt = now();
    const updatedAt = createdAt;
    await this.db.insert(tasksTable).values({
      id, createdAt, updatedAt,
      projectId: data.projectId,
      title: data.title,
      description: data.description,
      type: data.type,
      status: data.status,
      priority: data.priority,
      targets: data.targets,
      blockedBy: data.blockedBy,
      assignee: data.assignee ?? null,
      estimatedHours: data.estimatedHours?.toString() ?? null,
      actualHours: data.actualHours?.toString() ?? null,
      completedAt: data.completedAt ?? null,
    });
    return { ...data, id, createdAt, updatedAt };
  }

  async findById(id: string): Promise<Task | null> {
    const [row] = await this.db.select().from(tasksTable).where(eq(tasksTable.id, id));
    return row ? rowToTask(row) : null;
  }

  async findByProject(projectId: string, filter?: { status?: TaskStatus; type?: TaskType }): Promise<Task[]> {
    const rows = await this.db.select().from(tasksTable).where(eq(tasksTable.projectId, projectId));
    return rows
      .filter((r) => {
        if (filter?.status && r.status !== filter.status) return false;
        if (filter?.type && r.type !== filter.type) return false;
        return true;
      })
      .map(rowToTask);
  }

  async update(id: string, patch: Partial<Omit<Task, "id" | "projectId" | "createdAt">>): Promise<Task> {
    const updatedAt = now();
    const { estimatedHours, actualHours, ...rest } = patch;
    await this.db.update(tasksTable).set({
      ...rest,
      updatedAt,
      ...(estimatedHours !== undefined ? { estimatedHours: estimatedHours.toString() } : {}),
      ...(actualHours !== undefined ? { actualHours: actualHours.toString() } : {}),
    }).where(eq(tasksTable.id, id));
    const result = await this.findById(id);
    if (!result) throw new Error(`Task not found: ${id}`);
    return result;
  }

  async complete(id: string, actualHours?: number): Promise<Task> {
    return this.update(id, { status: "done", actualHours, completedAt: now() });
  }
}

export class DrizzleWorkOrderRepository implements WorkOrderRepository {
  constructor(private db: DB) {}

  async create(data: Omit<WorkOrder, "id" | "createdAt" | "updatedAt">): Promise<WorkOrder> {
    const id = generateId("wo");
    const createdAt = now();
    const updatedAt = createdAt;
    await this.db.insert(workOrdersTable).values({
      id, createdAt, updatedAt,
      projectId: data.projectId,
      title: data.title,
      intent: data.intent,
      instructions: data.instructions,
      status: data.status,
      targetAgentRole: data.targetAgentRole,
      riskLevel: data.riskLevel,
      approvalId: data.approvalId ?? null,
      agentRunId: data.agentRunId ?? null,
      readScope: data.readScope,
      writeScope: data.writeScope,
      createdBy: data.createdBy,
    });
    return { ...data, id, createdAt, updatedAt };
  }

  async findById(id: string): Promise<WorkOrder | null> {
    const [row] = await this.db.select().from(workOrdersTable).where(eq(workOrdersTable.id, id));
    return row ? rowToWorkOrder(row) : null;
  }

  async findByProject(projectId: string, filter?: { status?: WorkOrderStatus }): Promise<WorkOrder[]> {
    const rows = await this.db.select().from(workOrdersTable).where(eq(workOrdersTable.projectId, projectId));
    return rows
      .filter((r) => !filter?.status || r.status === filter.status)
      .map(rowToWorkOrder);
  }

  async update(id: string, patch: Partial<Omit<WorkOrder, "id" | "projectId" | "createdAt">>): Promise<WorkOrder> {
    const updatedAt = now();
    await this.db.update(workOrdersTable).set({ ...patch, updatedAt }).where(eq(workOrdersTable.id, id));
    const result = await this.findById(id);
    if (!result) throw new Error(`WorkOrder not found: ${id}`);
    return result;
  }

  async dispatch(id: string, agentRunId: string): Promise<WorkOrder> {
    return this.update(id, { status: "dispatched", agentRunId });
  }
}
