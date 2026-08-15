/**
 * Deterministic game-type classifier.
 *
 * Uses keyword + phrase matching on the answers to q_concept, q_core_loop,
 * and q_player_promise.  No AI required.  Phase 3 can replace this function
 * with an AI-assisted classifier without changing the GenesisService interface.
 *
 * The classifier is intentionally lenient — it reads the user's language, not
 * genre terminology.  "I want players to feel the rush of shooting" correctly
 * classifies as "shooter" even though the user never said "shooter".
 */

import type {
  GameTypeClassification,
  GameGenre,
  PerspectiveType,
} from "@workspace/game-dev-core";
import type { GenesisAnswer } from "@workspace/game-dev-core";

// ---------------------------------------------------------------------------
// Keyword tables
// ---------------------------------------------------------------------------

const GENRE_KEYWORDS: Array<{ genre: GameGenre; keywords: string[] }> = [
  {
    genre: "platformer",
    keywords: [
      "platform", "platformer", "jump", "side-scroll", "sidescroll",
      "run and jump", "wall jump", "metroidvania", "2d action", "mario",
      "sonic", "mega man", "parkour",
    ],
  },
  {
    genre: "rpg",
    keywords: [
      "rpg", "role play", "role-play", "quest", "inventory", "stats",
      "level up", "leveling", "skill tree", "character build", "loot",
      "dialogue", "party", "turn-based rpg", "jrpg", "action rpg",
      "dark souls", "souls-like", "elden ring", "open world rpg",
    ],
  },
  {
    genre: "strategy",
    keywords: [
      "strategy", "rts", "real-time strategy", "turn-based strategy",
      "4x", "grand strategy", "city build", "tower defense", "base build",
      "resource management", "civilization", "chess", "war game",
    ],
  },
  {
    genre: "shooter",
    keywords: [
      "shoot", "shooter", "fps", "first person shooter", "third person shooter",
      "gun", "bullet", "aim", "fire", "enemy waves", "cover system",
      "horde", "arena shooter", "battle royale", "shmup",
    ],
  },
  {
    genre: "puzzle",
    keywords: [
      "puzzle", "solve", "logic", "brain", "match", "pattern",
      "spatial", "tetris", "sokoban", "escape room", "mystery solve",
    ],
  },
  {
    genre: "simulation",
    keywords: [
      "simulat", "sim", "management", "farming", "building", "city builder",
      "life sim", "tycoon", "idle", "sandbox build", "sims", "colony",
    ],
  },
  {
    genre: "adventure",
    keywords: [
      "adventure", "explore", "point and click", "point-and-click",
      "narrative adventure", "zelda", "open world explore", "treasure",
      "discover", "world to explore",
    ],
  },
  {
    genre: "fighting",
    keywords: [
      "fighting", "fighter", "fighting game", "versus", "pvp combat",
      "arena combat", "street fighter", "brawler", "beat em up",
    ],
  },
  {
    genre: "horror",
    keywords: [
      "horror", "scary", "fear", "survival horror", "atmospheric",
      "dread", "escape", "monster", "haunted", "dark atmosphere",
      "dead space", "resident evil", "amnesia",
    ],
  },
  {
    genre: "narrative",
    keywords: [
      "story", "narrative", "visual novel", "choice", "branching",
      "dialogue heavy", "text adventure", "interactive fiction",
      "storytelling", "character drama", "slice of life",
    ],
  },
];

const PERSPECTIVE_KEYWORDS: Array<{ perspective: PerspectiveType; keywords: string[] }> = [
  { perspective: "first_person", keywords: ["first person", "first-person", "fps", "vr", "immersive view"] },
  { perspective: "third_person", keywords: ["third person", "third-person", "over the shoulder", "tps", "behind the character"] },
  { perspective: "top_down", keywords: ["top down", "top-down", "bird's eye", "birds eye", "overhead", "isometric top"] },
  { perspective: "side_scrolling", keywords: ["side scrol", "sidescrol", "2d platformer", "left to right", "horizontal"] },
  { perspective: "isometric", keywords: ["isometric", "iso", "diablo", "rts view"] },
  { perspective: "text", keywords: ["text", "text-based", "text adventure", "terminal", "ascii"] },
];

// ---------------------------------------------------------------------------
// Scoring
// ---------------------------------------------------------------------------

function scoreText(text: string, keywords: string[]): number {
  const lower = text.toLowerCase();
  return keywords.reduce((score, kw) => score + (lower.includes(kw) ? 1 : 0), 0);
}

/**
 * Classify a game type from a set of genesis answers.
 * Only answers to concept/loop/promise questions are used for classification.
 */
export function classifyGameType(answers: GenesisAnswer[]): GameTypeClassification {
  // Use the three most signal-rich answers for classification
  const classificationQuestions = new Set(["q_concept", "q_core_loop", "q_player_promise", "q_unique"]);
  const relevantText = answers
    .filter((a) => classificationQuestions.has(a.questionId) && !a.skipped)
    .map((a) => a.answer)
    .join(" ");

  if (!relevantText.trim()) {
    return {
      primaryGenre: "other",
      subGenres: [],
      perspective: "third_person",
      multiplayer: false,
      confidence: 0,
      derivedFromAnswerIds: [],
    };
  }

  // Score each genre
  const scores = GENRE_KEYWORDS.map(({ genre, keywords }) => ({
    genre,
    score: scoreText(relevantText, keywords),
  }));

  scores.sort((a, b) => b.score - a.score);

  const topScore = scores[0]!.score;
  const primaryGenre: GameGenre = topScore > 0 ? scores[0]!.genre : "other";

  // Sub-genres: other genres with at least 1 hit (but not the primary)
  const subGenres = scores
    .slice(1)
    .filter((s) => s.score > 0 && s.genre !== primaryGenre)
    .map((s) => s.genre)
    .slice(0, 2);

  // Perspective detection
  let perspective: PerspectiveType = "third_person";
  for (const { perspective: p, keywords } of PERSPECTIVE_KEYWORDS) {
    if (scoreText(relevantText, keywords) > 0) {
      perspective = p;
      break;
    }
  }
  // Genre-based perspective defaults
  if (perspective === "third_person") {
    if (primaryGenre === "platformer") perspective = "side_scrolling";
    if (primaryGenre === "strategy") perspective = "top_down";
    if (primaryGenre === "puzzle") perspective = "top_down";
    if (primaryGenre === "narrative") perspective = "third_person";
    if (primaryGenre === "shooter") perspective = "first_person";
  }

  // Multiplayer detection
  const multiplayerKeywords = ["multiplayer", "co-op", "coop", "pvp", "online", "versus", "battle royale", "competitive", "friends"];
  const multiplayer = scoreText(relevantText, multiplayerKeywords) > 0;

  // Confidence: normalise against max possible matches (rough heuristic)
  const maxPossibleScore = 4;
  const confidence = Math.min(topScore / maxPossibleScore, 1);

  const derivedFromAnswerIds = answers
    .filter((a) => classificationQuestions.has(a.questionId) && !a.skipped)
    .map((a) => a.id);

  return {
    primaryGenre,
    subGenres,
    perspective,
    multiplayer,
    confidence,
    derivedFromAnswerIds,
  };
}

// ---------------------------------------------------------------------------
// Engine selection parsing
// ---------------------------------------------------------------------------

import type { EngineSelection, SupportedEngine } from "@workspace/game-dev-core";

export function parseEngineSelection(answer: string): EngineSelection {
  const lower = answer.toLowerCase();
  let engine: SupportedEngine = "undecided";
  let version: string | undefined;

  if (/godot/.test(lower)) {
    engine = "godot";
    const m = lower.match(/godot\s*(\d[\d.]*)/);
    if (m) version = m[1];
  } else if (/unity/.test(lower)) {
    engine = "unity";
  } else if (/unreal|ue\d|ue5|ue4/.test(lower)) {
    engine = "unreal";
  } else if (/custom|own engine|homebrew/.test(lower)) {
    engine = "custom";
  } else if (/haven't decided|not sure|undecided|don't know|no idea|tbd/.test(lower)) {
    engine = "undecided";
  }

  return { engine, ...(version ? { version } : {}), rationale: answer };
}

// ---------------------------------------------------------------------------
// Platform parsing
// ---------------------------------------------------------------------------

export function parsePlatforms(answer: string): string[] {
  const lower = answer.toLowerCase();
  const platforms: string[] = [];
  if (/pc|windows|linux|mac|desktop/.test(lower)) platforms.push("pc");
  if (/console|playstation|xbox|nintendo|switch/.test(lower)) platforms.push("console");
  if (/mobile|ios|android|phone|tablet/.test(lower)) platforms.push("mobile");
  if (/web|browser|html5/.test(lower)) platforms.push("web");
  return platforms.length > 0 ? platforms : ["pc"];
}
