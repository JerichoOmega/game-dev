/**
 * DrizzleConversationRepository — full Phase 2 Track C implementation.
 */

import type {
  Conversation,
  ConversationStatus,
  ConversationRepository,
  PendingPromotion,
} from "@workspace/game-dev-core";
import type { AgentRole, EntityRef } from "@workspace/game-dev-core";
import { generateId, now } from "@workspace/game-dev-core";
import { eq, and } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "@workspace/db/schema";
import { conversationsTable } from "@workspace/db/schema";

type DB = NodePgDatabase<typeof schema>;

// ---------------------------------------------------------------------------
// Mapper
// ---------------------------------------------------------------------------

function toEntityRef(raw: unknown): EntityRef {
  const v = raw as Record<string, unknown>;
  return {
    kind:  v["kind"] as EntityRef["kind"],
    id:    v["id"] as string,
    ...(typeof v["label"] === "string" ? { label: v["label"] } : {}),
  };
}

function rowToConversation(row: typeof conversationsTable.$inferSelect): Conversation {
  return {
    id:        row.id,
    projectId: row.projectId,
    title:     row.title,
    agentRole: row.agentRole as AgentRole,
    objective: row.objective,
    workOrderIds:      (row.workOrderIds as string[]) ?? [],
    touchedEntities:   Array.isArray(row.touchedEntities)
      ? (row.touchedEntities as unknown[]).map(toEntityRef)
      : [],
    promotedEntityIds: (row.promotedEntityIds as string[]) ?? [],
    tokenCount:        row.tokenCount,
    tokenThreshold:    row.tokenThreshold,
    warningThreshold:  row.warningThreshold,
    compactionThreshold: row.compactionThreshold,
    status:            row.status as ConversationStatus,
    parentConversationId: row.parentConversationId ?? undefined,
    handoffId:         row.handoffId ?? undefined,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

// ---------------------------------------------------------------------------
// Repository
// ---------------------------------------------------------------------------

export class DrizzleConversationRepository implements ConversationRepository {
  constructor(private readonly db: DB) {}

  async create(data: Omit<Conversation, "id" | "createdAt" | "updatedAt">): Promise<Conversation> {
    const id = generateId("conv");
    const ts = now();
    await this.db.insert(conversationsTable).values({
      id,
      projectId:           data.projectId,
      title:               data.title,
      agentRole:           data.agentRole,
      objective:           data.objective,
      workOrderIds:        data.workOrderIds,
      touchedEntities:     data.touchedEntities,
      promotedEntityIds:   data.promotedEntityIds,
      tokenCount:          data.tokenCount,
      tokenThreshold:      data.tokenThreshold,
      warningThreshold:    data.warningThreshold,
      compactionThreshold: data.compactionThreshold,
      status:              data.status,
      parentConversationId: data.parentConversationId ?? null,
      handoffId:           data.handoffId ?? null,
      createdAt: ts,
      updatedAt: ts,
    });
    return this.findById(id).then((c) => c!);
  }

  async findById(id: string): Promise<Conversation | null> {
    const [row] = await this.db
      .select()
      .from(conversationsTable)
      .where(eq(conversationsTable.id, id));
    return row ? rowToConversation(row) : null;
  }

  async findByProject(
    projectId: string,
    filter?: { status?: ConversationStatus; agentRole?: AgentRole },
  ): Promise<Conversation[]> {
    const rows = await this.db
      .select()
      .from(conversationsTable)
      .where(eq(conversationsTable.projectId, projectId));

    return rows
      .map(rowToConversation)
      .filter((c) => {
        if (filter?.status && c.status !== filter.status) return false;
        if (filter?.agentRole && c.agentRole !== filter.agentRole) return false;
        return true;
      });
  }

  async update(
    id: string,
    patch: Partial<Omit<Conversation, "id" | "projectId" | "createdAt">>,
  ): Promise<Conversation> {
    await this.db
      .update(conversationsTable)
      .set({
        ...(patch.title               !== undefined ? { title:               patch.title }               : {}),
        ...(patch.agentRole           !== undefined ? { agentRole:           patch.agentRole }           : {}),
        ...(patch.objective           !== undefined ? { objective:           patch.objective }           : {}),
        ...(patch.workOrderIds        !== undefined ? { workOrderIds:        patch.workOrderIds }        : {}),
        ...(patch.touchedEntities     !== undefined ? { touchedEntities:     patch.touchedEntities }     : {}),
        ...(patch.promotedEntityIds   !== undefined ? { promotedEntityIds:   patch.promotedEntityIds }   : {}),
        ...(patch.tokenCount          !== undefined ? { tokenCount:          patch.tokenCount }          : {}),
        ...(patch.tokenThreshold      !== undefined ? { tokenThreshold:      patch.tokenThreshold }      : {}),
        ...(patch.warningThreshold    !== undefined ? { warningThreshold:    patch.warningThreshold }    : {}),
        ...(patch.compactionThreshold !== undefined ? { compactionThreshold: patch.compactionThreshold } : {}),
        ...(patch.status              !== undefined ? { status:              patch.status }              : {}),
        ...(patch.parentConversationId !== undefined ? { parentConversationId: patch.parentConversationId ?? null } : {}),
        ...(patch.handoffId           !== undefined ? { handoffId:           patch.handoffId ?? null }   : {}),
        updatedAt: now(),
      })
      .where(eq(conversationsTable.id, id));
    return this.findById(id).then((c) => c!);
  }

  async lineage(conversationId: string): Promise<Conversation[]> {
    const chain: Conversation[] = [];
    let current = await this.findById(conversationId);
    while (current) {
      chain.unshift(current);
      current = current.parentConversationId
        ? await this.findById(current.parentConversationId)
        : null;
    }
    return chain;
  }
}
