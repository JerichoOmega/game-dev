/**
 * InMemoryProjectIntelligenceStore
 *
 * A complete in-memory implementation of ProjectIntelligenceStore.
 * Used in tests; no database required.
 *
 * ARCHITECTURAL NOTE: This lives in the API server infrastructure layer,
 * NOT in game-dev-core. The core package defines interfaces only.
 */
import type { ProjectIntelligenceStore } from "@workspace/game-dev-core";
import { InMemoryProjectRepository } from "./projects.js";
import { InMemoryRequirementRepository } from "./requirements.js";
import { InMemoryDecisionRepository } from "./decisions.js";
import { InMemoryProjectGraphRepository } from "./graph.js";
import { InMemoryTaskRepository, InMemoryWorkOrderRepository } from "./tasks.js";
import { InMemoryAgentRepository } from "./agents.js";
import { InMemoryApprovalRepository } from "./approvals.js";
import { InMemoryEvidenceRepository } from "./evidence.js";
import { InMemoryHistoryRepository } from "./history.js";
import { InMemoryGameBibleRepository } from "./game-bible.js";
// Phase 2 repositories
import { InMemoryGenesisSessionRepository } from "./genesis.js";
import { InMemoryConversationRepository } from "./conversations.js";
import { InMemoryWorkHandoffRepository } from "./handoffs.js";

export function createInMemoryStore(): ProjectIntelligenceStore {
  return {
    // Phase 1
    projects:      new InMemoryProjectRepository(),
    requirements:  new InMemoryRequirementRepository(),
    decisions:     new InMemoryDecisionRepository(),
    graph:         new InMemoryProjectGraphRepository(),
    tasks:         new InMemoryTaskRepository(),
    workOrders:    new InMemoryWorkOrderRepository(),
    agents:        new InMemoryAgentRepository(),
    approvals:     new InMemoryApprovalRepository(),
    evidence:      new InMemoryEvidenceRepository(),
    history:       new InMemoryHistoryRepository(),
    gameBible:     new InMemoryGameBibleRepository(),
    // Phase 2
    genesis:       new InMemoryGenesisSessionRepository(),
    conversations: new InMemoryConversationRepository(),
    handoffs:      new InMemoryWorkHandoffRepository(),
  };
}

export * from "./projects.js";
export * from "./requirements.js";
export * from "./decisions.js";
export * from "./graph.js";
export * from "./tasks.js";
export * from "./agents.js";
export * from "./approvals.js";
export * from "./evidence.js";
export * from "./history.js";
export * from "./game-bible.js";
// Phase 2
export * from "./genesis.js";
export * from "./conversations.js";
export * from "./handoffs.js";
