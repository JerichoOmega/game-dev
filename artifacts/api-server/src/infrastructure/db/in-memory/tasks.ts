import type {
  Task, TaskStatus, TaskType, WorkOrder, WorkOrderStatus,
  TaskRepository, WorkOrderRepository,
} from "@workspace/game-dev-core";
import { generateId, now } from "@workspace/game-dev-core";
import { MemStore } from "./mem-store.js";

export class InMemoryTaskRepository implements TaskRepository {
  private store = new MemStore<Task>();

  async create(data: Omit<Task, "id" | "createdAt" | "updatedAt">): Promise<Task> {
    const task: Task = { ...data, id: generateId("task"), createdAt: now(), updatedAt: now() };
    return this.store.add(task);
  }

  async findById(id: string): Promise<Task | null> {
    return this.store.get(id);
  }

  async findByProject(projectId: string, filter?: { status?: TaskStatus; type?: TaskType }): Promise<Task[]> {
    return this.store.filter((t) => {
      if (t.projectId !== projectId) return false;
      if (filter?.status && t.status !== filter.status) return false;
      if (filter?.type && t.type !== filter.type) return false;
      return true;
    });
  }

  async update(id: string, patch: Partial<Omit<Task, "id" | "projectId" | "createdAt">>): Promise<Task> {
    const existing = this.store.get(id);
    if (!existing) throw new Error(`Task not found: ${id}`);
    return this.store.set(id, { ...existing, ...patch, updatedAt: now() });
  }

  async complete(id: string, actualHours?: number): Promise<Task> {
    return this.update(id, { status: "done", actualHours, completedAt: now() });
  }
}

export class InMemoryWorkOrderRepository implements WorkOrderRepository {
  private store = new MemStore<WorkOrder>();

  async create(data: Omit<WorkOrder, "id" | "createdAt" | "updatedAt">): Promise<WorkOrder> {
    const wo: WorkOrder = { ...data, id: generateId("wo"), createdAt: now(), updatedAt: now() };
    return this.store.add(wo);
  }

  async findById(id: string): Promise<WorkOrder | null> {
    return this.store.get(id);
  }

  async findByProject(projectId: string, filter?: { status?: WorkOrderStatus }): Promise<WorkOrder[]> {
    return this.store.filter((w) => {
      if (w.projectId !== projectId) return false;
      if (filter?.status && w.status !== filter.status) return false;
      return true;
    });
  }

  async update(id: string, patch: Partial<Omit<WorkOrder, "id" | "projectId" | "createdAt">>): Promise<WorkOrder> {
    const existing = this.store.get(id);
    if (!existing) throw new Error(`WorkOrder not found: ${id}`);
    return this.store.set(id, { ...existing, ...patch, updatedAt: now() });
  }

  async dispatch(id: string, agentRunId: string): Promise<WorkOrder> {
    return this.update(id, { status: "dispatched", agentRunId });
  }
}
