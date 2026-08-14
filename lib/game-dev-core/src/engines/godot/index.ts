/**
 * Godot Engine Adapter — the boundary between Project Intelligence and Godot.
 *
 * ARCHITECTURAL RULE: The core Project Intelligence layer must remain
 * engine-agnostic.  This module defines the adapter contract only.
 * Concrete Godot integration (file parsing, GDScript analysis, build
 * invocation) belongs in a future implementation class that satisfies
 * these interfaces.  No Godot-specific code should leak into src/core/.
 *
 * Phase 5 will implement the full adapter.
 * This file defines the interface boundary only.
 */

// ---------------------------------------------------------------------------
// Godot project structure types (read-only at Phase 0)
// ---------------------------------------------------------------------------

export type GodotNodeType = string; // e.g. "Node2D", "CharacterBody2D", "Control"

export interface GodotNode {
  name: string;
  type: GodotNodeType;
  path: string;
  /** Script attached to this node, if any */
  scriptPath?: string;
  children: GodotNode[];
}

export interface GodotScene {
  /** Path relative to the Godot project root, e.g. "scenes/player/player.tscn" */
  path: string;
  name: string;
  rootNode: GodotNode;
  /** Other scene paths this scene depends on */
  dependencies: string[];
}

export interface GodotScript {
  path: string;
  /** GDScript or C# */
  language: "gdscript" | "csharp";
  /** Exported properties defined in this script */
  exportedProperties: Array<{ name: string; type: string }>;
  /** Signal definitions */
  signals: Array<{ name: string; parameters: string[] }>;
  /** Functions declared */
  functions: string[];
}

export interface GodotResource {
  path: string;
  type: string; // e.g. "Texture2D", "AudioStreamOGGVorbis", "TileSet"
  properties: Record<string, unknown>;
}

export interface GodotAutoload {
  name: string;
  path: string;
  enabled: boolean;
}

export interface GodotInputAction {
  name: string;
  events: Array<{ type: string; key?: string; button?: number }>;
  deadzone?: number;
}

export interface GodotProjectSettings {
  applicationName: string;
  applicationVersion: string;
  godotVersion: string;
  mainScene?: string;
  autoloads: GodotAutoload[];
  inputActions: GodotInputAction[];
  /** Raw settings grouped by category */
  raw: Record<string, Record<string, unknown>>;
}

// ---------------------------------------------------------------------------
// Build result
// ---------------------------------------------------------------------------

export type GodotBuildPlatform =
  | "windows"
  | "linux"
  | "macos"
  | "web"
  | "android"
  | "ios";

export interface GodotBuildResult {
  success: boolean;
  platform: GodotBuildPlatform;
  outputPath?: string;
  errors: string[];
  warnings: string[];
  durationMs: number;
  builtAt: string;
}

// ---------------------------------------------------------------------------
// Runtime error (from Godot output)
// ---------------------------------------------------------------------------

export interface GodotRuntimeError {
  message: string;
  scriptPath?: string;
  line?: number;
  stackTrace?: string[];
  occurredAt: string;
}

// ---------------------------------------------------------------------------
// Adapter interface — the contract all concrete Godot adapters must satisfy
// ---------------------------------------------------------------------------

export interface GodotAdapter {
  /**
   * Parse and return the Godot project settings from project.godot.
   */
  readProjectSettings(projectRootPath: string): Promise<GodotProjectSettings>;

  /**
   * List all .tscn files in the project and return their parsed structure.
   */
  listScenes(projectRootPath: string): Promise<GodotScene[]>;

  /**
   * Parse a specific scene file.
   */
  readScene(scenePath: string): Promise<GodotScene>;

  /**
   * Parse a specific GDScript or C# script.
   */
  readScript(scriptPath: string): Promise<GodotScript>;

  /**
   * List all resource files (.tres, .res) and their types.
   */
  listResources(projectRootPath: string): Promise<GodotResource[]>;

  /**
   * Invoke a Godot headless build for the given platform.
   * Requires the Godot binary to be available on $PATH or configured path.
   */
  build(projectRootPath: string, platform: GodotBuildPlatform): Promise<GodotBuildResult>;

  /**
   * Parse runtime error output from a Godot log file or stream.
   */
  parseRuntimeErrors(logContent: string): GodotRuntimeError[];
}

// ---------------------------------------------------------------------------
// Engine adapter registry (engine-agnostic)
// ---------------------------------------------------------------------------

export type EngineAdapterId = "godot" | "unity" | "unreal" | "custom";

export interface EngineAdapter {
  readonly id: EngineAdapterId;
  readonly displayName: string;
  readonly supportedVersions?: string[];
  /** Whether this adapter is fully implemented (vs. interface-only stub) */
  readonly implemented: boolean;
}

export const GODOT_ENGINE_ADAPTER: EngineAdapter = {
  id: "godot",
  displayName: "Godot Engine",
  supportedVersions: ["4.x"],
  implemented: false, // Phase 5 will flip this to true
};
