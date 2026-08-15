import type {
  WorkHandoff,
  HandoffStatus,
  WorkHandoffRepository,
} from "@workspace/game-dev-core";
import { generateId, now } from "@workspace/game-dev-core";
import { MemStore } from "./mem-store.js";

export class InMemoryWorkHandoffRepository implements WorkHandoffRepository {
  private store = new MemStore<WorkHandoff>();

  async create(
    data: Omit<WorkHandoff, "id" | "createdAt">,
  ): Promise<WorkHandoff> {
    const handoff: WorkHandoff = {
      ...data,
      id: generateId("hoff"),
      createdAt: now(),
    };
    return this.store.add(handoff);
  }

  async findById(id: string): Promise<WorkHandoff | null> {
    return this.store.get(id);
  }

  async findByConversation(conversationId: string): Promise<WorkHandoff | null> {
    const results = this.store.filter(
      (h) => h.sourceConversationId === conversationId,
    );
    return results[0] ?? null;
  }

  async findByProject(
    projectId: string,
    filter?: { status?: HandoffStatus },
  ): Promise<WorkHandoff[]> {
    return this.store.filter((h) => {
      if (h.projectId !== projectId) return false;
      if (filter?.status && h.status !== filter.status) return false;
      return true;
    });
  }

  async update(
    id: string,
    patch: Partial<Omit<WorkHandoff, "id" | "projectId" | "createdAt">>,
  ): Promise<WorkHandoff> {
    const existing = this.store.get(id);
    if (!existing) throw new Error(`WorkHandoff not found: ${id}`);
    return this.store.set(id, { ...existing, ...patch });
  }

  async consume(id: string, _newConversationId: string): Promise<WorkHandoff> {
    return this.update(id, { status: "consumed" });
  }
}
