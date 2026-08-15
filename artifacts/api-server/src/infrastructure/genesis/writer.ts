/**
 * GenesisWriter — transactional commit of a Genesis session into Project Intelligence.
 *
 * Engine governance guardrail:
 *   The engine decision's riskLevel flows from DraftDecision.riskLevel as set by
 *   the classifier — NOT hardcoded.  low/medium → auto-accepted; high → yellow
 *   governance; critical → red governance.
 */

import type {
  GenesisSession,
  GenesisCommitSummary,
  DecisionRiskLevel,
  RequirementType,
  RequirementPriority,
  TaskPriority,
  TaskType,
  Requirement,
  Decision,
  EntityRef,
  EngineType,
} from "@workspace/game-dev-core";
import type { ProjectIntelligenceStore } from "@workspace/game-dev-core";
import {
  generateVision,
  generateRequirements,
  generateDecisions,
  generateDevelopmentStatus,
  generateSystems,
} from "../intelligence/game-bible-generator.js";

// ---------------------------------------------------------------------------
// Governance mapping — nothing hardcoded
// ---------------------------------------------------------------------------

function toGov(rl: DecisionRiskLevel): {
  needsApproval: boolean;
  govLevel: "yellow" | "red" | null;
  decisionStatus: Decision["status"];
} {
  switch (rl) {
    case "low":      return { needsApproval: false, govLevel: null,     decisionStatus: "accepted" };
    case "medium":   return { needsApproval: false, govLevel: null,     decisionStatus: "accepted" };
    case "high":     return { needsApproval: true,  govLevel: "yellow", decisionStatus: "proposed" };
    case "critical": return { needsApproval: true,  govLevel: "red",    decisionStatus: "proposed" };
  }
}

// ---------------------------------------------------------------------------
// GenesisWriter
// ---------------------------------------------------------------------------

export class GenesisWriter {
  constructor(private readonly store: ProjectIntelligenceStore) {}

  async commit(session: GenesisSession): Promise<GenesisCommitSummary> {
    const u = session.understanding!;

    // -----------------------------------------------------------------------
    // 1. Project
    // -----------------------------------------------------------------------
    const engineValue: EngineType = u.engineSelection.engine === "undecided"
      ? "unknown"
      : (u.engineSelection.engine as EngineType);

    const project = await this.store.projects.create({
      name:        this._name(u.coreFantasy, u.genre.primaryGenre),
      description: u.coreFantasy,
      engine:      engineValue,
      status:      "active",
      visibility:  "private",
    });

    const projectId = project.id;
    const reqIds:  string[] = [];
    const decIds:  string[] = [];
    const taskIds: string[] = [];

    // -----------------------------------------------------------------------
    // 2. Requirements
    // -----------------------------------------------------------------------
    const createdReqs: Requirement[] = [];
    for (const dr of u.draftRequirements) {
      const req = await this.store.requirements.create({
        projectId,
        title:             dr.title,
        description:       dr.description,
        type:              dr.type as RequirementType,
        priority:          dr.priority as RequirementPriority,
        status:            "active",
        source:            dr.source,
        affectedSystems:   dr.affectedSystems,
        relatedDecisions:  [],
        implementationRefs:[],
        tests:             [],
        evidence:          [],
      });
      reqIds.push(req.id);
      createdReqs.push(req);
    }

    // -----------------------------------------------------------------------
    // 3. Decisions (with governance)
    // -----------------------------------------------------------------------
    const createdDecs: Decision[] = [];
    for (const dd of u.draftDecisions) {
      const gov = toGov(dd.riskLevel);
      const dec = await this.store.decisions.create({
        projectId,
        title:               dd.title,
        context:             dd.context,
        rationale:           dd.rationale,
        category:            dd.category,
        riskLevel:           dd.riskLevel,
        status:              gov.decisionStatus,
        source:              dd.source,
        affectedSystems:     [],
        relatedRequirements: reqIds,
        supersedes:          [],
      });
      decIds.push(dec.id);
      createdDecs.push(dec);

      // Governance approval request for high / critical decisions
      if (gov.needsApproval && gov.govLevel) {
        await this.store.approvals.createRequest({
          projectId,
          subjectId:   dec.id,
          subjectType: "change",
          title:       `Approve genesis decision: ${dec.title}`,
          description: `Risk level: ${dd.riskLevel}. ${dd.rationale}`,
          riskLevel:   gov.govLevel,
          requestedBy: "genesis",
          status:      "pending",
        }).catch(() => { /* best effort */ });
      }
    }

    // -----------------------------------------------------------------------
    // 4. Graph relationships — req implements dec
    // -----------------------------------------------------------------------
    if (reqIds.length > 0 && decIds.length > 0) {
      await this.store.graph.addRelationship({
        projectId,
        from:      { kind: "requirement", id: reqIds[0]! } as EntityRef,
        type:      "implements",
        to:        { kind: "decision",    id: decIds[0]! } as EntityRef,
        createdBy: "genesis",
      }).catch(() => { /* best effort */ });
    }

    // -----------------------------------------------------------------------
    // 5. Tasks
    // -----------------------------------------------------------------------
    const reqEntityRefs: EntityRef[] = reqIds.slice(0, 2).map(
      (id) => ({ kind: "requirement", id } as EntityRef),
    );

    const setupTask = await this.store.tasks.create({
      projectId,
      title:       "Project setup and repository initialization",
      description: `Set up ${u.engineSelection.engine !== "undecided" ? u.engineSelection.engine : "the chosen engine"} project, version control, and basic project structure.`,
      type:        "feature" as TaskType,
      priority:    "critical" as TaskPriority,
      status:      "backlog",
      targets:     reqEntityRefs,
      blockedBy:   [],
    });
    taskIds.push(setupTask.id);

    const protoTask = await this.store.tasks.create({
      projectId,
      title:       `Prototype core ${u.genre.primaryGenre} loop`,
      description: `Build a rough playable prototype: ${u.coreGameplayLoop.slice(0, 200)}`,
      type:        "feature" as TaskType,
      priority:    "high" as TaskPriority,
      status:      "backlog",
      targets:     reqEntityRefs,
      blockedBy:   [setupTask.id],
    });
    taskIds.push(protoTask.id);

    for (const oq of u.openQuestions) {
      const t = await this.store.tasks.create({
        projectId,
        title:       `Research: ${oq.slice(0, 80)}`,
        description: oq,
        type:        "research" as TaskType,
        priority:    "medium" as TaskPriority,
        status:      "backlog",
        targets:     [],
        blockedBy:   [],
      });
      taskIds.push(t.id);
    }

    // -----------------------------------------------------------------------
    // 6. History
    // -----------------------------------------------------------------------
    await this.store.history.recordChange({
      projectId,
      category:    "genesis_committed",
      subject:     { kind: "project", id: projectId, label: project.name },
      summary:     "Project created via Genesis.",
      initiatedBy: "genesis",
    }).catch(() => { /* best effort */ });

    // -----------------------------------------------------------------------
    // 7. Game Bible (best-effort)
    // -----------------------------------------------------------------------
    let gameBibleGenerated = false;
    try {
      const sections = [
        generateVision(project),
        generateRequirements(project, createdReqs),
        generateDecisions(project, createdDecs),
        generateDevelopmentStatus(project, reqIds.length, 0, 0, taskIds.length),
        generateSystems(project, createdReqs),
      ];
      for (const s of sections) {
        await this.store.gameBible.upsertSection(s);
      }
      gameBibleGenerated = true;
    } catch {
      // best effort
    }

    return {
      projectId,
      requirementsCreated:  reqIds.length,
      decisionsCreated:     decIds.length,
      tasksCreated:         taskIds.length,
      openQuestionsTracked: u.openQuestions.length,
      gameBibleGenerated,
    };
  }

  private _name(coreFantasy: string, genre: string): string {
    const s = coreFantasy.split(/[.!?]/)[0]?.trim() ?? "";
    return s.length > 4 && s.length <= 60
      ? s
      : `${genre.charAt(0).toUpperCase() + genre.slice(1)} Project`;
  }
}
