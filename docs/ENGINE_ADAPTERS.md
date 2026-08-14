# Engine Adapters

## Purpose

Game Dev is designed to work with multiple game engines. The **engine adapter** is the boundary between the engine-agnostic Project Intelligence core and the specifics of a particular engine (Godot, Unity, Unreal, etc.).

The core domain must never know which engine is being used. Engine-specific types, file formats, and tools are confined to adapter packages.

---

## Architecture

```
Project Intelligence Core (engine-agnostic)
  ↓
Engine Adapter Interface (lib/game-dev-core/src/engines/)
  ↓
Concrete Adapter Implementation (Phase 5+)
  ↓
Engine Files (scenes, scripts, resources, project settings)
```

---

## Godot Adapter (First Adapter — Phase 5)

Godot 4 is the first supported engine.

**Interface location:** `lib/game-dev-core/src/engines/godot/index.ts`

**What the Godot adapter will eventually understand:**

| Godot Concept | Description |
|--------------|-------------|
| `GodotScene` | A `.tscn` file — the primary composition unit |
| `GodotNode` | A node within a scene, with type and script |
| `GodotScript` | A GDScript or C# script — signals, exports, functions |
| `GodotResource` | A `.tres` or `.res` resource — textures, audio, tilesets |
| `GodotAutoload` | A singleton registered in project settings |
| `GodotInputAction` | An input binding from the Input Map |
| `GodotProjectSettings` | The parsed `project.godot` file |
| `GodotBuildResult` | Output of a headless Godot build |
| `GodotRuntimeError` | A parsed error from Godot's output stream |

**Adapter interface** (`GodotAdapter`):

- `readProjectSettings(projectRootPath)` → GodotProjectSettings
- `listScenes(projectRootPath)` → GodotScene[]
- `readScene(scenePath)` → GodotScene
- `readScript(scriptPath)` → GodotScript
- `listResources(projectRootPath)` → GodotResource[]
- `build(projectRootPath, platform)` → GodotBuildResult
- `parseRuntimeErrors(logContent)` → GodotRuntimeError[]

**Phase 5 core loop:**

```
Change → Run → Observe → Diagnose → Change → Verify
```

**Phase 0 status:** Interface defined. Implementation is a stub. `GODOT_ENGINE_ADAPTER.implemented === false`.

---

## Adding a New Engine Adapter

1. Create `lib/game-dev-core/src/engines/<engine>/index.ts`
2. Define the engine-specific data types (scenes, scripts, nodes, etc.)
3. Define the adapter interface extending or paralleling `GodotAdapter`
4. Add an `EngineAdapter` registration object
5. Set `implemented: false` until the implementation phase
6. Create the concrete implementation in `artifacts/api-server/src/engines/<engine>/`
7. Register the adapter in the `EngineAdapter` registry

**DO NOT:**
- Import engine-specific types into `src/core/`
- Store Godot scene paths or GDScript in the core domain entities
- Hard-code engine-specific logic into agent implementations

---

## Engine-Agnostic Mapping

Engine concepts map to Project Intelligence entities as follows:

| Engine Concept | Project Intelligence Entity |
|---------------|-----------------------------|
| Scene | Scene entity + EntityRef in graph |
| Script / component | Code reference in Feature / System |
| Resource | Asset entity |
| Build output | Evidence (type: `build_artifact`) |
| Runtime error | Evidence (type: `log`) + Change record |

The adapter is responsible for this translation. The core domain only knows about its own typed entities.

---

## Engine Registry

The `GODOT_ENGINE_ADAPTER` constant is a simple descriptor:

```typescript
const GODOT_ENGINE_ADAPTER: EngineAdapter = {
  id: "godot",
  displayName: "Godot Engine",
  supportedVersions: ["4.x"],
  implemented: false, // Phase 5 will flip this
};
```

Future phases will provide a runtime registry that allows the API server to look up and instantiate the correct adapter based on a project's `engine` field.

---

## Roadmap

| Phase | Engine | Status |
|-------|--------|--------|
| Phase 5 | Godot 4 | Interface defined; implementation planned |
| Phase 13 | Unity | Planned after Godot is mature |
| Phase 13 | Unreal | Planned after Godot is mature |
| Phase 13+ | Additional engines | As justified by user demand |
