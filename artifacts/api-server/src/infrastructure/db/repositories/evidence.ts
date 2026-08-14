import type {
  Evidence, EvidenceType, EvidenceStatus, EvidenceRepository, TestRunEvidence,
} from "@workspace/game-dev-core";
import { generateId, now } from "@workspace/game-dev-core";
import { eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "@workspace/db/schema";
import { evidenceTable } from "@workspace/db/schema";

type DB = NodePgDatabase<typeof schema>;

// ---------------------------------------------------------------------------
// Row → domain mapper
// ---------------------------------------------------------------------------

function rowToEvidence(row: typeof evidenceTable.$inferSelect): Evidence {
  const base: Evidence = {
    id: row.id,
    projectId: row.projectId,
    type: row.type as EvidenceType,
    status: row.status as EvidenceStatus,
    title: row.title,
    description: row.description,
    artifactPath: row.artifactPath ?? undefined,
    artifactUrl: row.artifactUrl ?? undefined,
    producedBy: row.producedBy,
    capturedAt: row.capturedAt,
    humanVerified: row.humanVerified,
    humanVerifiedBy: row.humanVerifiedBy ?? undefined,
    humanVerifiedAt: row.humanVerifiedAt ?? undefined,
    notes: row.notes ?? undefined,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };

  // Enrich with TestRunEvidence fields if present — typed explicitly, not via `as any`
  if (row.type === "test_run" && row.suiteName != null) {
    const testRun = base as TestRunEvidence;
    (testRun as { suiteName: string }).suiteName = row.suiteName;
    (testRun as { totalTests: number }).totalTests = row.totalTests ?? 0;
    (testRun as { passed: number }).passed = row.passed ?? 0;
    (testRun as { failed: number }).failed = row.failed ?? 0;
    (testRun as { skipped: number }).skipped = row.skipped ?? 0;
    (testRun as { results: unknown[] }).results = [];
    return testRun;
  }

  return base;
}

/**
 * Extract TestRunEvidence-specific fields from the Evidence input.
 * Uses discriminated union narrowing rather than `as any`.
 */
function extractTestRunFields(data: Evidence | (Evidence & Partial<TestRunEvidence>)): {
  suiteName: string | null;
  totalTests: number | null;
  passed: number | null;
  failed: number | null;
  skipped: number | null;
} {
  if (data.type === "test_run") {
    const tr = data as Partial<TestRunEvidence>;
    return {
      suiteName: tr.suiteName ?? null,
      totalTests: tr.totalTests ?? null,
      passed: tr.passed ?? null,
      failed: tr.failed ?? null,
      skipped: tr.skipped ?? null,
    };
  }
  return { suiteName: null, totalTests: null, passed: null, failed: null, skipped: null };
}

// ---------------------------------------------------------------------------
// Repository
// ---------------------------------------------------------------------------

export class DrizzleEvidenceRepository implements EvidenceRepository {
  constructor(private db: DB) {}

  async create(data: Omit<Evidence, "id" | "createdAt" | "updatedAt">): Promise<Evidence> {
    const id = generateId("ev");
    const createdAt = now();
    const updatedAt = createdAt;
    const testRunFields = extractTestRunFields(data as Evidence);

    await this.db.insert(evidenceTable).values({
      id, createdAt, updatedAt,
      projectId: data.projectId,
      type: data.type,
      status: data.status,
      title: data.title,
      description: data.description,
      artifactPath: data.artifactPath ?? null,
      artifactUrl: data.artifactUrl ?? null,
      producedBy: data.producedBy,
      capturedAt: data.capturedAt,
      humanVerified: data.humanVerified,
      humanVerifiedBy: data.humanVerifiedBy ?? null,
      humanVerifiedAt: data.humanVerifiedAt ?? null,
      notes: data.notes ?? null,
      ...testRunFields,
    });
    return { ...data, id, createdAt, updatedAt };
  }

  async findById(id: string): Promise<Evidence | null> {
    const [row] = await this.db.select().from(evidenceTable).where(eq(evidenceTable.id, id));
    return row ? rowToEvidence(row) : null;
  }

  async findByProject(
    projectId: string,
    filter?: { type?: EvidenceType; status?: EvidenceStatus },
  ): Promise<Evidence[]> {
    const rows = await this.db.select().from(evidenceTable).where(eq(evidenceTable.projectId, projectId));
    return rows
      .filter((r) => {
        if (filter?.type && r.type !== filter.type) return false;
        if (filter?.status && r.status !== filter.status) return false;
        return true;
      })
      .map(rowToEvidence);
  }

  async update(
    id: string,
    patch: Partial<Omit<Evidence, "id" | "projectId" | "createdAt">>,
  ): Promise<Evidence> {
    const updatedAt = now();
    await this.db.update(evidenceTable).set({ ...patch, updatedAt }).where(eq(evidenceTable.id, id));
    const result = await this.findById(id);
    if (!result) throw new Error(`Evidence not found: ${id}`);
    return result;
  }

  async humanVerify(id: string, verifiedBy: string, notes?: string): Promise<Evidence> {
    return this.update(id, {
      humanVerified: true,
      humanVerifiedBy: verifiedBy,
      humanVerifiedAt: now(),
      notes,
    });
  }
}
