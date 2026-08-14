import type { Project, ProjectRepository } from "@workspace/game-dev-core";
import { generateId, now } from "@workspace/game-dev-core";
import { eq, and } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "@workspace/db/schema";
import { projectsTable, projectSettingsTable } from "@workspace/db/schema";

type DB = NodePgDatabase<typeof schema>;

function rowToProject(row: typeof projectsTable.$inferSelect): Project {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    status: row.status as Project["status"],
    engine: row.engine as Project["engine"],
    visibility: row.visibility as Project["visibility"],
    repositoryPath: row.repositoryPath ?? undefined,
    repositoryUrl: row.repositoryUrl ?? undefined,
    defaultBranch: row.defaultBranch ?? undefined,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class DrizzleProjectRepository implements ProjectRepository {
  constructor(private db: DB) {}

  async create(data: Omit<Project, "id" | "createdAt" | "updatedAt">): Promise<Project> {
    const id = generateId("proj");
    const createdAt = now();
    const updatedAt = createdAt;

    await this.db.insert(projectsTable).values({
      id, createdAt, updatedAt,
      name: data.name,
      description: data.description,
      status: data.status,
      engine: data.engine,
      visibility: data.visibility,
      repositoryPath: data.repositoryPath ?? null,
      repositoryUrl: data.repositoryUrl ?? null,
      defaultBranch: data.defaultBranch ?? null,
    });

    return { ...data, id, createdAt, updatedAt };
  }

  async findById(id: string): Promise<Project | null> {
    const [row] = await this.db.select().from(projectsTable).where(eq(projectsTable.id, id));
    return row ? rowToProject(row) : null;
  }

  async findAll(filter?: Partial<Pick<Project, "status" | "engine">>): Promise<Project[]> {
    let query = this.db.select().from(projectsTable);
    const rows = await query;
    return rows
      .filter((r) => {
        if (filter?.status && r.status !== filter.status) return false;
        if (filter?.engine && r.engine !== filter.engine) return false;
        return true;
      })
      .map(rowToProject);
  }

  async update(id: string, patch: Partial<Omit<Project, "id" | "createdAt">>): Promise<Project> {
    const updatedAt = now();
    await this.db.update(projectsTable).set({ ...patch, updatedAt }).where(eq(projectsTable.id, id));
    const result = await this.findById(id);
    if (!result) throw new Error(`Project not found: ${id}`);
    return result;
  }

  async delete(id: string): Promise<void> {
    await this.db.delete(projectsTable).where(eq(projectsTable.id, id));
  }
}
