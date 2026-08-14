/**
 * Evidence — artifacts that demonstrate a requirement or test has been met.
 *
 * Evidence provides the audit trail that distinguishes verified shipping
 * quality from "I think it works."  Every piece of evidence is linked to
 * one or more tests, requirements, or features through the Project Graph.
 */

// ---------------------------------------------------------------------------
// Enumerations
// ---------------------------------------------------------------------------

export type EvidenceType =
  | "test_run"          // Automated test execution result
  | "screenshot"        // Visual screenshot
  | "recording"         // Video or GIF recording
  | "log"               // Runtime log excerpt
  | "benchmark"         // Performance benchmark result
  | "code_review"       // Code review approval record
  | "manual_qa"         // Manual QA sign-off
  | "build_artifact";   // Successful build output

export type EvidenceStatus = "pending" | "accepted" | "rejected" | "expired";

// ---------------------------------------------------------------------------
// Core domain model
// ---------------------------------------------------------------------------

export interface Evidence {
  readonly id: string;
  readonly projectId: string;
  type: EvidenceType;
  status: EvidenceStatus;
  title: string;
  description: string;
  /** Absolute or relative path to the artifact (file, URL, etc.) */
  artifactPath?: string;
  /** External URL if the evidence is hosted elsewhere */
  artifactUrl?: string;
  /** Agent run ID or user ID that produced this evidence */
  producedBy: string;
  /** ISO-8601 string of when the underlying activity occurred */
  capturedAt: string;
  /** Whether a human has reviewed and accepted this evidence */
  humanVerified: boolean;
  humanVerifiedBy?: string;
  humanVerifiedAt?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Test result (a specialised form of evidence)
// ---------------------------------------------------------------------------

export type TestResultOutcome = "pass" | "fail" | "skip" | "error";

export interface TestCaseResult {
  name: string;
  outcome: TestResultOutcome;
  durationMs?: number;
  message?: string;
}

export interface TestRunEvidence extends Evidence {
  type: "test_run";
  suiteName: string;
  totalTests: number;
  passed: number;
  failed: number;
  skipped: number;
  results: TestCaseResult[];
}

// ---------------------------------------------------------------------------
// Repository
// ---------------------------------------------------------------------------

export interface EvidenceRepository {
  create(evidence: Omit<Evidence, "id" | "createdAt" | "updatedAt">): Promise<Evidence>;
  findById(id: string): Promise<Evidence | null>;
  findByProject(projectId: string, filter?: { type?: EvidenceType; status?: EvidenceStatus }): Promise<Evidence[]>;
  update(id: string, patch: Partial<Omit<Evidence, "id" | "projectId" | "createdAt">>): Promise<Evidence>;
  humanVerify(id: string, verifiedBy: string, notes?: string): Promise<Evidence>;
}
