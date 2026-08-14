import type {
  Requirement, RequirementId, RequirementRevision, RequirementRepository,
} from "@workspace/game-dev-core";
import { formatRequirementId, generateId, now } from "@workspace/game-dev-core";
import { MemStore } from "./mem-store.js";

export class InMemoryRequirementRepository implements RequirementRepository {
  private store = new MemStore<Requirement>();
  private _revisions: RequirementRevision[] = [];
  /** Per-(projectId, category) → next sequence number */
  private seq = new Map<string, number>();

  async create(data: Omit<Requirement, "id" | "createdAt" | "updatedAt">): Promise<Requirement> {
    // Derive category from type (e.g. "functional" → "FUNC")
    const category = deriveCategory(data.type);
    const seqKey = `${data.projectId}:${category}`;
    const next = (this.seq.get(seqKey) ?? 0) + 1;
    this.seq.set(seqKey, next);
    const id = formatRequirementId(category, next);
    const req: Requirement = { ...data, id, createdAt: now(), updatedAt: now() };
    return this.store.add(req);
  }

  async findById(id: RequirementId): Promise<Requirement | null> {
    return this.store.get(id);
  }

  async findByProject(projectId: string): Promise<Requirement[]> {
    return this.store.filter((r) => r.projectId === projectId);
  }

  async findBySystem(systemSlug: string): Promise<Requirement[]> {
    return this.store.filter((r) => r.affectedSystems.includes(systemSlug));
  }

  async update(
    id: RequirementId,
    patch: Partial<Omit<Requirement, "id" | "projectId" | "createdAt">>,
  ): Promise<Requirement> {
    const existing = this.store.get(id);
    if (!existing) throw new Error(`Requirement not found: ${id}`);
    // Record revision before modifying
    this._revisions.push({
      id: generateId("rev"),
      requirementId: id,
      snapshot: { ...existing },
      changedBy: "system",
      changeReason: "update",
      createdAt: now(),
    });
    const updated = { ...existing, ...patch, updatedAt: now() };
    return this.store.set(id, updated);
  }

  async deprecate(id: RequirementId, supersededBy: RequirementId, _reason: string): Promise<Requirement> {
    return this.update(id, { status: "deprecated", supersededBy });
  }

  async revisions(id: RequirementId): Promise<RequirementRevision[]> {
    return this._revisions.filter((r) => r.requirementId === id);
  }
}

/** Map RequirementType to a short category code for the stable ID */
function deriveCategory(type: string): string {
  const map: Record<string, string> = {
    functional: "FUNC",
    non_functional: "NONFUNC",
    design: "DESIGN",
    technical: "TECH",
    narrative: "NARR",
    accessibility: "ACCESS",
  };
  return map[type] ?? "GEN";
}
