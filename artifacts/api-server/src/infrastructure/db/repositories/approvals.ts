import type {
  Permission, PermissionScope, ApprovalRequest, ApprovalRequestStatus,
  ApprovalDecision, RiskLevel, ApprovalRepository,
} from "@workspace/game-dev-core";
import { generateId, now } from "@workspace/game-dev-core";
import { eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "@workspace/db/schema";
import { approvalRequestsTable, approvalDecisionsTable } from "@workspace/db/schema";

type DB = NodePgDatabase<typeof schema>;

function rowToRequest(row: typeof approvalRequestsTable.$inferSelect): ApprovalRequest {
  return {
    id: row.id,
    projectId: row.projectId,
    subjectId: row.subjectId,
    subjectType: row.subjectType as ApprovalRequest["subjectType"],
    title: row.title,
    description: row.description,
    riskLevel: row.riskLevel as RiskLevel,
    requestedBy: row.requestedBy,
    status: row.status as ApprovalRequestStatus,
    expiresAt: row.expiresAt ?? undefined,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function rowToDecision(row: typeof approvalDecisionsTable.$inferSelect): ApprovalDecision {
  return {
    id: row.id,
    requestId: row.requestId,
    decision: row.decision as "approved" | "rejected",
    decidedBy: row.decidedBy,
    notes: row.notes,
    conditions: (row.conditions as string[] | null) ?? undefined,
    decidedAt: row.decidedAt,
  };
}

export class DrizzleApprovalRepository implements ApprovalRepository {
  constructor(private db: DB) {}

  async createRequest(
    data: Omit<ApprovalRequest, "id" | "createdAt" | "updatedAt">,
  ): Promise<ApprovalRequest> {
    const id = generateId("appr");
    const createdAt = now();
    const updatedAt = createdAt;
    await this.db.insert(approvalRequestsTable).values({
      id, createdAt, updatedAt,
      projectId: data.projectId,
      subjectId: data.subjectId,
      subjectType: data.subjectType,
      title: data.title,
      description: data.description,
      riskLevel: data.riskLevel,
      requestedBy: data.requestedBy,
      status: data.status,
      expiresAt: data.expiresAt ?? null,
    });
    return { ...data, id, createdAt, updatedAt };
  }

  async findRequest(id: string): Promise<ApprovalRequest | null> {
    const [row] = await this.db.select().from(approvalRequestsTable).where(eq(approvalRequestsTable.id, id));
    return row ? rowToRequest(row) : null;
  }

  async pendingForProject(projectId: string): Promise<ApprovalRequest[]> {
    const rows = await this.db
      .select()
      .from(approvalRequestsTable)
      .where(eq(approvalRequestsTable.projectId, projectId));
    return rows.filter((r) => r.status === "pending").map(rowToRequest);
  }

  async decide(
    requestId: string,
    data: Omit<ApprovalDecision, "id" | "decidedAt">,
  ): Promise<ApprovalDecision> {
    const decidedAt = now();
    // Update the request status
    const newStatus: ApprovalRequestStatus = data.decision === "approved" ? "approved" : "rejected";
    await this.db
      .update(approvalRequestsTable)
      .set({ status: newStatus, updatedAt: decidedAt })
      .where(eq(approvalRequestsTable.id, requestId));

    const id = generateId("adec");
    await this.db.insert(approvalDecisionsTable).values({
      id,
      requestId: data.requestId,
      decision: data.decision,
      decidedBy: data.decidedBy,
      notes: data.notes,
      conditions: data.conditions ?? null,
      decidedAt,
    });
    return { ...data, id, decidedAt };
  }

  async findDecision(requestId: string): Promise<ApprovalDecision | null> {
    const rows = await this.db
      .select()
      .from(approvalDecisionsTable)
      .where(eq(approvalDecisionsTable.requestId, requestId));
    const row = rows[0];
    return row ? rowToDecision(row) : null;
  }
}
