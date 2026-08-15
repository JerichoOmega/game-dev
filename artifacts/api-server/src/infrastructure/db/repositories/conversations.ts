/**
 * DrizzleConversationRepository — Phase 2 (Track C) stub.
 *
 * This file satisfies the ProjectIntelligenceStore type contract so the
 * foundation compiles and existing tests pass.
 *
 * Full implementation is part of Track C.
 */
import type {
  Conversation,
  ConversationStatus,
  ConversationRepository,
} from "@workspace/game-dev-core";
import type { AgentRole } from "@workspace/game-dev-core";

export class DrizzleConversationRepository implements ConversationRepository {
  private static notImplemented(method: string): never {
    throw new Error(
      `DrizzleConversationRepository.${method} — implemented in Track C (Phase 2)`,
    );
  }

  async create(
    _data: Omit<Conversation, "id" | "createdAt" | "updatedAt">,
  ): Promise<Conversation> {
    DrizzleConversationRepository.notImplemented("create");
  }

  async findById(_id: string): Promise<Conversation | null> {
    DrizzleConversationRepository.notImplemented("findById");
  }

  async findByProject(
    _projectId: string,
    _filter?: { status?: ConversationStatus; agentRole?: AgentRole },
  ): Promise<Conversation[]> {
    DrizzleConversationRepository.notImplemented("findByProject");
  }

  async update(
    _id: string,
    _patch: Partial<Omit<Conversation, "id" | "projectId" | "createdAt">>,
  ): Promise<Conversation> {
    DrizzleConversationRepository.notImplemented("update");
  }

  async lineage(_conversationId: string): Promise<Conversation[]> {
    DrizzleConversationRepository.notImplemented("lineage");
  }
}
