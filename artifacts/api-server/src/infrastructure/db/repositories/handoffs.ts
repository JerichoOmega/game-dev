/**
 * DrizzleWorkHandoffRepository — Phase 2 (Track C) stub.
 *
 * This file satisfies the ProjectIntelligenceStore type contract so the
 * foundation compiles and existing tests pass.
 *
 * Full implementation is part of Track C.
 */
import type {
  WorkHandoff,
  HandoffStatus,
  WorkHandoffRepository,
} from "@workspace/game-dev-core";

export class DrizzleWorkHandoffRepository implements WorkHandoffRepository {
  private static notImplemented(method: string): never {
    throw new Error(
      `DrizzleWorkHandoffRepository.${method} — implemented in Track C (Phase 2)`,
    );
  }

  async create(
    _data: Omit<WorkHandoff, "id" | "createdAt">,
  ): Promise<WorkHandoff> {
    DrizzleWorkHandoffRepository.notImplemented("create");
  }

  async findById(_id: string): Promise<WorkHandoff | null> {
    DrizzleWorkHandoffRepository.notImplemented("findById");
  }

  async findByConversation(_conversationId: string): Promise<WorkHandoff | null> {
    DrizzleWorkHandoffRepository.notImplemented("findByConversation");
  }

  async findByProject(
    _projectId: string,
    _filter?: { status?: HandoffStatus },
  ): Promise<WorkHandoff[]> {
    DrizzleWorkHandoffRepository.notImplemented("findByProject");
  }

  async update(
    _id: string,
    _patch: Partial<Omit<WorkHandoff, "id" | "projectId" | "createdAt">>,
  ): Promise<WorkHandoff> {
    DrizzleWorkHandoffRepository.notImplemented("update");
  }

  async consume(_id: string, _newConversationId: string): Promise<WorkHandoff> {
    DrizzleWorkHandoffRepository.notImplemented("consume");
  }
}
