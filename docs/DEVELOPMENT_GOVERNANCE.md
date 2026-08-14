# Development Governance

## Purpose

The governance layer ensures that the human Creative Director retains control over the development process even as AI agents become increasingly capable.

Governance is not an afterthought. It is a core architectural constraint baked into every agent interaction.

---

## Risk Tiers

Every action in Game Dev is classified into one of three risk tiers:

### 🟢 GREEN — Low Risk

**Policy:** Automatic execution allowed. Action is low-risk and reversible.

Examples:
- Generating a documentation section
- Creating a test file
- Reading and summarising project data
- Adding a new requirement draft
- Proposing (not accepting) a decision

### 🟡 YELLOW — Medium Risk

**Policy:** Review required. A senior agent or human lead must confirm before execution.

Examples:
- Accepting a decision
- Deprecating a requirement
- Modifying an existing system definition
- Dispatching a code-writing agent
- Merging a work order output into Project Intelligence

### 🔴 RED — Human Approval Required

**Policy:** Creative Director or designated approver must explicitly authorize before execution.

Examples:
- Deleting or archiving a project
- Superseding a major architectural decision
- Committing code to the main branch
- Changing governance configuration
- Running a multi-agent autonomous development session

---

## Approval Flow

```
Agent determines action risk level
  ↓
GREEN: Execute immediately, record in History
YELLOW: Create ReviewRequest → wait for review → proceed or abort
RED: Create ApprovalRequest → human approves or rejects → proceed or abort
  ↓
All actions (regardless of tier) are recorded in History with:
  - initiatedBy (agent or user)
  - workOrderId (if applicable)
  - before/after snapshots
```

---

## Permissions

Permissions are scoped to specific operations (e.g. `requirement:write`, `code:write`) and granted to specific agents.

An agent CANNOT grant itself permissions. Permissions are configured by the system or a human administrator.

Permission scopes available:
- `project:read` / `project:write`
- `requirement:read` / `requirement:write`
- `decision:read` / `decision:write`
- `task:read` / `task:write`
- `work_order:read` / `work_order:write`
- `code:read` / `code:write`
- `asset:read` / `asset:write`
- `test:read` / `test:write`
- `evidence:write`
- `history:read`
- `governance:approve` / `governance:reject`

---

## Approval Request Lifecycle

```
PENDING → APPROVED → (action executes)
PENDING → REJECTED → (action aborted, reason recorded)
PENDING → EXPIRED → (action aborted, must be resubmitted)
PENDING → WITHDRAWN → (agent withdrew the request)
```

All decisions (approved, rejected, expired) are recorded in History with the full `ApprovalDecision` including notes and conditions.

---

## What Agents Cannot Do

No agent may:
1. Execute a RED-risk action without a recorded `ApprovalDecision`
2. Grant itself or other agents additional permissions
3. Delete history records
4. Modify an `ApprovalRequest` after it has been decided
5. Impersonate a human approver
6. Circumvent scope restrictions in a WorkOrder

---

## Audit Trail

Every approval request and decision is immutably recorded in the History layer. The audit trail provides:

- When was the request made?
- Who requested it?
- What action was proposed?
- Who approved or rejected it?
- What conditions were attached?
- Did the action actually execute?

This enables post-hoc review of any AI action in the project.
