import type {
  Decision, DecisionId, DecisionRevision, DecisionApproval, DecisionRepository,
} from "@workspace/game-dev-core";
import { formatDecisionId, generateId, now } from "@workspace/game-dev-core";
import { eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "@workspace/db/schema";
import { decisionsTable, decisionRevisionsTable } from "@workspace/db/schema";

type DB = NodePgDatabase<typeof schema>;

// ---------------------------------------------------------------------------
// JSONB mapping helpers
// ---------------------------------------------------------------------------

/**
 * Map the `approval` JSONB column to a typed DecisionApproval.
 * Does NOT use `as any` — validates required fields explicitly.
 */
function toDecisionApproval(raw: unknown): DecisionApproval | undefined {
  if (raw === null || raw === undefined || typeof raw !== "object") return undefined;
  const v = raw as Record<string, unknown>;
  if (typeof v["approvedBy"] !== "string" || typeof v["approvedAt"] !== "string") return undefined;
  return {
    approvedBy: v["approvedBy"],
    approvedAt: v["approvedAt"],
    ...(typeof v["notes"] === "string" ? { notes: v["notes"] } : {}),
  };
}

// ---------------------------------------------------------------------------
// Row → domain mapper
// ---------------------------------------------------------------------------

function rowToDecision(row: typeof decisionsTable.$inferSelect): Decision {
  return {
    id: row.id as DecisionId,
    projectId: row.projectId,
    title: row.title,
    context: row.context,
    rationale: row.rationale,
    alternatives: (row.alternatives as string[] | null) ?? undefined,
    consequences: row.consequences ?? undefined,
    category: row.category as Decision["category"],
    status: row.status as Decision["status"],
    riskLevel: row.riskLevel as Decision["riskLevel"],
    source: row.source,
    approval: toDecisionApproval(row.approval),
    affectedSystems: (row.affectedSystems as string[]) ?? [],
    relatedRequirements: (row.relatedRequirements as string[]) ?? [],
    supersedes: (row.supersedes as string[]) ?? [],
    supersededBy: row.supersededBy ?? undefined,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

// ---------------------------------------------------------------------------
// Repository
// ---------------------------------------------------------------------------

export class DrizzleDecisionRepository implements DecisionRepository {
  constructor(private db: DB) {}

  private seq = 0;

  async create(data: Omit<Decision, "id" | "createdAt" | "updatedAt">): Promise<Decision> {
    // Sequence-based DEC-NNNN id — count existing rows to derive next number
    const existing = await this.db.select({ id: decisionsTable.id }).from(decisionsTable);
    this.seq = Math.max(this.seq, existing.length);
    this.seq += 1;
    const id = formatDecisionId(this.seq);
    const createdAt = now();
    const updatedAt = createdAt;

    await this.db.insert(decisionsTable).values({
      id, createdAt, updatedAt,
      projectId: data.projectId,
      title: data.title,
      context: data.context,
      rationale: data.rationale,
      alternatives: data.alternatives ?? null,
      consequences: data.consequences ?? null,
      category: data.category,
      status: data.status,
      riskLevel: data.riskLevel,
      source: data.source,
      approval: data.approval ?? null,
      affectedSystems: data.affectedSystems,
      relatedRequirements: data.relatedRequirements,
      supersedes: data.supersedes,
      supersededBy: data.supersededBy ?? null,
    });

    return { ...data, id: id as DecisionId, createdAt, updatedAt };
  }

  async findById(id: DecisionId): Promise<Decision | null> {
    const [row] = await this.db.select().from(decisionsTable).where(eq(decisionsTable.id, id));
    return row ? rowToDecision(row) : null;
  }

  async findByProject(projectId: string): Promise<Decision[]> {
    const rows = await this.db.select().from(decisionsTable).where(eq(decisionsTable.projectId, projectId));
    return rows.map(rowToDecision);
  }

  async findBySystem(systemSlug: string): Promise<Decision[]> {
    const rows = await this.db.select().from(decisionsTable);
    return rows
      .filter((r) => (r.affectedSystems as string[]).includes(systemSlug))
      .map(rowToDecision);
  }

  async findByRequirement(requirementId: string): Promise<Decision[]> {
    const rows = await this.db.select().from(decisionsTable);
    return rows
      .filter((r) => (r.relatedRequirements as string[]).includes(requirementId))
      .map(rowToDecision);
  }

  async update(id: DecisionId, patch: Partial<Omit<Decision, "id" | "projectId" | "createdAt">>): Promise<Decision> {
    const updatedAt = now();
    await this.db.update(decisionsTable).set({ ...patch, updatedAt }).where(eq(decisionsTable.id, id));
    const result = await this.findById(id);
    if (!result) throw new Error(`Decision not found: ${id}`);
    return result;
  }

  async supersede(id: DecisionId, newDecisionId: DecisionId, reason: string): Promise<Decision> {
    return this.update(id, { status: "superseded", supersededBy: newDecisionId });
  }

  async revisions(id: DecisionId): Promise<DecisionRevision[]> {
    const rows = await this.db
      .select()
      .from(decisionRevisionsTable)
      .where(eq(decisionRevisionsTable.decisionId, id));
    return rows.map((r) => ({
      id: r.id,
      decisionId: r.decisionId as DecisionId,
      snapshot: r.snapshot as Decision,
      changedBy: r.changedBy,
      changeReason: r.changeReason,
      createdAt: r.createdAt,
    }));
  }
}
