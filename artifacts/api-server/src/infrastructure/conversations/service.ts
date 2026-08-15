/**
 * ContextContinuityService — automatic conversation context management.
 *
 * Implements Phase 2 Track C:
 *   - Usage tracking with warning + auto-compaction at configurable thresholds
 *   - Automatic compaction: CompactionInput built from live PI → compactor called
 *     → proposedPromotions processed through governance → WorkHandoff created
 *   - PI-first guardrail: preservedEntityIds = confirmed PI only;
 *                         pendingPromotions = pending governance items (NEVER mixed)
 *   - Live restoration: ConversationRestorationContext built from current PI state
 *   - Graceful failure: compaction failure → status=handoff_pending, compactionError returned
 */

import type {
  Conversation,
  ConversationStatus,
  WorkHandoff,
  ConversationCompactor,
  CompactionInput,
  CompactionOutput,
  PendingPromotion,
  PromotionInput,
  PromotionResult,
  UsageResult,
  ConversationRestorationContext,
  ConversationRepository,
  WorkHandoffRepository,
  AgentRole,
  HandoffStatus,
} from "@workspace/game-dev-core";
import type {
  ProjectIntelligenceStore,
  Requirement,
  Decision,
  Task,
  EntityRef,
} from "@workspace/game-dev-core";
import { now } from "@workspace/game-dev-core";
import { NullCompactor } from "./compactor.js";

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

export interface ContinuityConfig {
  warningThreshold: number;
  compactionThreshold: number;
  maxTokens: number;
  compactor?: ConversationCompactor;
}

const DEFAULT_CONFIG: ContinuityConfig = {
  warningThreshold:    0.80,
  compactionThreshold: 0.90,
  maxTokens:           100_000,
};

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------

export class ContextContinuityService {
  private readonly convRepo:    ConversationRepository;
  private readonly handoffRepo: WorkHandoffRepository;
  private readonly store:       ProjectIntelligenceStore;
  private readonly config:      Required<ContinuityConfig>;
  private readonly compactor:   ConversationCompactor;

  constructor(store: ProjectIntelligenceStore, config: Partial<ContinuityConfig> = {}) {
    this.store       = store;
    this.convRepo    = store.conversations;
    this.handoffRepo = store.handoffs;
    this.config      = { ...DEFAULT_CONFIG, ...config, compactor: config.compactor ?? new NullCompactor() };
    this.compactor   = this.config.compactor;
  }

  // -------------------------------------------------------------------------
  // Conversation lifecycle
  // -------------------------------------------------------------------------

  async startConversation(data: {
    projectId: string;
    agentRole: AgentRole;
    title: string;
    objective: string;
    parentConversationId?: string;
    sourceHandoffId?: string;
  }): Promise<Conversation> {
    const conv = await this.convRepo.create({
      projectId:           data.projectId,
      agentRole:           data.agentRole,
      title:               data.title,
      objective:           data.objective,
      workOrderIds:        [],
      touchedEntities:     [],
      promotedEntityIds:   [],
      tokenCount:          0,
      tokenThreshold:      this.config.maxTokens,
      warningThreshold:    this.config.warningThreshold,
      compactionThreshold: this.config.compactionThreshold,
      status:              "active",
      parentConversationId: data.parentConversationId,
    });

    // If resuming from a handoff, link + consume it
    if (data.sourceHandoffId) {
      await this.handoffRepo.consume(data.sourceHandoffId, conv.id).catch(() => { /* best effort */ });
    }

    return conv;
  }

  async completeConversation(conversationId: string): Promise<Conversation> {
    return this.convRepo.update(conversationId, { status: "completed" });
  }

  async getConversation(conversationId: string): Promise<Conversation | null> {
    return this.convRepo.findById(conversationId);
  }

  async listByProject(
    projectId: string,
    filter?: { status?: ConversationStatus; agentRole?: AgentRole },
  ): Promise<Conversation[]> {
    return this.convRepo.findByProject(projectId, filter);
  }

  async conversationLineage(conversationId: string): Promise<Conversation[]> {
    return this.convRepo.lineage(conversationId);
  }

  // -------------------------------------------------------------------------
  // Usage tracking + auto-compaction
  // -------------------------------------------------------------------------

  async trackUsage(conversationId: string, tokensAdded: number): Promise<UsageResult> {
    const conv = await this._req(conversationId);

    if (conv.status !== "active") {
      return {
        tokenCount:          conv.tokenCount,
        utilizationPct:      conv.tokenCount / conv.tokenThreshold,
        warning:             false,
        compactionTriggered: false,
      };
    }

    const newTokens   = conv.tokenCount + tokensAdded;
    const utilization = newTokens / conv.tokenThreshold;

    await this.convRepo.update(conversationId, { tokenCount: newTokens });

    const warning       = utilization >= conv.warningThreshold;
    const shouldCompact = utilization >= conv.compactionThreshold;

    if (shouldCompact) {
      const result = await this._autoCompact(conversationId);
      return {
        tokenCount:          newTokens,
        utilizationPct:      utilization,
        warning:             true,
        compactionTriggered: true,
        handoffId:          result.handoffId,
        compactionError:    result.error,
      };
    }

    return { tokenCount: newTokens, utilizationPct: utilization, warning, compactionTriggered: false };
  }

  // -------------------------------------------------------------------------
  // Entity tracking
  // -------------------------------------------------------------------------

  async touchEntity(conversationId: string, ref: EntityRef): Promise<void> {
    const conv = await this._req(conversationId);
    const already = conv.touchedEntities.some((e) => e.kind === ref.kind && e.id === ref.id);
    if (already) return;
    await this.convRepo.update(conversationId, {
      touchedEntities: [...conv.touchedEntities, ref],
    });
  }

  // -------------------------------------------------------------------------
  // Manual PI promotion
  // -------------------------------------------------------------------------

  async promoteToPI(conversationId: string, input: PromotionInput): Promise<PromotionResult> {
    const conv = await this._req(conversationId);

    if (input.riskLevel === "green") {
      const entityRef = await this._createPIEntity(input, conv.projectId);
      await this.convRepo.update(conversationId, {
        promotedEntityIds: [...conv.promotedEntityIds, entityRef.id],
      });
      return { entityRef, status: "promoted", requiresApproval: false };
    }

    // yellow / red → governance
    const req = await this.store.approvals.createRequest({
      projectId:   conv.projectId,
      subjectId:   conversationId,
      subjectType: "change",
      title:       `Promote from conversation: ${this._titleOf(input.data)}`,
      description: JSON.stringify(input.data),
      riskLevel:   input.riskLevel === "yellow" ? "yellow" : "red",
      requestedBy: "context-continuity",
      status:      "pending",
    });

    return {
      entityRef:         { kind: "decision", id: req.id },
      status:            "pending_approval",
      requiresApproval:  true,
      approvalRequestId: req.id,
    };
  }

  // -------------------------------------------------------------------------
  // Manual handoff creation
  // -------------------------------------------------------------------------

  async createHandoffManual(
    conversationId: string,
    output: CompactionOutput,
  ): Promise<WorkHandoff> {
    const conv = await this._req(conversationId);
    return this._buildHandoff(conversationId, conv, output, false, [], []);
  }

  // -------------------------------------------------------------------------
  // Live PI restoration
  // -------------------------------------------------------------------------

  async buildRestorationContext(handoffId: string): Promise<ConversationRestorationContext> {
    const handoff = await this.handoffRepo.findById(handoffId);
    if (!handoff) throw new Error(`WorkHandoff not found: ${handoffId}`);

    // Always fetch CURRENT PI state — not from handoff copies
    const [requirements, decisions, tasks, recentTimeline, pendingApprovals] =
      await Promise.all([
        this._fetchReqs(handoff.requirementIds),
        this._fetchDecs(handoff.decisionIds),
        this._fetchTasks(handoff.taskIds),
        this.store.history.timeline(handoff.projectId, undefined, 20).catch(() => []),
        this.store.approvals.pendingForProject(handoff.projectId).catch(() => []),
      ]);

    return { handoff, requirements, decisions, tasks, recentTimeline, pendingApprovals };
  }

  // -------------------------------------------------------------------------
  // Handoff consumption
  // -------------------------------------------------------------------------

  async consumeHandoff(handoffId: string, newConversationId: string): Promise<WorkHandoff> {
    return this.handoffRepo.consume(handoffId, newConversationId);
  }

  // -------------------------------------------------------------------------
  // Queries
  // -------------------------------------------------------------------------

  async getHandoff(handoffId: string): Promise<WorkHandoff | null> {
    return this.handoffRepo.findById(handoffId);
  }

  async listHandoffs(projectId: string, filter?: { status?: HandoffStatus }): Promise<WorkHandoff[]> {
    return this.handoffRepo.findByProject(projectId, filter);
  }

  async findHandoffForConversation(conversationId: string): Promise<WorkHandoff | null> {
    return this.handoffRepo.findByConversation(conversationId);
  }

  // -------------------------------------------------------------------------
  // Private: auto-compaction
  // -------------------------------------------------------------------------

  private async _autoCompact(
    conversationId: string,
  ): Promise<{ handoffId?: string; error?: string }> {
    const conv = await this._req(conversationId);

    await this.convRepo.update(conversationId, {
      status: "compacting" as ConversationStatus,
    });

    try {
      const [touchedRequirements, touchedDecisions, touchedTasks] =
        await this._fetchTouched(conv);

      // Phase 3: inject real Change[] from history when AI compaction is implemented
      const recentChanges: import("@workspace/game-dev-core").Change[] = [];

      const compactionInput: CompactionInput = {
        conversation: conv,
        messages: [],            // Phase 3: AI integration layer injects messages
        touchedRequirements,
        touchedDecisions,
        touchedTasks,
        recentChanges,
      };

      const output = await this.compactor.compact(compactionInput);

      // Process proposed promotions
      const newPreservedIds: string[]        = [...conv.promotedEntityIds];
      const newPending:      PendingPromotion[] = [];

      for (const pp of output.proposedPromotions) {
        if (pp.riskLevel === "green") {
          const entityRef = await this._createPIEntity(
            { kind: pp.kind, riskLevel: "green", data: pp.data },
            conv.projectId,
          );
          newPreservedIds.push(entityRef.id);
        } else {
          const approvalReq = await this.store.approvals.createRequest({
            projectId:   conv.projectId,
            subjectId:   conversationId,
            subjectType: "change",
            title:       `Auto-compact: ${this._titleOf(pp.data)}`,
            description: pp.sourceReason,
            riskLevel:   pp.riskLevel === "yellow" ? "yellow" : "red",
            requestedBy: "context-continuity",
            status:      "pending",
          }).catch(() => null);

          newPending.push({
            kind:             pp.kind,
            riskLevel:        pp.riskLevel,
            data:             pp.data,
            sourceReason:     pp.sourceReason,
            requiresApproval: true,
            approvalRequestId: approvalReq?.id,
          });
        }
      }

      await this.convRepo.update(conversationId, { promotedEntityIds: newPreservedIds });
      const freshConv = await this._req(conversationId);

      // preservedEntityIds = confirmed PI only; pendingPromotions = pending governance
      const handoff = await this._buildHandoff(
        conversationId, freshConv, output, true, newPreservedIds, newPending,
      );

      await this.convRepo.update(conversationId, {
        status:   "handed_off",
        handoffId: handoff.id,
      });

      return { handoffId: handoff.id };
    } catch (err) {
      // Failed compaction must NOT destroy the conversation
      await this.convRepo.update(conversationId, { status: "handoff_pending" });
      return { error: err instanceof Error ? err.message : String(err) };
    }
  }

  // -------------------------------------------------------------------------
  // Private: handoff builder
  // -------------------------------------------------------------------------

  private async _buildHandoff(
    sourceConversationId: string,
    conv: Conversation,
    output: CompactionOutput,
    autoCompacted: boolean,
    preservedEntityIds: string[],
    pendingPromotions: PendingPromotion[],
  ): Promise<WorkHandoff> {
    const te = conv.touchedEntities;
    return this.handoffRepo.create({
      projectId:             conv.projectId,
      sourceConversationId,
      currentObjective:      output.currentObjective,
      workCompleted:         output.workCompleted,
      workRemaining:         output.workRemaining,
      importantContext:      output.importantContext,
      recommendedNextAction: output.recommendedNextAction,
      requirementIds: te.filter((e) => e.kind === "requirement").map((e) => e.id),
      decisionIds:    te.filter((e) => e.kind === "decision").map((e) => e.id),
      taskIds:        te.filter((e) => e.kind === "task").map((e) => e.id),
      workOrderIds:   conv.workOrderIds,
      changeIds:      [],
      touchedFiles:   [],
      testResults:    [],
      errors:         output.errors,
      openQuestions:  output.openQuestions,
      constraints:    output.constraints,
      // GUARDRAIL: preservedEntityIds = confirmed PI entities ONLY
      preservedEntityIds,
      // pendingPromotions = items pending governance approval (strictly separate)
      pendingPromotions,
      compactionSummary:  output.workCompleted.slice(0, 500),
      autoCompacted,
      status:             "ready",
    });
  }

  // -------------------------------------------------------------------------
  // Private: live PI entity fetching
  // -------------------------------------------------------------------------

  private async _fetchTouched(
    conv: Conversation,
  ): Promise<[Requirement[], Decision[], Task[]]> {
    const reqs:  Requirement[] = [];
    const decs:  Decision[]    = [];
    const tasks: Task[]        = [];
    for (const ref of conv.touchedEntities) {
      try {
        if (ref.kind === "requirement") {
          const r = await this.store.requirements.findById(ref.id);
          if (r) reqs.push(r);
        } else if (ref.kind === "decision") {
          const d = await this.store.decisions.findById(ref.id);
          if (d) decs.push(d);
        } else if (ref.kind === "task") {
          const t = await this.store.tasks.findById(ref.id);
          if (t) tasks.push(t);
        }
      } catch { /* best effort */ }
    }
    return [reqs, decs, tasks];
  }

  private async _fetchReqs(ids: string[]): Promise<Requirement[]> {
    const out: Requirement[] = [];
    for (const id of ids) {
      const r = await this.store.requirements.findById(id).catch(() => null);
      if (r) out.push(r);
    }
    return out;
  }

  private async _fetchDecs(ids: string[]): Promise<Decision[]> {
    const out: Decision[] = [];
    for (const id of ids) {
      const d = await this.store.decisions.findById(id).catch(() => null);
      if (d) out.push(d);
    }
    return out;
  }

  private async _fetchTasks(ids: string[]): Promise<Task[]> {
    const out: Task[] = [];
    for (const id of ids) {
      const t = await this.store.tasks.findById(id).catch(() => null);
      if (t) out.push(t);
    }
    return out;
  }

  // -------------------------------------------------------------------------
  // Private: PI entity creation (green-path promotions)
  // -------------------------------------------------------------------------

  private async _createPIEntity(input: PromotionInput, projectId: string): Promise<EntityRef> {
    switch (input.kind) {
      case "requirement": {
        const d = input.data as { title: string; description: string; affectedSystems?: string[] };
        const req = await this.store.requirements.create({
          projectId,
          title:             d.title,
          description:       d.description,
          type:              "functional",
          priority:          "medium",
          status:            "active",
          source:            "conversation",
          affectedSystems:   d.affectedSystems ?? [],
          relatedDecisions:  [],
          implementationRefs:[],
          tests:             [],
          evidence:          [],
        });
        return { kind: "requirement", id: req.id, label: req.title };
      }
      case "decision": {
        const d = input.data as { title: string; context?: string; rationale: string };
        const dec = await this.store.decisions.create({
          projectId,
          title:               d.title,
          context:             d.context ?? d.title,
          rationale:           d.rationale,
          category:            "architecture",
          riskLevel:           "low",
          status:              "accepted",
          source:              "conversation",
          affectedSystems:     [],
          relatedRequirements: [],
          supersedes:          [],
        });
        return { kind: "decision", id: dec.id, label: dec.title };
      }
      default:
        throw new Error(`Cannot promote kind '${input.kind}' to PI yet (Track D+).`);
    }
  }

  // -------------------------------------------------------------------------
  // Private: helpers
  // -------------------------------------------------------------------------

  private async _req(id: string): Promise<Conversation> {
    const c = await this.convRepo.findById(id);
    if (!c) throw new Error(`Conversation not found: ${id}`);
    return c;
  }

  private _titleOf(data: unknown): string {
    if (data && typeof data === "object" && "title" in data) return String((data as { title: unknown }).title);
    return "knowledge artifact";
  }
}
