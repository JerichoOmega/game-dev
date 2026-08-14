---
name: Phase 1 infrastructure decisions
description: Store factory pattern, Drizzle repos, in-memory repos, ID generation, typecheck gotchas
---

# Phase 1 Infrastructure Decisions

## Store factory pattern
- `artifacts/api-server/src/infrastructure/store.ts` exports `initStore()` + `getStore()`
- `initStore()` must be called on server startup BEFORE requests are served
- If `DATABASE_URL` is set → DrizzleStore; otherwise → InMemoryStore (dynamic import prevents db errors)
- Module singleton: `_store` is set once and reused

**Why:** db package (`@workspace/db`) throws at module load if DATABASE_URL is absent, so Drizzle store must be dynamically imported.

## ID generation rules for in-memory repos
- Requirements: use `formatRequirementId(category, seq)` → `REQ-FUNC-001` etc.
  - Category derived from `type`: functional→FUNC, non_functional→NONFUNC, design→DESIGN, technical→TECH, narrative→NARR, accessibility→ACCESS
  - Per `(projectId, category)` sequence counter
- Decisions: use `formatDecisionId(seq)` → `DEC-0001` etc.
  - Global sequence counter within repo instance

**Why:** Domain types require stable REQ-* / DEC-* identifiers; generic `generateId("req")` produces wrong format.

## Revision recording
- `InMemoryRequirementRepository.update()` and `InMemoryDecisionRepository.update()` MUST snapshot to `_revisions` before applying the patch
- `private revisions` property name conflicts with the `revisions()` method — must use `private _revisions`

## Drizzle repo gotchas
- `tasksTable.estimatedHours` / `actualHours` are `numeric` columns → drizzle expects `string | null`, not `number | null`
  - In `update()`, destructure and convert: `estimatedHours.toString()`
- `agentsTable.grantedScopes` is `jsonb` → cast to `PermissionScope[]` explicitly (not `string[]`)
- `decisionsTable.approval` is `jsonb` → cast to `DecisionApproval | undefined`
- `gameBibleSectionsTable` uses composite PK `(projectId, type)` → upsert uses `onConflictDoUpdate` with both columns as target

## db package declarations
- `lib/db` needs `tsc -p tsconfig.json` run to generate `dist/schema/*.d.ts` before api-server typecheck works
- The `composite: true` tsconfig makes it a project reference; api-server references it via `tsconfig.json references`
