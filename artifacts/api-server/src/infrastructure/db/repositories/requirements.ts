import type {
  Requirement, RequirementId, RequirementRevision, RequirementRepository,
} from "@workspace/game-dev-core";
import { generateId, now } from "@workspace/game-dev-core";
import { eq, and } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "@workspace/db/schema";
import { requirementsTable, requirementRevisionsTable } from "@workspace/db/schema";

type DB = NodePgDatabase<typeof schema>;

function rowToRequirement(row: typeof requirementsTable.$inferSelect): Requirement {
  return {
    id: row.id as RequirementId,
    projectId: row.projectId,
    title: row.title,
    description: row.description,
    type: row.type as Requirement["type"],
    status: row.status as Requirement["status"],
    priority: row.priority as Requirement["priority"],
    source: row.source,
    affectedSystems: (row.affectedSystems as string[]) ?? [],
    relatedDecisions: (row.relatedDecisions as string[]) ?? [],
    implementationRefs: (row.implementationRefs as string[]) ?? [],
    tests: (row.tests as string[]) ?? [],
    evidence: (row.evidence as string[]) ?? [],
    supersededBy: row.supersededBy ?? undefined,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class DrizzleRequirementRepository implements RequirementRepository {
  constructor(private db: DB) {}

  async create(data: Omit<Requirement, "id" | "createdAt" | "updatedAt"> & { id?: string }): Promise<Requirement> {
    const id = (data as any).id ?? generateId("req");
    const createdAt = now();
    const updatedAt = createdAt;

    await this.db.insert(requirementsTable).values({
      id, createdAt, updatedAt,
      projectId: data.projectId,
      title: data.title,
      description: data.description,
      type: data.type,
      status: data.status,
      priority: data.priority,
      source: data.source,
      affectedSystems: data.affectedSystems,
      relatedDecisions: data.relatedDecisions,
      implementationRefs: data.implementationRefs,
      tests: data.tests,
      evidence: data.evidence,
      supersededBy: data.supersededBy ?? null,
    });

    return { ...data, id: id as RequirementId, createdAt, updatedAt };
  }

  async findById(id: RequirementId): Promise<Requirement | null> {
    const [row] = await this.db.select().from(requirementsTable).where(eq(requirementsTable.id, id));
    return row ? rowToRequirement(row) : null;
  }

  async findByProject(projectId: string): Promise<Requirement[]> {
    const rows = await this.db.select().from(requirementsTable).where(eq(requirementsTable.projectId, projectId));
    return rows.map(rowToRequirement);
  }

  async findBySystem(systemSlug: string): Promise<Requirement[]> {
    // JSONB @> operator via raw; for simplicity use client-side filter here
    const rows = await this.db.select().from(requirementsTable);
    return rows
      .filter((r) => (r.affectedSystems as string[]).includes(systemSlug))
      .map(rowToRequirement);
  }

  async update(id: RequirementId, patch: Partial<Omit<Requirement, "id" | "projectId" | "createdAt">>): Promise<Requirement> {
    const updatedAt = now();
    await this.db.update(requirementsTable).set({ ...patch, updatedAt }).where(eq(requirementsTable.id, id));
    const result = await this.findById(id);
    if (!result) throw new Error(`Requirement not found: ${id}`);
    return result;
  }

  async deprecate(id: RequirementId, supersededBy: RequirementId, reason: string): Promise<Requirement> {
    return this.update(id, { status: "deprecated", supersededBy });
  }

  async revisions(id: RequirementId): Promise<RequirementRevision[]> {
    const rows = await this.db
      .select()
      .from(requirementRevisionsTable)
      .where(eq(requirementRevisionsTable.requirementId, id));
    return rows.map((r) => ({
      id: r.id,
      requirementId: r.requirementId as RequirementId,
      snapshot: r.snapshot as Requirement,
      changedBy: r.changedBy,
      changeReason: r.changeReason,
      createdAt: r.createdAt,
    }));
  }
}
