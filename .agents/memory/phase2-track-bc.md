---
name: Phase 2 Track B+C implementation
description: Key facts and constraints from implementing Genesis (Track B) and Context Continuity (Track C)
---

## Question Bank IDs (Track B)
Real question IDs use `q_` prefix — NOT friendly names like `genre_primary`.
Required IDs: `q_concept`, `q_player_promise`, `q_core_loop`, `q_engine`, `q_platform`.
All non-required questions have `requiresClassification: true` or `appliesToGenres` — they only surface after classify() is called.

**Why:** Tests that hardcoded `genre_primary` failed at runtime. Always grep `questions.ts` for actual IDs.

## Correct Domain Type Field Names (critical, avoid re-learning)
- `Project.create` takes ONLY: `name, description, status, engine, visibility, repositoryPath?, repositoryUrl?, defaultBranch?`. No `genre`, `platform`, `teamSize`, `settings`.
- `Change.recordChange` takes: `projectId, category, subject: EntityRef, before?, after?, summary, initiatedBy, workOrderId?, commitId?`. NOT `entityId/entityType/description/changedBy/metadata`.
- `TimelineEntry` has: `type, id, summary, actor, occurredAt, entityKind?, entityId?`. No `.change` property.
- `GameBibleRepository` method is `upsertSection()` not `upsert()`.
- `TaskStatus` valid values: `"backlog" | "ready" | "in_progress" | "review" | "done" | "blocked" | "cancelled"`. NOT `"open"`.
- `RelationshipType`: `"implements" | "depends_on" | "affects" | "contradicts" | "references" | "tested_by" | "documented_by" | "generated_by" | "approved_by" | "changed_by" | "supersedes" | "validates" | "blocked_by" | "part_of"`. NOT `"governed_by"`.
- `ApprovalRequest.subjectType`: `"work_order" | "agent_run" | "change"`. NOT `"decision"`.
- `CompactionInput.recentChanges: Change[]` — NOT `string[]`. Use `[]` for Phase 2 (no AI yet).

## ReplitConnectors SDK Usage
```js
import pkg from "@replit/connectors-sdk";
const { ReplitConnectors } = pkg;
const rc = new ReplitConnectors();
const proxyFetch = await rc.createProxyFetch("github");
```
`createProxyFetch` is an instance method on `ReplitConnectors`, NOT a named export.

## Route Handler Return Patterns (Express + TypeScript)
Express route handlers typed as `(req: Request, res: Response, next: NextFunction)` require all code paths to return. Use `return res.json(...)` pattern (not bare `res.json(...)`). Use helper functions like `pid(req)` and `cid(req)` that call `String(req.params["key"])` to resolve `string | string[]` type.

## Track B+C Architecture
- `NullCompactor.compact()` always throws → service catches → status = `handoff_pending` → `UsageResult.compactionError` populated
- `preservedEntityIds` = confirmed PI entities ONLY (green promotions that already went through)
- `pendingPromotions` = pending governance items (yellow/red waiting for approval)
- `buildRestorationContext()` fetches LIVE PI state from store, never from handoff copies

## Files Added (Track B+C)
- `src/infrastructure/genesis/{questions,classifier,service,writer}.ts`
- `src/infrastructure/conversations/{compactor,service}.ts`
- `src/infrastructure/db/repositories/{genesis,conversations,handoffs}.ts` (full Drizzle)
- `src/routes/{genesis,conversations}.ts`
- `tests/{genesis,genesis.pg,context-continuity,context-continuity.pg}.test.ts`
