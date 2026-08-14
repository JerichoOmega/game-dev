/**
 * Agents — re-exports the agent contracts with a note on the intended
 * extension pattern.
 *
 * Each agent role lives in src/core/agents/.  This module provides the
 * top-level entry point for agent-related imports and documents the
 * lifecycle that concrete implementations must follow.
 *
 * EXTENSION PATTERN
 * =================
 * To add a new agent role:
 * 1. Add the role to AgentRole in src/core/agents/index.ts
 * 2. Add its AgentDefinition to AGENT_DEFINITIONS
 * 3. Create a concrete implementation in src/agents/<role>/
 * 4. The implementation receives a WorkOrder and must only access
 *    entities listed in its readScope / writeScope
 * 5. It must classify every action it takes with a RiskLevel and
 *    request approval via ApprovalRepository for any RED-level action
 *
 * PROHIBITED
 * ==========
 * - An agent implementation must NOT call another agent directly
 * - An agent implementation must NOT access the database outside its scope
 * - An agent implementation must NOT hard-code a specific AI provider
 * - An agent implementation must NOT bypass the governance layer
 */

export * from "../core/agents/index.js";
