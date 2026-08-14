import type {
  Requirement, RequirementId, RequirementRevision, RequirementRepository,
  RequirementType,
} from "@workspace/game-dev-core";
import { formatRequirementId, generateId, now } from "@workspace/game-dev-core";
import { eq, and } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "@workspace/db/schema";
import { requirementsTable, requirementRevisionsTable } from "@workspace/db/schema";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Derive the REQ category code from the domain RequirementType. */
function deriveCategoryCode(type: RequirementType): string {
  switch (type) {
    case "functional":     return "FUNC";
    case "non_functional": return "NONFUNC";
    case "design":         return "DESIGN";
    case "technical":      return "TECH";
    case "narrative":      return "NARR";
    case "accessibility":  return "ACCESS";
    default:               return (type as string).toUpperCase();
  }
}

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

  async create(data: Omit<Requirement, "id" | "createdAt" | "updatedAt">): Promise<Requirement> {
    // Derive stable REQ-CATEGORY-NNN ID.
    // The seq counter is GLOBAL across all projects (requirements.id is the PK
    // and must be unique DB-wide), derived by counting all existing rows whose
    // id starts with the same REQ-<CATEGORY>- prefix.
    const category = deriveCategoryCode(data.type);
    const allWithCategory = await this.db
      .select({ id: requirementsTable.id })
      .from(requirementsTable);
    const seq = allWithCategory.filter((r) => r.id.startsWith(`REQ-${category}-`)).length + 1;
    const id = formatRequirementId(category, seq);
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
