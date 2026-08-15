/**
 * DrizzleGenesisSessionRepository — Phase 2 (Track B) stub.
 *
 * This file satisfies the ProjectIntelligenceStore type contract so the
 * foundation compiles and existing tests pass.
 *
 * Full implementation is part of Track B.
 */
import type {
  GenesisSession,
  GenesisSessionStatus,
  GenesisAnswer,
  GameTypeClassification,
  GenesisUnderstanding,
  GenesisSessionRepository,
} from "@workspace/game-dev-core";

export class DrizzleGenesisSessionRepository
  implements GenesisSessionRepository
{
  private static notImplemented(method: string): never {
    throw new Error(
      `DrizzleGenesisSessionRepository.${method} — implemented in Track B (Phase 2)`,
    );
  }

  async create(
    _data: Omit<GenesisSession, "id" | "createdAt" | "updatedAt">,
  ): Promise<GenesisSession> {
    DrizzleGenesisSessionRepository.notImplemented("create");
  }

  async findById(_id: string): Promise<GenesisSession | null> {
    DrizzleGenesisSessionRepository.notImplemented("findById");
  }

  async findActive(): Promise<GenesisSession[]> {
    DrizzleGenesisSessionRepository.notImplemented("findActive");
  }

  async addAnswer(
    _sessionId: string,
    _answer: Omit<GenesisAnswer, "id">,
  ): Promise<GenesisSession> {
    DrizzleGenesisSessionRepository.notImplemented("addAnswer");
  }

  async updateClassification(
    _sessionId: string,
    _classification: GameTypeClassification,
  ): Promise<GenesisSession> {
    DrizzleGenesisSessionRepository.notImplemented("updateClassification");
  }

  async updateUnderstanding(
    _sessionId: string,
    _understanding: GenesisUnderstanding,
  ): Promise<GenesisSession> {
    DrizzleGenesisSessionRepository.notImplemented("updateUnderstanding");
  }

  async updateStatus(
    _sessionId: string,
    _status: GenesisSessionStatus,
    _projectId?: string,
  ): Promise<GenesisSession> {
    DrizzleGenesisSessionRepository.notImplemented("updateStatus");
  }

  async answersForSession(_sessionId: string): Promise<GenesisAnswer[]> {
    DrizzleGenesisSessionRepository.notImplemented("answersForSession");
  }
}
