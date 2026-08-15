/**
 * DrizzleProjectIntelligenceStore
 *
 * The production concrete implementation of ProjectIntelligenceStore,
 * wired to PostgreSQL via Drizzle.
 *
 * ARCHITECTURAL CONSTRAINT: Drizzle types must NOT leak into game-dev-core.
 * All repository implementations map between Drizzle rows and domain types.
 */

import type { ProjectIntelligenceStore } from "@workspace/game-dev-core";
import { db } from "@workspace/db";
import { DrizzleProjectRepository } from "./repositories/projects.js";
import { DrizzleRequirementRepository } from "./repositories/requirements.js";
import { DrizzleDecisionRepository } from "./repositories/decisions.js";
import { DrizzleProjectGraphRepository } from "./repositories/graph.js";
import { DrizzleTaskRepository, DrizzleWorkOrderRepository } from "./repositories/tasks.js";
import { DrizzleAgentRepository } from "./repositories/agents.js";
import { DrizzleApprovalRepository } from "./repositories/approvals.js";
import { DrizzleEvidenceRepository } from "./repositories/evidence.js";
import { DrizzleHistoryRepository } from "./repositories/history.js";
import { DrizzleGameBibleRepository } from "./repositories/game-bible.js";
// Phase 2 stubs — full implementations in Track B/C
import { DrizzleGenesisSessionRepository } from "./repositories/genesis.js";
import { DrizzleConversationRepository } from "./repositories/conversations.js";
import { DrizzleWorkHandoffRepository } from "./repositories/handoffs.js";

export function createDrizzleStore(): ProjectIntelligenceStore {
  return {
    // Phase 1
    projects:      new DrizzleProjectRepository(db),
    requirements:  new DrizzleRequirementRepository(db),
    decisions:     new DrizzleDecisionRepository(db),
    graph:         new DrizzleProjectGraphRepository(db),
    tasks:         new DrizzleTaskRepository(db),
    workOrders:    new DrizzleWorkOrderRepository(db),
    agents:        new DrizzleAgentRepository(db),
    approvals:     new DrizzleApprovalRepository(db),
    evidence:      new DrizzleEvidenceRepository(db),
    history:       new DrizzleHistoryRepository(db),
    gameBible:     new DrizzleGameBibleRepository(db),
    // Phase 2 stubs
    genesis:       new DrizzleGenesisSessionRepository(db),
    conversations: new DrizzleConversationRepository(db),
    handoffs:      new DrizzleWorkHandoffRepository(db),
  };
}
