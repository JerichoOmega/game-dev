/**
 * Requirements — stable, traceable statements of what the game must do or be.
 *
 * Each requirement has a stable identifier in the form REQ-<CATEGORY>-<NNN>,
 * e.g. REQ-COMB-017.  That identifier never changes even if the text is
 * revised; superseded requirements are marked "deprecated" and a successor
 * is linked.
 */

// ---------------------------------------------------------------------------
// Enumerations
// ---------------------------------------------------------------------------

export type RequirementStatus =
  | "draft"
  | "active"
  | "implemented"
  | "verified"
  | "deprecated"
  | "rejected";

export type RequirementPriority = "critical" | "high" | "medium" | "low";

export type RequirementType =
  | "functional"
  | "non_functional"
  | "design"
  | "technical"
  | "narrative"
  | "accessibility";

// ---------------------------------------------------------------------------
// Stable identifier helpers
// ---------------------------------------------------------------------------

/**
 * REQ-<CATEGORY>-<NNN> — all uppercase.
 * Examples: REQ-COMB-017, REQ-UI-003, REQ-PERF-001
 */
export type RequirementId = string;

export function formatRequirementId(category: string, sequence: number): RequirementId {
  return `REQ-${category.toUpperCase()}-${String(sequence).padStart(3, "0")}`;
}

// ---------------------------------------------------------------------------
// Core domain model
// ---------------------------------------------------------------------------

export interface Requirement {
  readonly id: RequirementId;
  readonly projectId: string;
  title: string;
  description: string;
  type: RequirementType;
  status: RequirementStatus;
  priority: RequirementPriority;
  /** Where this requirement originated — player feedback, design doc, etc. */
  source: string;
  /** System slugs affected by this requirement */
  affectedSystems: string[];
  /** Decision IDs that relate to this requirement */
  relatedDecisions: string[];
  /** File paths, PR links, or other implementation references */
  implementationRefs: string[];
  /** Test IDs that verify this requirement */
  tests: string[];
  /** Evidence IDs that demonstrate compliance */
  evidence: string[];
  /** When status changed to "deprecated", which requirement supersedes this */
  supersededBy?: RequirementId;
  /** ISO-8601 strings */
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Requirement change record
// ---------------------------------------------------------------------------

export interface RequirementRevision {
  readonly id: string;
  readonly requirementId: RequirementId;
  /** Snapshot of the Requirement fields at this revision */
  snapshot: Readonly<Requirement>;
  changedBy: string;
  changeReason: string;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Repository
// ---------------------------------------------------------------------------

export interface RequirementRepository {
  create(req: Omit<Requirement, "id" | "createdAt" | "updatedAt">): Promise<Requirement>;
  findById(id: RequirementId): Promise<Requirement | null>;
  findByProject(projectId: string): Promise<Requirement[]>;
  findBySystem(systemSlug: string): Promise<Requirement[]>;
  update(id: RequirementId, patch: Partial<Omit<Requirement, "id" | "projectId" | "createdAt">>): Promise<Requirement>;
  deprecate(id: RequirementId, supersededBy: RequirementId, reason: string): Promise<Requirement>;
  revisions(id: RequirementId): Promise<RequirementRevision[]>;
}
