/**
 * Genesis question bank — deterministic, adaptive question set.
 *
 * Questions are selected at runtime by GenesisService based on the session's
 * current classification state, answered questions, and trigger conditions.
 * The bank is a plain array — no AI required to select questions.
 *
 * Authoring rules:
 *   - required: true  → blocks commit if unanswered (but "undecided" is valid)
 *   - requiresClassification: true → only surfaced after genre is established
 *   - appliesToGenres: string[] → only for those genres; null = universal
 *   - triggeredBy → only shown when another answer contains the keyword
 */

import type { GenesisQuestion } from "@workspace/game-dev-core";

export const QUESTION_BANK: GenesisQuestion[] = [
  // ----------------------------------------------------------------
  // Universal — shown from the very first exchange
  // ----------------------------------------------------------------
  {
    id: "q_concept",
    text: "Describe the game you want to make — what is the core experience you are going for?",
    category: "game_concept",
    required: true,
    requiresClassification: false,
    appliesToGenres: null,
  },
  {
    id: "q_player_promise",
    text: "When someone picks up your game, what should they feel in the first five minutes?",
    category: "player_promise",
    required: true,
    requiresClassification: false,
    appliesToGenres: null,
  },
  {
    id: "q_core_loop",
    text: "What does the player do repeatedly? Describe the main cycle of activity — moment-to-moment.",
    category: "core_loop",
    required: true,
    requiresClassification: false,
    appliesToGenres: null,
  },
  {
    id: "q_engine",
    text: "Which engine or toolchain are you planning to use? (e.g. Godot 4, Unity, Unreal — or say \"I haven't decided yet\")",
    category: "engine",
    required: true,
    requiresClassification: false,
    appliesToGenres: null,
  },
  {
    id: "q_platform",
    text: "What platforms are you targeting — PC, console, mobile, web, or a combination?",
    category: "platform",
    required: true,
    requiresClassification: false,
    appliesToGenres: null,
  },
  {
    id: "q_scope",
    text: "Is this a solo project, a small team, or larger? What is your rough timeline or milestone target?",
    category: "scope",
    required: false,
    requiresClassification: false,
    appliesToGenres: null,
  },
  {
    id: "q_audience",
    text: "Who is the target audience — age range, experience level, casual or hardcore?",
    category: "audience",
    required: false,
    requiresClassification: false,
    appliesToGenres: null,
  },

  // ----------------------------------------------------------------
  // Post-classification — universal across genres
  // ----------------------------------------------------------------
  {
    id: "q_art_direction",
    text: "Describe the visual style you are imagining — realistic, pixel art, stylized, dark, colorful, or something else?",
    category: "art_direction",
    required: false,
    requiresClassification: true,
    appliesToGenres: null,
  },
  {
    id: "q_multiplayer",
    text: "Is the game single-player, multiplayer, or both? If multiplayer, is it co-op, competitive, or async?",
    category: "mechanics",
    required: false,
    requiresClassification: true,
    appliesToGenres: null,
  },
  {
    id: "q_win_condition",
    text: "Is there a win or end condition, or is it an endless or sandbox experience?",
    category: "scope",
    required: false,
    requiresClassification: true,
    appliesToGenres: null,
  },
  {
    id: "q_unique",
    text: "What is the one thing that makes your game different from other games in the same genre?",
    category: "game_concept",
    required: false,
    requiresClassification: true,
    appliesToGenres: null,
  },

  // ----------------------------------------------------------------
  // Genre-specific
  // ----------------------------------------------------------------
  {
    id: "q_progression",
    text: "How does the player grow or progress — skills, equipment, levels, abilities, score?",
    category: "mechanics",
    required: false,
    requiresClassification: true,
    appliesToGenres: ["rpg", "platformer", "shooter", "adventure", "horror"],
  },
  {
    id: "q_world_size",
    text: "How large or open is the game world — linear levels, open world, procedurally generated, hub-based?",
    category: "scope",
    required: false,
    requiresClassification: true,
    appliesToGenres: ["rpg", "adventure", "simulation", "strategy", "horror"],
  },
  {
    id: "q_narrative",
    text: "Does your game have a story or narrative component? If so, what is the core premise?",
    category: "game_concept",
    required: false,
    requiresClassification: true,
    appliesToGenres: ["rpg", "adventure", "narrative", "horror", "platformer"],
  },
  {
    id: "q_economy",
    text: "Is there an in-game economy, resource system, or crafting loop?",
    category: "mechanics",
    required: false,
    requiresClassification: true,
    appliesToGenres: ["rpg", "simulation", "strategy", "adventure"],
  },
  {
    id: "q_combat",
    text: "Describe the combat or action mechanics — real-time, turn-based, skill-based, timing-based?",
    category: "mechanics",
    required: false,
    requiresClassification: true,
    appliesToGenres: ["rpg", "shooter", "platformer", "fighting", "horror", "adventure"],
    triggeredBy: { questionId: "q_core_loop", keyword: "combat" },
  },
  {
    id: "q_enemies",
    text: "What kinds of enemies or challenges does the player face — AI enemies, environmental hazards, puzzles, other players?",
    category: "mechanics",
    required: false,
    requiresClassification: true,
    appliesToGenres: ["shooter", "platformer", "rpg", "horror", "strategy", "fighting"],
  },
  {
    id: "q_puzzle_type",
    text: "What kind of puzzles — logic, spatial, pattern-matching, physics-based, narrative, or a mix?",
    category: "mechanics",
    required: false,
    requiresClassification: true,
    appliesToGenres: ["puzzle", "adventure", "narrative"],
  },
  {
    id: "q_simulation_focus",
    text: "What is the simulation's primary focus — city building, farming, life sim, management, physics?",
    category: "game_concept",
    required: false,
    requiresClassification: true,
    appliesToGenres: ["simulation", "strategy"],
  },
  {
    id: "q_technical",
    text: "Are there specific technical requirements or constraints — physics simulation, networking, procedural generation, VR?",
    category: "technical",
    required: false,
    requiresClassification: true,
    appliesToGenres: null,
  },
];

/** Questions that must be answered (or explicitly skipped) before commit */
export const REQUIRED_QUESTION_IDS: ReadonlySet<string> = new Set(
  QUESTION_BANK.filter((q) => q.required).map((q) => q.id),
);
