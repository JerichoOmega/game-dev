/**
 * @workspace/game-dev-core
 *
 * Core domain library for the Game Dev AI-native studio platform.
 *
 * This package contains ONLY:
 *   - Domain model types and interfaces
 *   - Repository contracts (no concrete implementations)
 *   - Governance and agent contracts
 *   - Engine adapter interfaces
 *   - Infrastructure utilities (ID generation, pagination)
 *
 * It has ZERO runtime dependencies on AI providers, databases, or frameworks.
 * Concrete implementations live in the API server or future adapter packages.
 */

// Core domain models
export * from "./core/project/index.js";
export * from "./core/requirements/index.js";
export * from "./core/decisions/index.js";
export * from "./core/graph/index.js";
export * from "./core/tasks/index.js";
export * from "./core/agents/index.js";
export * from "./core/approvals/index.js";
export * from "./core/evidence/index.js";
export * from "./core/history/index.js";
export * from "./core/intelligence/index.js";
export * from "./core/game-bible/index.js";
// Phase 2 domain models
export * from "./core/genesis/index.js";
export * from "./core/conversations/index.js";
export * from "./core/director/index.js";

// Infrastructure utilities
export * from "./infrastructure/persistence/index.js";

// Engine adapter interfaces
export * from "./engines/godot/index.js";
