import type { Evidence, EvidenceType, EvidenceStatus, EvidenceRepository } from "@workspace/game-dev-core";
import { generateId, now } from "@workspace/game-dev-core";
import { MemStore } from "./mem-store.js";

export class InMemoryEvidenceRepository implements EvidenceRepository {
  private store = new MemStore<Evidence>();

  async create(data: Omit<Evidence, "id" | "createdAt" | "updatedAt">): Promise<Evidence> {
    const ev: Evidence = { ...data, id: generateId("ev"), createdAt: now(), updatedAt: now() };
    return this.store.add(ev);
  }

  async findById(id: string): Promise<Evidence | null> {
    return this.store.get(id);
  }

  async findByProject(projectId: string, filter?: { type?: EvidenceType; status?: EvidenceStatus }): Promise<Evidence[]> {
    return this.store.filter((e) => {
      if (e.projectId !== projectId) return false;
      if (filter?.type && e.type !== filter.type) return false;
      if (filter?.status && e.status !== filter.status) return false;
      return true;
    });
  }

  async update(id: string, patch: Partial<Omit<Evidence, "id" | "projectId" | "createdAt">>): Promise<Evidence> {
    const existing = this.store.get(id);
    if (!existing) throw new Error(`Evidence not found: ${id}`);
    return this.store.set(id, { ...existing, ...patch, updatedAt: now() });
  }

  async humanVerify(id: string, verifiedBy: string, notes?: string): Promise<Evidence> {
    return this.update(id, {
      humanVerified: true,
      humanVerifiedBy: verifiedBy,
      humanVerifiedAt: now(),
      notes: notes ?? undefined,
    });
  }
}
