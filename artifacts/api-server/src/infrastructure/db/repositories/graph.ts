import type {
  EntityRef, RelationshipType, Relationship, GraphQuery, GraphQueryResult,
  ProjectGraphRepository,
} from "@workspace/game-dev-core";
import { generateId, now } from "@workspace/game-dev-core";
import { eq, or, and } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "@workspace/db/schema";
import { relationshipsTable } from "@workspace/db/schema";

type DB = NodePgDatabase<typeof schema>;

function rowToRelationship(row: typeof relationshipsTable.$inferSelect): Relationship {
  return {
    id: row.id,
    projectId: row.projectId,
    from: { kind: row.fromKind as EntityRef["kind"], id: row.fromId, label: row.fromLabel ?? undefined },
    type: row.type as RelationshipType,
    to: { kind: row.toKind as EntityRef["kind"], id: row.toId, label: row.toLabel ?? undefined },
    notes: row.notes ?? undefined,
    createdBy: row.createdBy,
    createdAt: row.createdAt,
  };
}

export class DrizzleProjectGraphRepository implements ProjectGraphRepository {
  constructor(private db: DB) {}

  async addRelationship(data: Omit<Relationship, "id" | "createdAt">): Promise<Relationship> {
    const id = generateId("rel");
    const createdAt = now();
    await this.db.insert(relationshipsTable).values({
      id, createdAt,
      projectId: data.projectId,
      fromKind: data.from.kind,
      fromId: data.from.id,
      fromLabel: data.from.label ?? null,
      type: data.type,
      toKind: data.to.kind,
      toId: data.to.id,
      toLabel: data.to.label ?? null,
      notes: data.notes ?? null,
      createdBy: data.createdBy,
    });
    return { ...data, id, createdAt };
  }

  async removeRelationship(id: string): Promise<void> {
    await this.db.delete(relationshipsTable).where(eq(relationshipsTable.id, id));
  }

  async relationshipsFor(entity: EntityRef): Promise<Relationship[]> {
    const rows = await this.db.select().from(relationshipsTable).where(
      or(
        and(eq(relationshipsTable.fromId, entity.id), eq(relationshipsTable.fromKind, entity.kind)),
        and(eq(relationshipsTable.toId, entity.id), eq(relationshipsTable.toKind, entity.kind)),
      ),
    );
    return rows.map(rowToRelationship);
  }

  async outbound(entity: EntityRef, type?: RelationshipType): Promise<Relationship[]> {
    const rows = await this.db.select().from(relationshipsTable).where(
      and(
        eq(relationshipsTable.fromId, entity.id),
        eq(relationshipsTable.fromKind, entity.kind),
        ...(type ? [eq(relationshipsTable.type, type)] : []),
      ),
    );
    return rows.map(rowToRelationship);
  }

  async inbound(entity: EntityRef, type?: RelationshipType): Promise<Relationship[]> {
    const rows = await this.db.select().from(relationshipsTable).where(
      and(
        eq(relationshipsTable.toId, entity.id),
        eq(relationshipsTable.toKind, entity.kind),
        ...(type ? [eq(relationshipsTable.type, type)] : []),
      ),
    );
    return rows.map(rowToRelationship);
  }

  async query(q: GraphQuery): Promise<GraphQueryResult> {
    // BFS traversal via iterative DB queries
    const depth = q.depth ?? 1;
    const visited = new Set<string>();
    const result: Relationship[] = [];
    const reachable: EntityRef[] = [];

    const key = (e: EntityRef) => `${e.kind}:${e.id}`;

    const queue: Array<{ entity: EntityRef; remaining: number }> = [
      { entity: q.origin, remaining: depth },
    ];

    while (queue.length > 0) {
      const { entity, remaining } = queue.shift()!;
      const k = key(entity);
      if (visited.has(k) || remaining <= 0) continue;
      visited.add(k);

      const edges = q.inbound
        ? await this.inbound(entity, q.relationshipTypes?.[0])
        : await this.outbound(entity, q.relationshipTypes?.[0]);

      for (const edge of edges) {
        if (q.relationshipTypes && !q.relationshipTypes.includes(edge.type)) continue;
        result.push(edge);
        const next = q.inbound ? edge.from : edge.to;
        if (!q.targetKinds || q.targetKinds.includes(next.kind)) {
          reachable.push(next);
        }
        queue.push({ entity: next, remaining: remaining - 1 });
      }
    }

    return { origin: q.origin, relationships: result, reachable };
  }

  async impactedBy(entity: EntityRef, depth = 2): Promise<EntityRef[]> {
    const result = await this.query({ origin: entity, depth, inbound: false });
    return result.reachable;
  }
}
