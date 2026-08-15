/**
 * GenesisService — adaptive game-design intake.
 *
 * Orchestrates the Project Genesis flow:
 *   1. start()               — open a new session
 *   2. classify()            — run classifier on existing answers
 *   3. nextQuestions()       — surface the next 1-3 questions
 *   4. submitAnswer()        — record a user answer (triggers reclassification)
 *   5. skipQuestion()        — explicitly skip a non-required question
 *   6. buildUnderstanding()  — synthesise all answers into GenesisUnderstanding
 *   7. checkReadiness()      — gate on required questions
 *   8. editDraftRequirement  — let user revise draft requirements
 *   9. editDraftDecision     — let user revise draft decisions
 *  10. editUnderstanding     — patch scalar understanding fields
 *  11. commit()              — delegate to GenesisWriter → creates PI entities
 *
 * No AI is required; all logic is deterministic keyword analysis.
 */

import type {
  GenesisSession,
  GenesisAnswer,
  GenesisUnderstanding,
  GenesisUnderstandingPatch,
  GameTypeClassification,
  GenesisSessionRepository,
  DraftRequirement,
  DraftDecision,
  GenesisCommitSummary,
  GenesisSessionStatus,
  GameGenre,
} from "@workspace/game-dev-core";
import type { ProjectIntelligenceStore } from "@workspace/game-dev-core";
import { now } from "@workspace/game-dev-core";
import { QUESTION_BANK, REQUIRED_QUESTION_IDS } from "./questions.js";
import {
  classifyGameType,
  parseEngineSelection,
  parsePlatforms,
} from "./classifier.js";
import { GenesisWriter } from "./writer.js";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

export interface GenesisReadinessResult {
  ready: boolean;
  missingRequiredQuestions: string[];
  missingRequiredQuestionTexts: string[];
}

// ---------------------------------------------------------------------------
// GenesisService
// ---------------------------------------------------------------------------

export class GenesisService {
  private readonly repo: GenesisSessionRepository;
  private readonly store: ProjectIntelligenceStore;

  constructor(store: ProjectIntelligenceStore) {
    this.store = store;
    this.repo  = store.genesis;
  }

  // -------------------------------------------------------------------------
  // Session lifecycle
  // -------------------------------------------------------------------------

  async start(): Promise<GenesisSession> {
    return this.repo.create({
      status: "gathering",
      gameTypeClassification: undefined,
      understanding: undefined,
      projectId: undefined,
    });
  }

  // -------------------------------------------------------------------------
  // Answer recording
  // -------------------------------------------------------------------------

  async submitAnswer(
    sessionId: string,
    questionId: string,
    answerText: string,
  ): Promise<{ session: GenesisSession; nextQuestions: typeof QUESTION_BANK }> {
    const session = await this._requireSession(sessionId);
    this._assertEditable(session);

    const question = QUESTION_BANK.find((q) => q.id === questionId);
    if (!question) throw new Error(`Unknown question: ${questionId}`);

    const existingAnswers = await this.repo.answersForSession(sessionId);
    const alreadyAnswered = existingAnswers.find(
      (a) => a.questionId === questionId && !a.skipped,
    );
    if (alreadyAnswered) {
      throw new Error(
        `Question ${questionId} is already answered. Use editUnderstanding() to revise.`,
      );
    }

    // Build the answer with the question text snapshot
    const answerData: Omit<GenesisAnswer, "id"> = {
      sessionId,
      questionId,
      question: question.text,
      answer: answerText,
      skipped: false,
      answeredAt: now(),
    };

    const updatedSession = await this.repo.addAnswer(sessionId, answerData);

    // Re-classify after receiving concept/loop/promise answers
    const allAnswers = [...existingAnswers, { ...answerData, id: "__temp__" }];
    const reclassified = await this._maybeReclassify(updatedSession, allAnswers);

    const nextQuestions = await this.nextQuestions(sessionId);
    return { session: reclassified, nextQuestions };
  }

  async skipQuestion(
    sessionId: string,
    questionId: string,
  ): Promise<{ session: GenesisSession; nextQuestions: typeof QUESTION_BANK }> {
    const session = await this._requireSession(sessionId);
    this._assertEditable(session);

    const question = QUESTION_BANK.find((q) => q.id === questionId);
    if (!question) throw new Error(`Unknown question: ${questionId}`);
    if (question.required) {
      throw new Error(
        `Question ${questionId} is required and cannot be skipped. ` +
        `Answer with "undecided" or "I don't know" if appropriate.`,
      );
    }

    const existingAnswers = await this.repo.answersForSession(sessionId);
    if (existingAnswers.some((a) => a.questionId === questionId)) {
      throw new Error(`Question ${questionId} is already handled.`);
    }

    await this.repo.addAnswer(sessionId, {
      sessionId,
      questionId,
      question: question.text,
      answer: "",
      skipped: true,
      answeredAt: now(),
    });

    const nextQuestions = await this.nextQuestions(sessionId);
    return { session, nextQuestions };
  }

  // -------------------------------------------------------------------------
  // Question selection
  // -------------------------------------------------------------------------

  async nextQuestions(sessionId: string, limit = 3): Promise<typeof QUESTION_BANK> {
    const session = await this._requireSession(sessionId);
    const answers = await this.repo.answersForSession(sessionId);
    const answeredIds = new Set(answers.map((a) => a.questionId));
    const genre = session.gameTypeClassification?.primaryGenre ?? null;

    const eligible = QUESTION_BANK.filter((q) => {
      if (answeredIds.has(q.id)) return false;
      if (q.requiresClassification && !genre) return false;
      if (q.appliesToGenres !== null && genre && !q.appliesToGenres.includes(genre as GameGenre)) return false;
      if (q.triggeredBy) {
        const triggerAnswer = answers.find(
          (a) => a.questionId === q.triggeredBy!.questionId && !a.skipped,
        );
        if (!triggerAnswer) return false;
        if (!triggerAnswer.answer.toLowerCase().includes(q.triggeredBy.keyword.toLowerCase())) return false;
      }
      return true;
    });

    // Required questions surface first
    eligible.sort((a, b) => {
      if (a.required && !b.required) return -1;
      if (!a.required && b.required) return  1;
      return 0;
    });

    return eligible.slice(0, limit);
  }

  // -------------------------------------------------------------------------
  // Classification
  // -------------------------------------------------------------------------

  async classify(sessionId: string): Promise<GameTypeClassification> {
    const answers       = await this.repo.answersForSession(sessionId);
    const classification = classifyGameType(answers);
    await this.repo.updateClassification(sessionId, classification);

    // Advance status to "deepening" if we now have a classification
    const session = await this._requireSession(sessionId);
    if (session.status === "gathering" && classification.primaryGenre !== "other") {
      await this.repo.updateStatus(sessionId, "deepening");
    }

    return classification;
  }

  // -------------------------------------------------------------------------
  // Understanding synthesis
  // -------------------------------------------------------------------------

  async buildUnderstanding(sessionId: string): Promise<GenesisUnderstanding> {
    const session    = await this._requireSession(sessionId);
    const answers    = await this.repo.answersForSession(sessionId);
    const nonSkipped = answers.filter((a) => !a.skipped);

    // Ensure we have a classification
    let classification = session.gameTypeClassification ?? classifyGameType(answers);
    if (!session.gameTypeClassification) {
      await this.repo.updateClassification(sessionId, classification);
    }

    const ans = (id: string) =>
      nonSkipped.find((a) => a.questionId === id)?.answer ?? "";

    const coreFantasy       = ans("q_concept");
    const playerPromise     = ans("q_player_promise");
    const coreGameplayLoop  = ans("q_core_loop");
    const audience          = ans("q_audience") || "General gamers";
    const artDirection      = ans("q_art_direction") || "To be defined";
    const technicalDirection = ans("q_technical") || "Standard engine defaults";

    // Engine
    const engineRaw = ans("q_engine");
    const engineSelection = engineRaw
      ? parseEngineSelection(engineRaw)
      : { engine: "undecided" as const, rationale: "Not specified during genesis" };

    // Platforms
    const platformRaw = ans("q_platform");
    const platform = platformRaw ? parsePlatforms(platformRaw) : ["pc"];

    // Major mechanics
    const majorMechanics: string[] = [];
    const combatAns = ans("q_combat");
    if (combatAns) majorMechanics.push(`Combat: ${combatAns}`);
    const progAns = ans("q_progression");
    if (progAns) majorMechanics.push(`Progression: ${progAns}`);
    const puzzleAns = ans("q_puzzle_type");
    if (puzzleAns) majorMechanics.push(`Puzzle mechanics: ${puzzleAns}`);
    const simAns = ans("q_simulation_focus");
    if (simAns) majorMechanics.push(`Simulation: ${simAns}`);
    const mpAns = ans("q_multiplayer");
    if (mpAns) majorMechanics.push(`Multiplayer: ${mpAns}`);
    if (majorMechanics.length === 0 && coreGameplayLoop) {
      majorMechanics.push(coreGameplayLoop.slice(0, 120));
    }

    // Major systems derived from genre + answers
    const majorSystems: string[] = [classification.primaryGenre];
    if (combatAns) majorSystems.push("combat");
    if (progAns)   majorSystems.push("progression");
    if (mpAns)     majorSystems.push("networking");
    if (ans("q_economy")) majorSystems.push("economy");
    if (ans("q_narrative")) majorSystems.push("narrative");

    // Draft requirements
    const draftRequirements: DraftRequirement[] = [
      {
        title: `Core ${classification.primaryGenre} gameplay loop`,
        description: coreGameplayLoop || "Define and implement the core gameplay loop.",
        type: "functional",
        priority: "critical",
        source: "genesis:core_loop",
        affectedSystems: [classification.primaryGenre],
      },
      {
        title: `${platform.join("/")} platform support`,
        description: `Game must run on: ${platform.join(", ")}.`,
        type: "non_functional",
        priority: "high",
        source: "genesis:platform",
        affectedSystems: ["platform", "build"],
      },
      {
        title: "Core player experience",
        description: playerPromise,
        type: "design",
        priority: "critical",
        source: "genesis:player_promise",
        affectedSystems: [classification.primaryGenre, "ux"],
      },
    ];

    if (combatAns) {
      draftRequirements.push({
        title: "Combat system",
        description: combatAns,
        type: "functional",
        priority: "high",
        source: "genesis:combat",
        affectedSystems: ["combat"],
      });
    }
    const narrativeAns = ans("q_narrative");
    if (narrativeAns) {
      draftRequirements.push({
        title: "Narrative and story system",
        description: narrativeAns,
        type: "narrative",
        priority: "medium",
        source: "genesis:narrative",
        affectedSystems: ["narrative"],
      });
    }

    // Draft decisions
    const draftDecisions: DraftDecision[] = [
      {
        title: `Engine: ${engineSelection.engine === "undecided" ? "To be decided" : engineSelection.engine}`,
        context: `Platform targets: ${platform.join(", ")}. Team preference: ${engineRaw || "not stated"}.`,
        rationale: engineSelection.rationale ?? "Selected during genesis intake.",
        category: "technology",
        riskLevel: engineSelection.engine === "undecided" ? "high" : "low",
        source: "genesis:engine",
      },
    ];

    const artAns = ans("q_art_direction");
    if (artAns) {
      draftDecisions.push({
        title: "Art direction and visual style",
        context: `Visual direction established during genesis for ${classification.primaryGenre} game.`,
        rationale: artAns,
        category: "design",
        riskLevel: "low",
        source: "genesis:art_direction",
      });
    }

    // Open questions for unanswered optional items
    const openQuestions: string[] = [];
    if (!ans("q_scope"))      openQuestions.push("What is the team size and timeline?");
    if (!ans("q_audience") || ans("q_audience") === "General gamers")
      openQuestions.push("Who is the specific target audience?");
    if (engineSelection.engine === "undecided")
      openQuestions.push("Which engine will the project use?");
    if (!ans("q_win_condition"))
      openQuestions.push("Is there a win/end condition or is this endless/sandbox?");
    if (classification.multiplayer && !ans("q_multiplayer"))
      openQuestions.push("What are the multiplayer modes?");

    const understanding: GenesisUnderstanding = {
      coreFantasy,
      playerPromise,
      coreGameplayLoop,
      genre:              classification,
      perspective:        classification.perspective,
      platform,
      audience,
      engineSelection,
      majorMechanics,
      majorSystems,
      artDirection,
      technicalDirection,
      draftRequirements,
      draftDecisions,
      openQuestions,
      recommendedFirstMilestone: `Prototype core ${classification.primaryGenre} loop with placeholder art`,
      synthesizedAt: now(),
      answersUsed: nonSkipped.map((a) => a.id),
    };

    await this.repo.updateUnderstanding(sessionId, understanding);
    await this.repo.updateStatus(sessionId, "ready_for_review");

    return understanding;
  }

  // -------------------------------------------------------------------------
  // Draft editing
  // -------------------------------------------------------------------------

  async editDraftRequirement(
    sessionId: string,
    index: number,
    patch: Partial<Pick<DraftRequirement, "title" | "description" | "priority" | "type">>,
  ): Promise<GenesisUnderstanding> {
    const session = await this._requireSession(sessionId);
    if (!session.understanding) throw new Error("Call buildUnderstanding() first.");

    const reqs = [...session.understanding.draftRequirements];
    if (index < 0 || index >= reqs.length) throw new Error(`Invalid requirement index: ${index}`);
    reqs[index] = { ...reqs[index]!, ...patch };

    const updated: GenesisUnderstanding = { ...session.understanding, draftRequirements: reqs };
    const s = await this.repo.updateUnderstanding(sessionId, updated);
    return s.understanding!;
  }

  async editDraftDecision(
    sessionId: string,
    index: number,
    patch: Partial<Pick<DraftDecision, "title" | "rationale" | "context" | "riskLevel">>,
  ): Promise<GenesisUnderstanding> {
    const session = await this._requireSession(sessionId);
    if (!session.understanding) throw new Error("Call buildUnderstanding() first.");

    const decs = [...session.understanding.draftDecisions];
    if (index < 0 || index >= decs.length) throw new Error(`Invalid decision index: ${index}`);
    decs[index] = { ...decs[index]!, ...patch };

    const updated: GenesisUnderstanding = { ...session.understanding, draftDecisions: decs };
    const s = await this.repo.updateUnderstanding(sessionId, updated);
    return s.understanding!;
  }

  async editUnderstanding(
    sessionId: string,
    patch: GenesisUnderstandingPatch,
  ): Promise<GenesisUnderstanding> {
    const session = await this._requireSession(sessionId);
    if (!session.understanding) throw new Error("Call buildUnderstanding() first.");
    const updated: GenesisUnderstanding = { ...session.understanding, ...patch };
    const s = await this.repo.updateUnderstanding(sessionId, updated);
    return s.understanding!;
  }

  // -------------------------------------------------------------------------
  // Readiness gate
  // -------------------------------------------------------------------------

  async checkReadiness(sessionId: string): Promise<GenesisReadinessResult> {
    const answers = await this.repo.answersForSession(sessionId);
    const answeredNonSkipped = new Set(
      answers.filter((a) => !a.skipped).map((a) => a.questionId),
    );

    const missing: string[] = [];
    const missingTexts: string[] = [];
    for (const qid of REQUIRED_QUESTION_IDS) {
      if (!answeredNonSkipped.has(qid)) {
        missing.push(qid);
        const q = QUESTION_BANK.find((q) => q.id === qid);
        if (q) missingTexts.push(q.text);
      }
    }

    return {
      ready: missing.length === 0,
      missingRequiredQuestions: missing,
      missingRequiredQuestionTexts: missingTexts,
    };
  }

  // -------------------------------------------------------------------------
  // Commit
  // -------------------------------------------------------------------------

  async commit(sessionId: string): Promise<GenesisCommitSummary> {
    const session = await this._requireSession(sessionId);
    if (session.status === "committed") throw new Error("Session is already committed.");
    if (session.status === "abandoned") throw new Error("Session is abandoned.");

    if (!session.understanding) throw new Error("Call buildUnderstanding() before committing.");

    const readiness = await this.checkReadiness(sessionId);
    if (!readiness.ready) {
      throw new Error(
        `Cannot commit: required questions unanswered: ${readiness.missingRequiredQuestions.join(", ")}`,
      );
    }

    const writer = new GenesisWriter(this.store);
    try {
      const summary = await writer.commit(session);
      await this.repo.updateStatus(sessionId, "committed", summary.projectId);
      return summary;
    } catch (err) {
      // Session stays in current state — commit failed
      throw err;
    }
  }

  async abandon(sessionId: string): Promise<void> {
    const session = await this._requireSession(sessionId);
    if (session.status === "committed") throw new Error("Cannot abandon a committed session.");
    await this.repo.updateStatus(sessionId, "abandoned");
  }

  async getSession(sessionId: string): Promise<GenesisSession | null> {
    return this.repo.findById(sessionId);
  }

  async listActive(): Promise<GenesisSession[]> {
    return this.repo.findActive();
  }

  // -------------------------------------------------------------------------
  // Private helpers
  // -------------------------------------------------------------------------

  private async _requireSession(id: string): Promise<GenesisSession> {
    const s = await this.repo.findById(id);
    if (!s) throw new Error(`GenesisSession not found: ${id}`);
    return s;
  }

  private _assertEditable(session: GenesisSession): void {
    if (session.status === "committed") throw new Error("Session is committed and cannot be modified.");
    if (session.status === "abandoned") throw new Error("Session is abandoned and cannot be modified.");
  }

  private async _maybeReclassify(
    session: GenesisSession,
    answers: GenesisAnswer[],
  ): Promise<GenesisSession> {
    const classificationTriggers = new Set(["q_concept", "q_core_loop", "q_player_promise"]);
    const hasClassifiable = answers.some(
      (a) => classificationTriggers.has(a.questionId) && !a.skipped,
    );
    if (!hasClassifiable) return session;

    const classification = classifyGameType(answers);
    const updated = await this.repo.updateClassification(session.id, classification);

    // Advance from gathering → deepening if classification is now established
    if (updated.status === "gathering" && classification.primaryGenre !== "other") {
      return this.repo.updateStatus(session.id, "deepening");
    }
    return updated;
  }
}
