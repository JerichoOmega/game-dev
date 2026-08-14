import type {
  Decision, DecisionId, DecisionRevision, DecisionRepository,
} from "@workspace/game-dev-core";
import { formatDecisionId, generateId, now } from "@workspace/game-dev-core";
import { MemStore } from "./mem-store.js";

export class InMemoryDecisionRepository implements DecisionRepository {
  private store = new MemStore<Decision>();
  private _revisions: DecisionRevision[] = [];
  private seq = 0;

  async create(data: Omit<Decision, "id" | "createdAt" | "updatedAt">): Promise<Decision> {
    this.seq += 1;
    const id = formatDecisionId(this.seq);
    const decision: Decision = { ...data, id, createdAt: now(), updatedAt: now() };
    return this.store.add(decision);
  }

  async findById(id: DecisionId): Promise<Decision | null> {
    return this.store.get(id);
  }

  async findByProject(projectId: string): Promise<Decision[]> {
    return this.store.filter((d) => d.projectId === projectId);
  }

  async findBySystem(systemSlug: string): Promise<Decision[]> {
    return this.store.filter((d) => d.affectedSystems.includes(systemSlug));
  }

  async findByRequirement(requirementId: string): Promise<Decision[]> {
    return this.store.filter((d) => d.relatedRequirements.includes(requirementId));
  }

  async update(
    id: DecisionId,
    patch: Partial<Omit<Decision, "id" | "projectId" | "createdAt">>,
  ): Promise<Decision> {
    const existing = this.store.get(id);
    if (!existing) throw new Error(`Decision not found: ${id}`);
    // Record revision before modifying
    this._revisions.push({
      id: generateId("rev"),
      decisionId: id,
      snapshot: { ...existing },
      changedBy: "system",
      changeReason: "update",
      createdAt: now(),
    });
    const updated = { ...existing, ...patch, updatedAt: now() };
    return this.store.set(id, updated);
  }

  async supersede(id: DecisionId, newDecisionId: DecisionId, _reason: string): Promise<Decision> {
    return this.update(id, { status: "superseded", supersededBy: newDecisionId });
  }

  async revisions(id: DecisionId): Promise<DecisionRevision[]> {
    return this._revisions.filter((r) => r.decisionId === id);
  }
}
