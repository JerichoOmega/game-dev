/**
 * Game Bible — the human-readable projection of Project Intelligence.
 *
 * ARCHITECTURAL RULE: The Game Bible is generated FROM Project Intelligence.
 * It is NOT a second source of truth.  Agents and humans must not edit Game
 * Bible documents directly and expect those edits to be reflected in the
 * underlying data model.  The correct flow is:
 *
 *   Edit requirement / decision / system → regenerate Game Bible section
 *
 * The Game Bible interface defines the structure of the generated document.
 * The actual generation is performed by the Documentation Agent.
 */

// ---------------------------------------------------------------------------
// Game Bible sections
// ---------------------------------------------------------------------------

export type GameBibleSectionType =
  | "vision"
  | "game_design"
  | "systems"
  | "architecture"
  | "narrative"
  | "characters"
  | "art_direction"
  | "audio_direction"
  | "technical_constraints"
  | "development_status"
  | "requirements"
  | "decisions"
  | "roadmap";

export interface GameBibleSection {
  readonly type: GameBibleSectionType;
  readonly projectId: string;
  title: string;
  /** Markdown-formatted content */
  content: string;
  /** Source entity IDs that contributed to this section */
  sourceEntityIds: string[];
  /** ISO-8601 of when Project Intelligence was last read to produce this content */
  generatedAt: string;
  /** Agent run ID or "manual" if produced without an agent */
  generatedBy: string;
  /** Whether the source entities have changed since last generation */
  stale: boolean;
}

// ---------------------------------------------------------------------------
// Full Game Bible snapshot
// ---------------------------------------------------------------------------

export interface GameBible {
  readonly projectId: string;
  readonly projectName: string;
  sections: Record<GameBibleSectionType, GameBibleSection | undefined>;
  /** ISO-8601 of the full bible generation */
  generatedAt: string;
  /** Whether any section is marked stale */
  hasStaleSection: boolean;
}

// ---------------------------------------------------------------------------
// Generation request
// ---------------------------------------------------------------------------

export interface GameBibleGenerationRequest {
  projectId: string;
  /** Which sections to regenerate — undefined means all */
  sections?: GameBibleSectionType[];
  /** User or agent ID requesting the generation */
  requestedBy: string;
}

// ---------------------------------------------------------------------------
// Repository
// ---------------------------------------------------------------------------

export interface GameBibleRepository {
  /** Retrieve the full current Game Bible for a project */
  findByProject(projectId: string): Promise<GameBible | null>;

  /** Retrieve a single section */
  findSection(projectId: string, type: GameBibleSectionType): Promise<GameBibleSection | null>;

  /** Upsert a generated section */
  upsertSection(section: GameBibleSection): Promise<GameBibleSection>;

  /** Mark sections as stale when underlying entities have changed */
  markStale(projectId: string, sections: GameBibleSectionType[]): Promise<void>;
}
