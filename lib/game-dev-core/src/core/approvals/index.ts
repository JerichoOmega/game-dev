/**
 * Governance & Approvals — risk-based autonomy controls.
 *
 * Every consequential action in Game Dev is classified into a risk tier:
 *
 *   GREEN  — low risk; may execute automatically
 *   YELLOW — medium risk; requires agent review before execution
 *   RED    — high risk; requires explicit human approval
 *
 * No agent may bypass this classification.  The governance layer is the
 * architectural boundary between the AI team and the human Creative Director.
 */

// ---------------------------------------------------------------------------
// Risk tiers
// ---------------------------------------------------------------------------

export type RiskLevel = "green" | "yellow" | "red";

/** Describe what each level means in terms of required authorization */
export const RISK_LEVEL_POLICY: Record<RiskLevel, string> = {
  green:  "Automatic execution allowed. Action is low-risk and reversible.",
  yellow: "Review required. A senior agent or human lead must confirm before execution.",
  red:    "Human approval required. Creative Director or designated approver must explicitly authorize.",
};

// ---------------------------------------------------------------------------
// Permissions
// ---------------------------------------------------------------------------

export type PermissionScope =
  | "project:read"
  | "project:write"
  | "requirement:read"
  | "requirement:write"
  | "decision:read"
  | "decision:write"
  | "task:read"
  | "task:write"
  | "work_order:read"
  | "work_order:write"
  | "code:read"
  | "code:write"
  | "asset:read"
  | "asset:write"
  | "test:read"
  | "test:write"
  | "evidence:write"
  | "history:read"
  | "governance:approve"
  | "governance:reject";

export interface Permission {
  readonly id: string;
  scope: PermissionScope;
  /** Who or what holds this permission */
  grantedTo: string;
  /** Who granted it */
  grantedBy: string;
  /** Optional ISO-8601 expiry */
  expiresAt?: string;
  grantedAt: string;
}

// ---------------------------------------------------------------------------
// Approval lifecycle
// ---------------------------------------------------------------------------

export type ApprovalRequestStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "expired"
  | "withdrawn";

export interface ApprovalRequest {
  readonly id: string;
  readonly projectId: string;
  /** The work order or agent run that triggered this approval request */
  subjectId: string;
  subjectType: "work_order" | "agent_run" | "change";
  title: string;
  /** Full description of what will happen if approved */
  description: string;
  riskLevel: RiskLevel;
  /** Agent role or user that is requesting the action */
  requestedBy: string;
  status: ApprovalRequestStatus;
  /** Time after which the request auto-expires and must be resubmitted */
  expiresAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApprovalDecision {
  readonly id: string;
  readonly requestId: string;
  decision: "approved" | "rejected";
  /** The human or system that made the decision */
  decidedBy: string;
  /** Mandatory justification when rejecting */
  notes: string;
  /** Conditions attached to an approval, if any */
  conditions?: string[];
  decidedAt: string;
}

// ---------------------------------------------------------------------------
// Repository
// ---------------------------------------------------------------------------

export interface ApprovalRepository {
  createRequest(req: Omit<ApprovalRequest, "id" | "createdAt" | "updatedAt">): Promise<ApprovalRequest>;
  findRequest(id: string): Promise<ApprovalRequest | null>;
  pendingForProject(projectId: string): Promise<ApprovalRequest[]>;
  decide(requestId: string, decision: Omit<ApprovalDecision, "id" | "decidedAt">): Promise<ApprovalDecision>;
  findDecision(requestId: string): Promise<ApprovalDecision | null>;
}
