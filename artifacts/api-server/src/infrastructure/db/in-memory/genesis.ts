import type {
  GenesisSession,
  GenesisSessionStatus,
  GenesisAnswer,
  GameTypeClassification,
  GenesisUnderstanding,
  GenesisSessionRepository,
} from "@workspace/game-dev-core";
import { generateId, now } from "@workspace/game-dev-core";
import { MemStore } from "./mem-store.js";

export class InMemoryGenesisSessionRepository implements GenesisSessionRepository {
  private sessions = new MemStore<GenesisSession>();
  private answers: (GenesisAnswer & { id: string })[] = [];

  async create(
    data: Omit<GenesisSession, "id" | "createdAt" | "updatedAt">,
  ): Promise<GenesisSession> {
    const session: GenesisSession = {
      ...data,
      id: generateId("gs"),
      createdAt: now(),
      updatedAt: now(),
    };
    return this.sessions.add(session);
  }

  async findById(id: string): Promise<GenesisSession | null> {
    return this.sessions.get(id);
  }

  async findActive(): Promise<GenesisSession[]> {
    return this.sessions.filter(
      (s) => s.status !== "committed" && s.status !== "abandoned",
    );
  }

  async addAnswer(
    sessionId: string,
    answerData: Omit<GenesisAnswer, "id">,
  ): Promise<GenesisSession> {
    const session = this.sessions.get(sessionId);
    if (!session) throw new Error(`GenesisSession not found: ${sessionId}`);
    const answer: GenesisAnswer = { ...answerData, id: generateId("gans") };
    this.answers.push(answer);
    return this.sessions.set(sessionId, { ...session, updatedAt: now() });
  }

  async updateClassification(
    sessionId: string,
    classification: GameTypeClassification,
  ): Promise<GenesisSession> {
    const session = this.sessions.get(sessionId);
    if (!session) throw new Error(`GenesisSession not found: ${sessionId}`);
    return this.sessions.set(sessionId, {
      ...session,
      gameTypeClassification: classification,
      updatedAt: now(),
    });
  }

  async updateUnderstanding(
    sessionId: string,
    understanding: GenesisUnderstanding,
  ): Promise<GenesisSession> {
    const session = this.sessions.get(sessionId);
    if (!session) throw new Error(`GenesisSession not found: ${sessionId}`);
    return this.sessions.set(sessionId, {
      ...session,
      understanding,
      updatedAt: now(),
    });
  }

  async updateStatus(
    sessionId: string,
    status: GenesisSessionStatus,
    projectId?: string,
  ): Promise<GenesisSession> {
    const session = this.sessions.get(sessionId);
    if (!session) throw new Error(`GenesisSession not found: ${sessionId}`);
    return this.sessions.set(sessionId, {
      ...session,
      status,
      ...(projectId !== undefined ? { projectId } : {}),
      updatedAt: now(),
    });
  }

  async answersForSession(sessionId: string): Promise<GenesisAnswer[]> {
    return this.answers.filter((a) => a.sessionId === sessionId);
  }
}
