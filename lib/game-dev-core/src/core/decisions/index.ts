/**
 * Decisions — documented design and architecture choices with stable IDs.
 *
 * The purpose is to prevent AI (and humans) from repeatedly re-litigating why
 * something was designed a certain way.  Every significant choice gets a
 * permanent record.
 *
 * Identifier format: DEC-<NNNN>, e.g. DEC-0042
 */

// ---------------------------------------------------------------------------
// Enumerations
// ---------------------------------------------------------------------------

export type DecisionStatus =
  | "proposed"
  | "accepted"
  | "rejected"
  | "deprecated"
  | "superseded";

export type DecisionCategory =
  | "architecture"
  | "design"
  | "technology"
  | "gameplay"
  | "narrative"
  | "art"
  | "audio"
  | "process";

export type DecisionRiskLevel = "low" | "medium" | "high" | "critical";

// ---------------------------------------------------------------------------
// Stable identifier helpers
// ---------------------------------------------------------------------------

export type DecisionId = string;

export function formatDecisionId(sequence: number): DecisionId {
  return `DEC-${String(sequence).padStart(4, "0")}`;
}

// ---------------------------------------------------------------------------
// Approval record (embedded, not a separate governance approval)
// ---------------------------------------------------------------------------

export interface DecisionApproval {
  approvedBy: string;
  approvedAt: string;
  notes?: string;
}

// ---------------------------------------------------------------------------
// Core domain model
// ---------------------------------------------------------------------------

export interface Decision {
  readonly id: DecisionId;
  readonly projectId: string;
  title: string;
  /** The problem or question this decision addresses */
  context: string;
  /** The chosen option and its justification */
  rationale: string;
  /** Options that were considered and rejected */
  alternatives?: string[];
  /** Known drawbacks or trade-offs */
  consequences?: string;
  category: DecisionCategory;
  status: DecisionStatus;
  riskLevel: DecisionRiskLevel;
  /** Who or what drove this decision — AI suggestion, team vote, stakeholder, etc. */
  source: string;
  approval?: DecisionApproval;
  /** System slugs directly affected */
  affectedSystems: string[];
  /** Requirement IDs this decision addresses */
  relatedRequirements: string[];
  /** Decision IDs that this one supersedes */
  supersedes: DecisionId[];
  /** If status is "superseded", the newer decision that replaced it */
  supersededBy?: DecisionId;
  /** ISO-8601 strings */
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Decision revision record
// ---------------------------------------------------------------------------

export interface DecisionRevision {
  readonly id: string;
  readonly decisionId: DecisionId;
  snapshot: Readonly<Decision>;
  changedBy: string;
  changeReason: string;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Repository
// ---------------------------------------------------------------------------

export interface DecisionRepository {
  create(decision: Omit<Decision, "id" | "createdAt" | "updatedAt">): Promise<Decision>;
  findById(id: DecisionId): Promise<Decision | null>;
  findByProject(projectId: string): Promise<Decision[]>;
  findBySystem(systemSlug: string): Promise<Decision[]>;
  findByRequirement(requirementId: string): Promise<Decision[]>;
  update(id: DecisionId, patch: Partial<Omit<Decision, "id" | "projectId" | "createdAt">>): Promise<Decision>;
  supersede(id: DecisionId, newDecisionId: DecisionId, reason: string): Promise<Decision>;
  revisions(id: DecisionId): Promise<DecisionRevision[]>;
}
