/**
 * DrizzleGenesisSessionRepository — full Phase 2 Track B implementation.
 */

import type {
  GenesisSession,
  GenesisSessionStatus,
  GenesisAnswer,
  GameTypeClassification,
  GenesisUnderstanding,
  GenesisSessionRepository,
} from "@workspace/game-dev-core";
import { generateId, now } from "@workspace/game-dev-core";
import { eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "@workspace/db/schema";
import { genesisSessionsTable, genesisAnswersTable } from "@workspace/db/schema";

type DB = NodePgDatabase<typeof schema>;

// ---------------------------------------------------------------------------
// Mappers
// ---------------------------------------------------------------------------

function rowToSession(row: typeof genesisSessionsTable.$inferSelect): GenesisSession {
  return {
    id:        row.id,
    status:    row.status as GenesisSessionStatus,
    gameTypeClassification: row.classification
      ? (row.classification as GameTypeClassification)
      : undefined,
    understanding: row.understanding
      ? (row.understanding as GenesisUnderstanding)
      : undefined,
    projectId: row.projectId ?? undefined,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function rowToAnswer(row: typeof genesisAnswersTable.$inferSelect): GenesisAnswer {
  return {
    id:         row.id,
    sessionId:  row.sessionId,
    questionId: row.questionId,
    question:   row.question,
    answer:     row.answer,
    skipped:    row.skipped,
    answeredAt: row.answeredAt,
  };
}

// ---------------------------------------------------------------------------
// Repository
// ---------------------------------------------------------------------------

export class DrizzleGenesisSessionRepository implements GenesisSessionRepository {
  constructor(private readonly db: DB) {}

  async create(
    data: Omit<GenesisSession, "id" | "createdAt" | "updatedAt">,
  ): Promise<GenesisSession> {
    const id = generateId("gs");
    const ts = now();
    await this.db.insert(genesisSessionsTable).values({
      id,
      status:         data.status,
      classification: data.gameTypeClassification ?? null,
      understanding:  data.understanding ?? null,
      projectId:      data.projectId ?? null,
      createdAt:      ts,
      updatedAt:      ts,
    });
    const [row] = await this.db
      .select()
      .from(genesisSessionsTable)
      .where(eq(genesisSessionsTable.id, id));
    return rowToSession(row!);
  }

  async findById(id: string): Promise<GenesisSession | null> {
    const [row] = await this.db
      .select()
      .from(genesisSessionsTable)
      .where(eq(genesisSessionsTable.id, id));
    return row ? rowToSession(row) : null;
  }

  async findActive(): Promise<GenesisSession[]> {
    const rows = await this.db.select().from(genesisSessionsTable);
    return rows
      .filter((r) => r.status !== "committed" && r.status !== "abandoned")
      .map(rowToSession);
  }

  async addAnswer(
    sessionId: string,
    answerData: Omit<GenesisAnswer, "id">,
  ): Promise<GenesisSession> {
    const answerId = generateId("gans");
    await this.db.insert(genesisAnswersTable).values({
      id:         answerId,
      sessionId,
      questionId: answerData.questionId,
      question:   answerData.question,
      answer:     answerData.answer,
      skipped:    answerData.skipped,
      answeredAt: answerData.answeredAt,
    });
    await this.db
      .update(genesisSessionsTable)
      .set({ updatedAt: now() })
      .where(eq(genesisSessionsTable.id, sessionId));
    return this.findById(sessionId).then((s) => s!);
  }

  async updateClassification(
    sessionId: string,
    classification: GameTypeClassification,
  ): Promise<GenesisSession> {
    await this.db
      .update(genesisSessionsTable)
      .set({ classification, updatedAt: now() })
      .where(eq(genesisSessionsTable.id, sessionId));
    return this.findById(sessionId).then((s) => s!);
  }

  async updateUnderstanding(
    sessionId: string,
    understanding: GenesisUnderstanding,
  ): Promise<GenesisSession> {
    await this.db
      .update(genesisSessionsTable)
      .set({ understanding, updatedAt: now() })
      .where(eq(genesisSessionsTable.id, sessionId));
    return this.findById(sessionId).then((s) => s!);
  }

  async updateStatus(
    sessionId: string,
    status: GenesisSessionStatus,
    projectId?: string,
  ): Promise<GenesisSession> {
    await this.db
      .update(genesisSessionsTable)
      .set({
        status,
        ...(projectId !== undefined ? { projectId } : {}),
        updatedAt: now(),
      })
      .where(eq(genesisSessionsTable.id, sessionId));
    return this.findById(sessionId).then((s) => s!);
  }

  async answersForSession(sessionId: string): Promise<GenesisAnswer[]> {
    const rows = await this.db
      .select()
      .from(genesisAnswersTable)
      .where(eq(genesisAnswersTable.sessionId, sessionId));
    return rows.map(rowToAnswer);
  }
}
