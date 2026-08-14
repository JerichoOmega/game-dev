import type { ApprovalRequest, ApprovalDecision, ApprovalRepository } from "@workspace/game-dev-core";
import { generateId, now } from "@workspace/game-dev-core";
import { MemStore } from "./mem-store.js";

export class InMemoryApprovalRepository implements ApprovalRepository {
  private requests = new MemStore<ApprovalRequest>();
  private decisions: ApprovalDecision[] = [];

  async createRequest(data: Omit<ApprovalRequest, "id" | "createdAt" | "updatedAt">): Promise<ApprovalRequest> {
    const req: ApprovalRequest = { ...data, id: generateId("appr"), createdAt: now(), updatedAt: now() };
    return this.requests.add(req);
  }

  async findRequest(id: string): Promise<ApprovalRequest | null> {
    return this.requests.get(id);
  }

  async pendingForProject(projectId: string): Promise<ApprovalRequest[]> {
    return this.requests.filter((r) => r.projectId === projectId && r.status === "pending");
  }

  async decide(requestId: string, data: Omit<ApprovalDecision, "id" | "decidedAt">): Promise<ApprovalDecision> {
    // Update request status
    const req = this.requests.get(requestId);
    if (req) {
      this.requests.set(requestId, { ...req, status: data.decision === "approved" ? "approved" : "rejected", updatedAt: now() });
    }
    const decision: ApprovalDecision = { ...data, id: generateId("adec"), decidedAt: now() };
    this.decisions.push(decision);
    return decision;
  }

  async findDecision(requestId: string): Promise<ApprovalDecision | null> {
    return this.decisions.find((d) => d.requestId === requestId) ?? null;
  }
}
