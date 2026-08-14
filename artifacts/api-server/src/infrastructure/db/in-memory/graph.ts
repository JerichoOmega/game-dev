import type {
  EntityRef, RelationshipType, Relationship, GraphQuery, GraphQueryResult,
  ProjectGraphRepository,
} from "@workspace/game-dev-core";
import { generateId, now } from "@workspace/game-dev-core";
import { MemStore } from "./mem-store.js";

export class InMemoryProjectGraphRepository implements ProjectGraphRepository {
  private store = new MemStore<Relationship>();

  async addRelationship(data: Omit<Relationship, "id" | "createdAt">): Promise<Relationship> {
    const rel: Relationship = { ...data, id: generateId("rel"), createdAt: now() };
    return this.store.add(rel);
  }

  async removeRelationship(id: string): Promise<void> {
    this.store.delete(id);
  }

  async relationshipsFor(entity: EntityRef): Promise<Relationship[]> {
    return this.store.filter(
      (r) => (r.from.id === entity.id && r.from.kind === entity.kind) ||
             (r.to.id === entity.id && r.to.kind === entity.kind),
    );
  }

  async outbound(entity: EntityRef, type?: RelationshipType): Promise<Relationship[]> {
    return this.store.filter(
      (r) => r.from.id === entity.id && r.from.kind === entity.kind &&
             (type == null || r.type === type),
    );
  }

  async inbound(entity: EntityRef, type?: RelationshipType): Promise<Relationship[]> {
    return this.store.filter(
      (r) => r.to.id === entity.id && r.to.kind === entity.kind &&
             (type == null || r.type === type),
    );
  }

  async query(q: GraphQuery): Promise<GraphQueryResult> {
    const depth = q.depth ?? 1;
    const visited = new Set<string>();
    const result: Relationship[] = [];
    const reachable: EntityRef[] = [];

    const key = (e: EntityRef) => `${e.kind}:${e.id}`;

    const traverse = async (entity: EntityRef, remaining: number) => {
      const k = key(entity);
      if (visited.has(k) || remaining <= 0) return;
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
        await traverse(next, remaining - 1);
      }
    };

    await traverse(q.origin, depth);

    return { origin: q.origin, relationships: result, reachable };
  }

  async impactedBy(entity: EntityRef, depth = 2): Promise<EntityRef[]> {
    const result = await this.query({ origin: entity, depth, inbound: false });
    return result.reachable;
  }
}
