/**
 * Test helpers — shared setup for all Phase 1 tests.
 *
 * All tests use the in-memory store; no database or network is required.
 */

import type { ProjectIntelligenceStore } from "@workspace/game-dev-core";
import { createInMemoryStore } from "../src/infrastructure/db/in-memory/index.js";

/**
 * Create a fresh in-memory store for a test suite.
 * Call this inside beforeEach to get complete isolation between tests.
 */
export function makeStore(): ProjectIntelligenceStore {
  return createInMemoryStore();
}

/** Minimal valid Project payload */
export const PROJECT_FIXTURE = {
  name: "Hollow Depths",
  description: "A procedurally generated underwater horror roguelite.",
  status: "active" as const,
  engine: "godot" as const,
  visibility: "private" as const,
};

/** Minimal valid Requirement payload (missing projectId — caller adds it) */
export const REQUIREMENT_FIXTURE = {
  title: "The player can swim",
  description: "The player character must be able to move through water in all directions.",
  type: "functional" as const,
  status: "active" as const,
  priority: "high" as const,
  source: "design-doc-v1",
  affectedSystems: ["movement", "physics"],
  relatedDecisions: [],
  implementationRefs: [],
  tests: [],
  evidence: [],
};

/** Minimal valid Decision payload (missing projectId — caller adds it) */
export const DECISION_FIXTURE = {
  title: "Use Godot for physics simulation",
  context: "We need a physics engine that supports fluid dynamics.",
  rationale: "Godot's built-in physics is sufficient for Phase 1 requirements.",
  category: "technology" as const,
  status: "accepted" as const,
  riskLevel: "low" as const,
  source: "tech-lead",
  affectedSystems: ["physics"],
  relatedRequirements: [],
  supersedes: [],
};
