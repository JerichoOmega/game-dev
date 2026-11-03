/**
 * Concrete ProjectIntelligence service.
 *
 * Composes the underlying repositories to answer high-level queries about
 * a project's state. Does NOT own data; it aggregates from repositories.
 *
 * This is a Phase 1 implementation: all analysis is graph-derived and
 * deterministic. Phase 6 will add AI-assisted inference on top.
 */

import type {
  ProjectIntelligence,
  ProjectHealthSummary,
  ProjectOverview,
  ProjectWorkQueue,
  ProjectWorkQueueAgentRun,
  SystemSummary,
  AgentContext,
  ChangeImpactQuery,
  ChangeImpactResult,
  TimelineEntry,
  AgentRun,
  ApprovalRequest,
  ProjectIntelligenceStore,
  EntityRef,
  RelationshipType,
  ConversationRestorationContext,
} from "@workspace/game-dev-core";
import { now } from "@workspace/game-dev-core";

export class ProjectIntelligenceService implements ProjectIntelligence {
  constructor(private readonly store: ProjectIntelligenceStore) {}

  async healthSummary(projectId: string): Promise<ProjectHealthSummary> {
    const [reqs, decisions, tasks, approvals, agentRuns, evidence] = await Promise.all([
      this.store.requirements.findByProject(projectId),
      this.store.decisions.findByProject(projectId),
      this.store.tasks.findByProject(projectId),
      this.store.approvals.pendingForProject(projectId),
      this.projectAgentRuns(projectId),
      this.store.evidence.findByProject(projectId),
    ]);

    const active = reqs.filter((r) => r.status === "active");
    const implemented = reqs.filter((r) => r.status === "implemented");
    const verified = reqs.filter((r) => r.status === "verified");
    const openTasks = tasks.filter((t) => t.status !== "done" && t.status !== "cancelled");
    const blockedTasks = tasks.filter((t) => t.status === "blocked");
    const activeRuns = agentRuns.filter((r) => r.status === "running" || r.status === "queued");

    // Last activity from history
    const timeline = await this.store.history.timeline(projectId, undefined, 1);
    const lastActivityAt = timeline[0]?.occurredAt;

    // Recent evidence (last 30 days)
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const recentEvidence = evidence.filter((e) => e.createdAt >= thirtyDaysAgo);

    return {
      projectId,
      activeRequirements: active.length,
      implementedRequirements: implemented.length,
      verifiedRequirements: verified.length,
      openDecisions: decisions.filter((d) => d.status === "proposed").length,
      openTasks: openTasks.length,
      blockedTasks: blockedTasks.length,
      pendingApprovals: approvals.length,
      activeAgentRuns: activeRuns.length,
      recentEvidenceCount: recentEvidence.length,
      lastActivityAt,
    };
  }

  async overview(projectId: string): Promise<ProjectOverview> {
    const project = await this.store.projects.findById(projectId);
    if (!project) throw new Error(`Project not found: ${projectId}`);

    const [requirements, tasks, decisions, health, recentChanges] = await Promise.all([
      this.store.requirements.findByProject(projectId),
      this.store.tasks.findByProject(projectId),
      this.store.decisions.findByProject(projectId),
      this.healthSummary(projectId),
      this.store.history.timeline(projectId, undefined, 8),
    ]);

    const coreLoopRequirement = requirements.find((requirement) =>
      requirement.source === "genesis:core_loop",
    );
    const playerPromiseRequirement = requirements.find((requirement) =>
      requirement.source === "genesis:player_promise",
    );
    const genre =
      coreLoopRequirement?.affectedSystems[0] ??
      requirements.find((requirement) => requirement.affectedSystems.length > 0)?.affectedSystems[0];

    const activeTasks = sortTasks(
      tasks.filter((task) => task.status !== "done" && task.status !== "cancelled"),
    );
    const blockers = activeTasks.filter((task) => task.status === "blocked");
    const importantDecisions = decisions
      .filter((decision) => decision.status === "accepted" || decision.status === "proposed")
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 8);

    return {
      project,
      identity: {
        ...(genre ? { genre } : {}),
        ...(playerPromiseRequirement?.description
          ? { playerPromise: playerPromiseRequirement.description }
          : {}),
        ...(coreLoopRequirement?.description
          ? { coreLoop: coreLoopRequirement.description }
          : {}),
      },
      development: {
        phase: deriveDevelopmentPhase(project.status, requirements, tasks, health),
        ...(activeTasks[0]?.title ? { currentMilestone: activeTasks[0].title } : {}),
        roadmap: sortTasks(tasks).slice(0, 12),
      },
      activeTasks,
      blockers,
      health,
      recentChanges,
      importantDecisions,
    };
  }

  async workQueue(projectId: string): Promise<ProjectWorkQueue> {
    const [project, decisions, tasks, pendingApprovals, workOrders, agentRuns] = await Promise.all([
      this.store.projects.findById(projectId),
      this.store.decisions.findByProject(projectId),
      this.store.tasks.findByProject(projectId),
      this.store.approvals.pendingForProject(projectId),
      this.store.workOrders.findByProject(projectId),
      this.projectAgentRuns(projectId),
    ]);
    if (!project) throw new Error(`Project not found: ${projectId}`);

    const unresolvedDecisions = decisions
      .filter((decision) => decision.status === "proposed")
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const blockedTasks = sortTasks(tasks.filter((task) => task.status === "blocked"));
    const warnings = [
      ...(project.status === "on_hold"
        ? [{
            id: `project:${projectId}:on_hold`,
            severity: "yellow" as const,
            title: "Project is on hold",
            description: "The persisted project status is on hold.",
            entityKind: "project",
            entityId: projectId,
          }]
        : []),
      ...unresolvedDecisions
        .filter((decision) => decision.riskLevel === "high" || decision.riskLevel === "critical")
        .map((decision) => ({
          id: `decision:${decision.id}:high-risk`,
          severity: "red" as const,
          title: "High-risk decision is unresolved",
          description: decision.title,
          entityKind: "decision",
          entityId: decision.id,
        })),
      ...blockedTasks
        .filter((task) => task.priority === "critical" || task.priority === "high")
        .map((task) => ({
          id: `task:${task.id}:blocked`,
          severity: task.priority === "critical" ? "red" as const : "yellow" as const,
          title: task.priority === "critical" ? "Critical task is blocked" : "High-priority task is blocked",
          description: task.title,
          entityKind: "task",
          entityId: task.id,
        })),
      ...agentRuns
        .filter((run) => run.status === "failed")
        .map((run) => ({
          id: `agent-run:${run.id}:failed`,
          severity: "red" as const,
          title: "Agent work failed",
          description: run.error || run.taskTitle || "A persisted agent run failed.",
          entityKind: "agent_run",
          entityId: run.id,
        })),
    ].sort((a, b) =>
      (a.severity === "red" ? 0 : 1) - (b.severity === "red" ? 0 : 1) ||
      a.title.localeCompare(b.title),
    );

    return {
      projectId,
      pendingApprovals: pendingApprovals.sort((a, b) =>
        (a.riskLevel === "red" ? 0 : a.riskLevel === "yellow" ? 1 : 2) -
          (b.riskLevel === "red" ? 0 : b.riskLevel === "yellow" ? 1 : 2) ||
        b.createdAt.localeCompare(a.createdAt),
      ),
      unresolvedDecisions,
      blockedTasks,
      warnings,
      agentRuns,
      queuedWorkOrders: workOrders
        .filter((order) => order.status === "approved" && !order.agentRunId)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
      awaitingApprovalWorkOrders: workOrders
        .filter((order) => order.status === "pending_approval")
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    };
  }

  async systemSummaries(projectId: string): Promise<SystemSummary[]> {
    const [reqs, tasks] = await Promise.all([
      this.store.requirements.findByProject(projectId),
      this.store.tasks.findByProject(projectId),
    ]);

    const systemMap = new Map<string, {
      reqCount: number;
      hasUnverified: boolean;
    }>();

    for (const req of reqs) {
      if (req.status === "deprecated" || req.status === "rejected") continue;
      for (const sys of req.affectedSystems) {
        const entry = systemMap.get(sys) ?? { reqCount: 0, hasUnverified: false };
        entry.reqCount++;
        if (req.status !== "verified") entry.hasUnverified = true;
        systemMap.set(sys, entry);
      }
    }

    const results: SystemSummary[] = [];
    for (const [slug, data] of systemMap.entries()) {
      const [decisions, sysRefs] = await Promise.all([
        this.store.decisions.findBySystem(slug),
        Promise.resolve(tasks.filter(
          (t) => t.targets.some((target: EntityRef) => target.id === slug),
        )),
      ]);

      results.push({
        slug,
        displayName: slug.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase()),
        requirementCount: data.reqCount,
        decisionCount: decisions.length,
        openTaskCount: sysRefs.filter((t) => t.status !== "done" && t.status !== "cancelled").length,
        hasUnverifiedRequirements: data.hasUnverified,
      });
    }

    return results.sort((a, b) => b.requirementCount - a.requirementCount);
  }

  async buildAgentContext(
    projectId: string,
    workOrderId: string,
    options?: { conversationId?: string; handoffId?: string },
  ): Promise<AgentContext> {
    const [project, workOrder] = await Promise.all([
      this.store.projects.findById(projectId),
      this.store.workOrders.findById(workOrderId),
    ]);

    if (!project) throw new Error(`Project not found: ${projectId}`);
    if (!workOrder) throw new Error(`WorkOrder not found: ${workOrderId}`);

    const [reqs, decisions, activeOrders, pendingApprovals, timeline] = await Promise.all([
      this.store.requirements.findByProject(projectId),
      this.store.decisions.findByProject(projectId),
      this.store.workOrders.findByProject(projectId, { status: "approved" }),
      this.store.approvals.pendingForProject(projectId),
      this.store.history.timeline(projectId, undefined, 20),
    ]);

    return {
      project,
      relevantRequirements: reqs.filter((r) => r.status === "active" || r.status === "implemented"),
      relevantDecisions: decisions.filter((d) => d.status === "accepted"),
      activeWorkOrders: activeOrders,
      pendingApprovals,
      recentActivity: timeline,
      writeableEntities: workOrder.writeScope,
      // Phase 2 fields — populated when conversation/handoff context is present
      ...(options?.conversationId ? { conversationId: options.conversationId } : {}),
      // handoffContext populated by ContextContinuityService in Track C
    };
  }

  /**
   * Build a live restoration context from a WorkHandoff.
   * Full implementation in Track C (ContextContinuityService).
   * This stub satisfies the ProjectIntelligence interface contract.
   */
  async buildRestorationContext(_handoffId: string): Promise<ConversationRestorationContext> {
    throw new Error(
      "buildRestorationContext — implemented in Track C (Phase 2 ContextContinuityService)",
    );
  }

  async analyzeChangeImpact(query: ChangeImpactQuery): Promise<ChangeImpactResult> {
    // Phase 1: graph-derived only. No AI inference.
    const graphResult = await this.store.graph.query({
      origin: query.subject,
      depth: 3,
    });

    type RelType = typeof graphResult.relationships[number];

    const affectedEntities = graphResult.relationships.map((rel: RelType) => {
      const isFromOrigin =
        rel.from.id === query.subject.id && rel.from.kind === query.subject.kind;
      const entity = isFromOrigin ? rel.to : rel.from;
      return {
        entity,
        relationship: rel.type as RelationshipType,
        riskDescription: describeRisk(rel.type as RelationshipType, entity),
      };
    });

    // Deduplicate by entity
    const seen = new Set<string>();
    const unique = affectedEntities.filter(({ entity }) => {
      const k = `${entity.kind}:${entity.id}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });

    const overallRisk =
      unique.length === 0 ? "low"
      : unique.length < 3 ? "medium"
      : "high";

    return {
      subject: query.subject,
      proposedChange: query.proposedChange,
      affectedEntities: unique,
      overallRiskLevel: overallRisk as "low" | "medium" | "high" | "unknown",
      recommendsManualReview: unique.length > 2,
      analyzedAt: now(),
    };
  }

  async timeline(projectId: string, since?: string, limit = 50): Promise<TimelineEntry[]> {
    return this.store.history.timeline(projectId, since, limit);
  }

  async activeAgentRuns(projectId: string): Promise<AgentRun[]> {
    return (await this.projectAgentRuns(projectId))
      .filter((run) => run.status === "running" || run.status === "queued");
  }

  async pendingApprovals(projectId: string): Promise<ApprovalRequest[]> {
    return this.store.approvals.pendingForProject(projectId);
  }

  private async projectAgentRuns(projectId: string): Promise<ProjectWorkQueueAgentRun[]> {
    const workOrders = await this.store.workOrders.findByProject(projectId);
    const runsByOrder = await Promise.all(
      workOrders.map(async (workOrder) => ({
        workOrder,
        runs: await this.store.agents.runsForWorkOrder(workOrder.id),
      })),
    );
    const allRuns = runsByOrder.flatMap(({ workOrder, runs }) =>
      runs.map((run) => ({ run, taskTitle: workOrder.title })),
    );
    const agentIds = [...new Set(allRuns.map(({ run }) => run.agentId))];
    const agents = await Promise.all(agentIds.map((agentId) => this.store.agents.findAgent(agentId)));
    const rolesById = new Map(
      agents.filter((agent) => agent !== null).map((agent) => [agent.id, agent.role]),
    );

    return allRuns
      .map(({ run, taskTitle }) => ({
        ...run,
        taskTitle,
        ...(rolesById.get(run.agentId) ? { agentRole: rolesById.get(run.agentId)! } : {}),
      }))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
}

function sortTasks<T extends { priority: string; updatedAt: string }>(tasks: T[]): T[] {
  const priorityRank: Record<string, number> = {
    critical: 0,
    high: 1,
    medium: 2,
    low: 3,
  };
  return [...tasks].sort(
    (a, b) =>
      (priorityRank[a.priority] ?? 4) - (priorityRank[b.priority] ?? 4) ||
      b.updatedAt.localeCompare(a.updatedAt),
  );
}

function deriveDevelopmentPhase(
  projectStatus: string,
  requirements: Array<{ status: string }>,
  tasks: Array<{ status: string }>,
  health: ProjectHealthSummary,
): string {
  if (projectStatus === "completed") return "Complete";
  if (projectStatus === "on_hold") return "On hold";
  if (projectStatus === "archived" || projectStatus === "cancelled") return "Closed";
  if (requirements.length === 0) return "Discovery";
  if (health.blockedTasks > 0) return "Blocked";
  if (tasks.some((task) => task.status === "in_progress" || task.status === "review")) {
    return "Active build";
  }
  if (health.implementedRequirements > 0) return "Implementation";
  return "Planning & prototyping";
}

function describeRisk(type: RelationshipType, entity: EntityRef): string {
  const descriptions: Record<RelationshipType, string> = {
    implements: `${entity.kind} ${entity.id} implements this entity — changes may break the implementation contract.`,
    depends_on: `${entity.kind} ${entity.id} depends on this entity — changes may break the dependency.`,
    affects: `This change directly affects ${entity.kind} ${entity.id}.`,
    contradicts: `${entity.kind} ${entity.id} contradicts this entity — review for consistency.`,
    references: `${entity.kind} ${entity.id} references this entity — documentation may need updating.`,
    tested_by: `${entity.kind} ${entity.id} tests this entity — tests may need updating.`,
    documented_by: `${entity.kind} ${entity.id} documents this entity — documentation will become stale.`,
    generated_by: `${entity.kind} ${entity.id} was generated from this entity — regeneration may be needed.`,
    approved_by: `${entity.kind} ${entity.id} approved this entity — approval scope should be reviewed.`,
    changed_by: `${entity.kind} ${entity.id} previously changed this entity — history is relevant.`,
    supersedes: `This entity supersedes ${entity.kind} ${entity.id} — the supersession chain is affected.`,
    validates: `${entity.kind} ${entity.id} validates this entity — validation evidence may be invalidated.`,
    blocked_by: `${entity.kind} ${entity.id} blocks this entity — unblocking may cascade.`,
    part_of: `${entity.kind} ${entity.id} is part of a larger entity — the parent context is affected.`,
  };
  return descriptions[type] ?? `Related ${entity.kind}: ${entity.id}`;
}
