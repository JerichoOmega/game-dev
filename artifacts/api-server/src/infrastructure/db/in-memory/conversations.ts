import type {
  Conversation,
  ConversationStatus,
  ConversationRepository,
} from "@workspace/game-dev-core";
import type { AgentRole } from "@workspace/game-dev-core";
import { generateId, now } from "@workspace/game-dev-core";
import { MemStore } from "./mem-store.js";

export class InMemoryConversationRepository implements ConversationRepository {
  private store = new MemStore<Conversation>();

  async create(
    data: Omit<Conversation, "id" | "createdAt" | "updatedAt">,
  ): Promise<Conversation> {
    const conversation: Conversation = {
      ...data,
      id: generateId("conv"),
      createdAt: now(),
      updatedAt: now(),
    };
    return this.store.add(conversation);
  }

  async findById(id: string): Promise<Conversation | null> {
    return this.store.get(id);
  }

  async findByProject(
    projectId: string,
    filter?: { status?: ConversationStatus; agentRole?: AgentRole },
  ): Promise<Conversation[]> {
    return this.store.filter((c) => {
      if (c.projectId !== projectId) return false;
      if (filter?.status && c.status !== filter.status) return false;
      if (filter?.agentRole && c.agentRole !== filter.agentRole) return false;
      return true;
    });
  }

  async update(
    id: string,
    patch: Partial<Omit<Conversation, "id" | "projectId" | "createdAt">>,
  ): Promise<Conversation> {
    const existing = this.store.get(id);
    if (!existing) throw new Error(`Conversation not found: ${id}`);
    return this.store.set(id, { ...existing, ...patch, updatedAt: now() });
  }

  async lineage(conversationId: string): Promise<Conversation[]> {
    const chain: Conversation[] = [];
    let current = this.store.get(conversationId);
    while (current) {
      chain.unshift(current);
      current = current.parentConversationId
        ? this.store.get(current.parentConversationId)
        : null;
    }
    return chain;
  }
}
