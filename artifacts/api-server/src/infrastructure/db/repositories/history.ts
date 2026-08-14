import type {
  Change, ChangeCategory, Commit, TimelineEntry, EntityRef, EntityKind,
  HistoryRepository,
} from "@workspace/game-dev-core";
import { generateId, now } from "@workspace/game-dev-core";
import { eq, and } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "@workspace/db/schema";
import { changesTable, commitsTable } from "@workspace/db/schema";

type DB = NodePgDatabase<typeof schema>;

// ---------------------------------------------------------------------------
// JSONB mapping helpers
// ---------------------------------------------------------------------------

function toEntityRef(raw: unknown): EntityRef {
  const v = raw as Record<string, unknown>;
  return {
    kind: v["kind"] as EntityKind,
    id: v["id"] as string,
    ...(typeof v["label"] === "string" ? { label: v["label"] } : {}),
  };
}

function toEntityRefArray(raw: unknown): EntityRef[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(toEntityRef);
}

// ---------------------------------------------------------------------------
// Row → domain mappers
// ---------------------------------------------------------------------------

function rowToChange(row: typeof changesTable.$inferSelect): Change {
  return {
    id: row.id,
    projectId: row.projectId,
    category: row.category as ChangeCategory,
    subject: { kind: row.subjectKind as EntityKind, id: row.subjectId },
    before: row.beforeSnapshot ?? undefined,
    after: row.afterSnapshot ?? undefined,
    summary: row.summary,
    initiatedBy: row.initiatedBy,
    workOrderId: row.workOrderId ?? undefined,
    commitId: row.commitId ?? undefined,
    occurredAt: row.occurredAt,
  };
}

function rowToCommit(row: typeof commitsTable.$inferSelect): Commit {
  return {
    id: row.id,
    projectId: row.projectId,
    sha: row.sha,
    message: row.message,
    author: row.author,
    branch: row.branch,
    changeIds: (row.changeIds as string[]) ?? [],
    touchedEntities: toEntityRefArray(row.touchedEntities),
    committedAt: row.committedAt,
    source: row.source as "agent" | "human",
  };
}

// ---------------------------------------------------------------------------
// Repository
// ---------------------------------------------------------------------------

export class DrizzleHistoryRepository implements HistoryRepository {
  constructor(private db: DB) {}

  async recordChange(data: Omit<Change, "id" | "occurredAt">): Promise<Change> {
    const id = generateId("chg");
    const occurredAt = now();
    await this.db.insert(changesTable).values({
      id,
      projectId: data.projectId,
      category: data.category,
      subjectKind: data.subject.kind,
      subjectId: data.subject.id,
      beforeSnapshot: data.before ?? null,
      afterSnapshot: data.after ?? null,
      summary: data.summary,
      initiatedBy: data.initiatedBy,
      workOrderId: data.workOrderId ?? null,
      commitId: data.commitId ?? null,
      occurredAt,
    });
    return { ...data, id, occurredAt };
  }

  async recordCommit(data: Omit<Commit, "id">): Promise<Commit> {
    const id = generateId("cmt");
    await this.db.insert(commitsTable).values({
      id,
      projectId: data.projectId,
      sha: data.sha,
      message: data.message,
      author: data.author,
      branch: data.branch,
      changeIds: data.changeIds,
      touchedEntities: data.touchedEntities,
      committedAt: data.committedAt,
      source: data.source,
    });
    return { ...data, id };
  }

  async changesForProject(projectId: string, limit = 100): Promise<Change[]> {
    const rows = await this.db
      .select()
      .from(changesTable)
      .where(eq(changesTable.projectId, projectId));
    return rows
      .sort((a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime())
      .slice(0, limit)
      .map(rowToChange);
  }

  async changesForEntity(entity: EntityRef, limit = 100): Promise<Change[]> {
    const rows = await this.db
      .select()
      .from(changesTable)
      .where(
        and(
          eq(changesTable.subjectKind, entity.kind),
          eq(changesTable.subjectId, entity.id),
        ),
      );
    return rows
      .sort((a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime())
      .slice(0, limit)
      .map(rowToChange);
  }

  async timeline(projectId: string, since?: string, limit = 50): Promise<TimelineEntry[]> {
    const sinceDate = since ? new Date(since) : new Date(0);

    const [changeRows, commitRows] = await Promise.all([
      this.db.select().from(changesTable).where(eq(changesTable.projectId, projectId)),
      this.db.select().from(commitsTable).where(eq(commitsTable.projectId, projectId)),
    ]);

    const entries: TimelineEntry[] = [
      ...changeRows
        .filter((r) => new Date(r.occurredAt) > sinceDate)
        .map((r): TimelineEntry => ({
          type: "change",
          id: r.id,
          summary: r.summary,
          actor: r.initiatedBy,
          occurredAt: r.occurredAt,
          entityKind: r.subjectKind as EntityKind,
          entityId: r.subjectId,
        })),
      ...commitRows
        .filter((r) => new Date(r.committedAt) > sinceDate)
        .map((r): TimelineEntry => ({
          type: "commit",
          id: r.id,
          summary: r.message,
          actor: r.author,
          occurredAt: r.committedAt,
        })),
    ];

    return entries
      .sort((a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime())
      .slice(0, limit);
  }

  async findCommit(projectId: string, shaPrefix: string): Promise<Commit | null> {
    const rows = await this.db
      .select()
      .from(commitsTable)
      .where(eq(commitsTable.projectId, projectId));
    const row = rows.find((r) => r.sha.startsWith(shaPrefix));
    return row ? rowToCommit(row) : null;
  }
}
