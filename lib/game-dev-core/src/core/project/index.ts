/**
 * Project — the top-level container for a game development effort.
 *
 * Every other entity in the system belongs to a Project. A Project does NOT
 * contain game content directly; it holds the *intelligence* about that
 * content through the linked entities below.
 */

// ---------------------------------------------------------------------------
// Enumerations
// ---------------------------------------------------------------------------

export type ProjectStatus =
  | "active"
  | "on_hold"
  | "completed"
  | "archived"
  | "cancelled";

export type EngineType = "godot" | "unity" | "unreal" | "custom" | "unknown";

export type ProjectVisibility = "private" | "team" | "public";

// ---------------------------------------------------------------------------
// Core domain model
// ---------------------------------------------------------------------------

export interface Project {
  readonly id: string;
  /** Human-readable project name, e.g. "Hollow Depths" */
  name: string;
  /** Short pitch or elevator description */
  description: string;
  status: ProjectStatus;
  /** Primary game engine used by this project */
  engine: EngineType;
  visibility: ProjectVisibility;
  /** Absolute or relative path to the game's repository root */
  repositoryPath?: string;
  /** Remote repository URL, e.g. https://github.com/org/repo */
  repositoryUrl?: string;
  /** Branch that is considered the source of truth */
  defaultBranch?: string;
  /** ISO-8601 strings */
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Project metadata (engine-agnostic properties from the project manifest)
// ---------------------------------------------------------------------------

export interface ProjectSettings {
  readonly projectId: string;
  /** Semver of the project itself (distinct from engine version) */
  version: string;
  /** Minimum engine version required */
  engineVersion?: string;
  /** Target platforms, e.g. ["windows", "linux", "web"] */
  targetPlatforms: string[];
  /** Development language(s) */
  languages: string[];
  /** Arbitrary key→value metadata */
  metadata: Record<string, string>;
}

// ---------------------------------------------------------------------------
// Repository for Projects
// ---------------------------------------------------------------------------

export interface ProjectRepository {
  create(project: Omit<Project, "id" | "createdAt" | "updatedAt">): Promise<Project>;
  findById(id: string): Promise<Project | null>;
  findAll(filter?: Partial<Pick<Project, "status" | "engine">>): Promise<Project[]>;
  update(id: string, patch: Partial<Omit<Project, "id" | "createdAt">>): Promise<Project>;
  delete(id: string): Promise<void>;
}
