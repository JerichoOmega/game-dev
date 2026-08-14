# Agent System

## Design Philosophy

Agents in Game Dev are NOT independent chatbots. They are **specialized roles** that operate against shared Project Intelligence under the governance model.

The human remains the Creative Director. Agents are the development team.

---

## Agent Roles

| Role | Responsibility | Max Self-Authorized Risk |
|------|---------------|--------------------------|
| Director | Interprets human intent; coordinates other agents; creates work orders | YELLOW |
| Architect | Systems design; dependency analysis; records decisions | YELLOW |
| Developer | Code generation and modification | GREEN |
| QA Engineer | Test creation; evidence collection; quality reporting | GREEN |
| Documentation | Game Bible generation; document synchronisation | GREEN |

---

## The Human → Agent Workflow

```
Human intent (natural language)
  ↓
Director reads ProjectIntelligence
  ↓
Director creates WorkOrder(s)
  ↓
Director classifies risk level (GREEN / YELLOW / RED)
  ↓
GREEN: auto-dispatch to specialist
YELLOW: Director or human lead reviews before dispatch
RED: explicit human approval required
  ↓
Specialist agent receives WorkOrder with bounded scope
  ↓
Agent produces AgentOutput (structured)
  ↓
Review recorded
  ↓
Project Intelligence updated
  ↓
History records Change
  ↓
Game Bible marked stale
```

---

## Work Orders

A WorkOrder is the formal instruction set given to an agent. It contains:

- **Intent**: Human-readable description of what to achieve
- **Instructions**: Ordered, specific steps
- **readScope**: Entities the agent may read
- **writeScope**: Entities the agent may create or modify
- **riskLevel**: Governs whether human approval is required

An agent MUST NOT access entities outside its scope.

---

## Agent Output

Every agent run produces a structured `AgentOutput` containing:

- A list of `AgentOutputItem` objects (each with type, entity ID, summary, file path, content)
- An overall summary
- A flag indicating whether any items require approval

Raw AI model output (the LLM response) is never stored as the primary record. It is always parsed into structured `AgentOutputItem` objects.

---

## Review

After an agent run completes, a Review is recorded:

- **approved**: The output is accepted and Project Intelligence is updated
- **changes_requested**: The agent must revise its output
- **rejected**: The output is discarded

For GREEN-risk outputs with no anomalies, review may be automated. YELLOW and RED always require a human or a senior agent.

---

## Agent Capabilities

Each role has a defined set of `AgentCapability` values. An agent may only exercise capabilities listed for its role.

Example:
- Developer can `write_code` and `run_build`
- Developer CANNOT `write_decisions` or `write_requirements`
- Documentation agent can `write_documentation` but CANNOT `write_code`

---

## Extension Pattern

To add a new agent role:
1. Add the role to `AgentRole` in `lib/game-dev-core/src/core/agents/index.ts`
2. Add its `AgentDefinition` to `AGENT_DEFINITIONS`
3. Create a concrete implementation in `artifacts/api-server/src/agents/<role>/`
4. The implementation receives a `WorkOrder` and must only touch entities in `readScope` / `writeScope`
5. Every action must be classified with a `RiskLevel`
6. RED-level actions MUST call `ApprovalRepository.createRequest()` before executing

---

## Prohibited Behaviours

- An agent MUST NOT call another agent directly
- An agent MUST NOT access the database outside its `writeScope`
- An agent MUST NOT hard-code a specific AI provider
- An agent MUST NOT bypass the governance risk model
- An agent MUST NOT produce free-form text as its primary output — output must be structured `AgentOutputItem` objects

---

## AI Provider Abstraction

Agents are defined by their role, capabilities, and output contract — NOT by the AI model they use.

The model provider and model ID are configuration at the `Agent` entity level. The domain logic never imports `openai`, `anthropic`, or any specific SDK.

This allows:
- Switching models without changing domain logic
- Running different agents on different providers
- Local/offline models in future
