---
name: OpenAPI/Zod compatibility
description: Compatibility constraint for OpenAPI schemas generated into the workspace Zod client
---

When adding count-like fields to the shared OpenAPI contract, use `type: number` unless the generated Zod output is verified against the installed Zod API. The current generator emitted `zod.int()` for OpenAPI `integer`, but the installed Zod version does not expose that helper.

**Why:** A valid OpenAPI schema can still fail the workspace library typecheck after code generation when the generator’s Zod output is newer than the installed runtime typings.

**How to apply:** Re-run the API codegen and library typecheck after every OpenAPI change; if generated output uses unsupported Zod helpers, prefer the compatible schema representation rather than hand-editing generated files.