/**
 * Project Genesis — conversational, adaptive game-concept intake.
 *
 * A GenesisSession drives an adaptive question-and-answer flow that captures
 * the game concept, classifies the game type, and synthesises a
 * GenesisUnderstanding.  On commit, the GenesisWriter (infrastructure layer)
 * translates the confirmed understanding into real Project Intelligence
 * entities (Requirements, Decisions, Tasks, graph relationships).
 *
 * ARCHITECTURAL NOTE: This module defines types and repository interfaces only.
 * No AI provider, no database adapter, no concrete logic belongs here.
 * The engine selection governance flow is passed through the existing
 * governance/risk model — no risk level is hard-coded here.
 */

import type { RequirementType, RequirementPriority } from "../requirements/index.js";
import type { DecisionCategory, DecisionRiskLevel } from "../decisions/index.js";
import type { TaskType, TaskPriority } from "../tasks/index.js";

// ---------------------------------------------------------------------------
// Engine / toolchain selection
// ---------------------------------------------------------------------------

/**
 * Supported game engines.
 *
 * "undecided" is always a valid answer — it creates a proposed Decision and
 * a research Task rather than an accepted Decision.
 *
 * Extend this union when a new engine adapter is added (Phase 3+).
 * Kept separate from EngineType in project/index.ts because SupportedEngine
 * models the Genesis-time selection, while EngineType models the committed
 * Project entity.  GenesisWriter maps "undecided" → "unknown" on commit.
 */
export type SupportedEngine = "godot" | "unity" | "unreal" | "custom" | "undecided";

export interface EngineSelection {
  engine: SupportedEngine;
  /** Semver or release label, e.g. "4.3" for Godot 4.3 */
  version?: string;
  /** Human-readable rationale captured from the Genesis conversation */
  rationale?: string;
}

// ---------------------------------------------------------------------------
// Game classification
// ---------------------------------------------------------------------------

export type GameGenre =
  | "platformer"
  | "rpg"
  | "strategy"
  | "shooter"
  | "puzzle"
  | "simulation"
  | "adventure"
  | "fighting"
  | "horror"
  | "narrative"
  | "other";

export type PerspectiveType =
  | "first_person"
  | "third_person"
  | "top_down"
  | "side_scrolling"
  | "isometric"
  | "text";

export interface GameTypeClassification {
  primaryGenre: GameGenre;
  subGenres: string[];
  perspective: PerspectiveType;
  multiplayer: boolean;
  /** 0–1: confidence of the classifier */
  confidence: number;
  /** GenesisAnswer IDs that drove this classification */
  derivedFromAnswerIds: string[];
}

// ---------------------------------------------------------------------------
// Question bank types
// ---------------------------------------------------------------------------

export type GenesisQuestionCategory =
  | "game_concept"
  | "player_promise"
  | "core_loop"
  | "platform"
  | "audience"
  | "art_direction"
  | "technical"
  | "scope"
  | "mechanics"
  | "engine";

export interface GenesisQuestion {
  id: string;
  text: string;
  category: GenesisQuestionCategory;
  /**
   * If true, the answer (or an explicit "undecided") is required before
   * commit is allowed.  Callers may use skipQuestion() for required questions
   * when the user genuinely does not know; the skip itself satisfies the
   * requirement for purposes of commit (the answer becomes "undecided").
   */
  required: boolean;
  /**
   * If true, this question is only surfaced after a GameTypeClassification
   * has been established.  Universal questions (false) appear from the very
   * first exchange.
   */
  requiresClassification: boolean;
  /** null = applies to all genres; non-null = only for listed genres */
  appliesToGenres: GameGenre[] | null;
  /** Conditional: surface this question only when another question received
   *  an answer containing the given keyword. */
  triggeredBy?: {
    questionId: string;
    keyword: string;
  };
}

// ---------------------------------------------------------------------------
// Session state
// ---------------------------------------------------------------------------

export type GenesisSessionStatus =
  | "gathering"         // early questions; no classification yet
  | "classifying"       // classification in progress
  | "deepening"         // genre-specific follow-up questions
  | "ready_for_review"  // understanding synthesised; user reviewing drafts
  | "committed"         // GenesisWriter has written PI entities
  | "abandoned";

export interface GenesisAnswer {
  readonly id: string;
  readonly sessionId: string;
  questionId: string;
  /** Snapshot of the question text at answer time */
  question: string;
  answer: string;
  skipped: boolean;
  answeredAt: string;
}

export interface GenesisSession {
  readonly id: string;
  status: GenesisSessionStatus;
  gameTypeClassification?: GameTypeClassification;
  /** Set after buildUnderstanding(); updated whenever the user edits drafts */
  understanding?: GenesisUnderstanding;
  /** Set only after a successful commit() */
  projectId?: string;
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Draft entities (user-reviewable pre-commit representations)
// ---------------------------------------------------------------------------

export interface DraftRequirement {
  title: string;
  description: string;
  type: RequirementType;
  priority: RequirementPriority;
  /** Provenance, e.g. "genesis:core_loop" — used by GenesisWriter */
  source: string;
  affectedSystems: string[];
}

export interface DraftDecision {
  title: string;
  context: string;
  rationale: string;
  category: DecisionCategory;
  /**
   * The Decision domain's risk level (low / medium / high / critical).
   *
   * This is NOT the governance RiskLevel (green / yellow / red).
   * GenesisWriter maps this through the project's governance model when
   * creating the real Decision entity.  Nothing here is hard-coded.
   * The user may edit this before committing.
   */
  riskLevel: DecisionRiskLevel;
  source: string;
}

export interface DraftTask {
  title: string;
  description: string;
  type: TaskType;
  priority: TaskPriority;
  affectedSystems: string[];
  source: string;
}

// ---------------------------------------------------------------------------
// Synthesised understanding (pre-commit; user-editable)
// ---------------------------------------------------------------------------

export interface GenesisUnderstanding {
  // Core concept
  coreFantasy: string;
  playerPromise: string;
  coreGameplayLoop: string;

  // Classification
  genre: GameTypeClassification;
  platform: string[];
  audience: string;
  perspective: PerspectiveType;

  // Engine / toolchain — always present; engine:"undecided" is valid
  engineSelection: EngineSelection;

  // Systems & mechanics
  majorMechanics: string[];
  majorSystems: string[];

  // Direction
  artDirection: string;
  technicalDirection: string;

  // Draft PI entities — user reviews and may edit before commit
  draftRequirements: DraftRequirement[];
  draftDecisions: DraftDecision[];
  openQuestions: string[];

  // Milestone suggestion
  recommendedFirstMilestone: string;

  // Synthesis metadata
  synthesizedAt: string;
  /** IDs of GenesisAnswers that contributed to this understanding */
  answersUsed: string[];
}

/**
 * Patch type for editing scalar fields of GenesisUnderstanding.
 * Arrays (draftRequirements, draftDecisions, openQuestions) are edited via
 * dedicated service methods to enable index-addressed mutations.
 */
export type GenesisUnderstandingPatch = Partial<
  Pick<
    GenesisUnderstanding,
    | "coreFantasy"
    | "playerPromise"
    | "coreGameplayLoop"
    | "audience"
    | "artDirection"
    | "technicalDirection"
    | "platform"
    | "majorMechanics"
    | "majorSystems"
    | "recommendedFirstMilestone"
    | "engineSelection"
  >
>;

// ---------------------------------------------------------------------------
// Commit result
// ---------------------------------------------------------------------------

export interface GenesisCommitSummary {
  projectId: string;
  requirementsCreated: number;
  decisionsCreated: number;
  tasksCreated: number;
  openQuestionsTracked: number;
  gameBibleGenerated: boolean;
}

// ---------------------------------------------------------------------------
// Repository
// ---------------------------------------------------------------------------

export interface GenesisSessionRepository {
  create(
    data: Omit<GenesisSession, "id" | "createdAt" | "updatedAt">,
  ): Promise<GenesisSession>;

  findById(id: string): Promise<GenesisSession | null>;

  /** Sessions that have not been committed or abandoned */
  findActive(): Promise<GenesisSession[]>;

  addAnswer(
    sessionId: string,
    answer: Omit<GenesisAnswer, "id">,
  ): Promise<GenesisSession>;

  updateClassification(
    sessionId: string,
    classification: GameTypeClassification,
  ): Promise<GenesisSession>;

  updateUnderstanding(
    sessionId: string,
    understanding: GenesisUnderstanding,
  ): Promise<GenesisSession>;

  updateStatus(
    sessionId: string,
    status: GenesisSessionStatus,
    projectId?: string,
  ): Promise<GenesisSession>;

  answersForSession(sessionId: string): Promise<GenesisAnswer[]>;
}
