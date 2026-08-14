import type { Project, ProjectSettings, ProjectRepository } from "@workspace/game-dev-core";
import { now } from "@workspace/game-dev-core";
import { generateId } from "@workspace/game-dev-core";
import { MemStore } from "./mem-store.js";

export class InMemoryProjectRepository implements ProjectRepository {
  private store = new MemStore<Project>();

  async create(data: Omit<Project, "id" | "createdAt" | "updatedAt">): Promise<Project> {
    const project: Project = {
      ...data,
      id: generateId("proj"),
      createdAt: now(),
      updatedAt: now(),
    };
    return this.store.add(project);
  }

  async findById(id: string): Promise<Project | null> {
    return this.store.get(id);
  }

  async findAll(filter?: Partial<Pick<Project, "status" | "engine">>): Promise<Project[]> {
    return this.store.filter((p) => {
      if (filter?.status && p.status !== filter.status) return false;
      if (filter?.engine && p.engine !== filter.engine) return false;
      return true;
    });
  }

  async update(id: string, patch: Partial<Omit<Project, "id" | "createdAt">>): Promise<Project> {
    const existing = this.store.get(id);
    if (!existing) throw new Error(`Project not found: ${id}`);
    const updated = { ...existing, ...patch, updatedAt: now() };
    return this.store.set(id, updated);
  }

  async delete(id: string): Promise<void> {
    this.store.delete(id);
  }
}
