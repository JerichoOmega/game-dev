import type { Change, Commit, TimelineEntry, EntityRef, HistoryRepository } from "@workspace/game-dev-core";
import { generateId, now } from "@workspace/game-dev-core";

export class InMemoryHistoryRepository implements HistoryRepository {
  private changes: Change[] = [];
  private commits: Commit[] = [];

  async recordChange(data: Omit<Change, "id" | "occurredAt">): Promise<Change> {
    const change: Change = { ...data, id: generateId("chg"), occurredAt: now() };
    this.changes.push(change);
    return change;
  }

  async recordCommit(data: Omit<Commit, "id">): Promise<Commit> {
    const commit: Commit = { ...data, id: generateId("cmt") };
    this.commits.push(commit);
    return commit;
  }

  async changesForProject(projectId: string, limit = 100): Promise<Change[]> {
    return this.changes
      .filter((c) => c.projectId === projectId)
      .slice(-limit)
      .reverse();
  }

  async changesForEntity(entity: EntityRef, limit = 100): Promise<Change[]> {
    return this.changes
      .filter((c) => c.subject.id === entity.id && c.subject.kind === entity.kind)
      .slice(-limit)
      .reverse();
  }

  async timeline(projectId: string, since?: string, limit = 50): Promise<TimelineEntry[]> {
    const sinceDate = since ? new Date(since) : new Date(0);
    const entries: TimelineEntry[] = [
      ...this.changes
        .filter((c) => c.projectId === projectId && new Date(c.occurredAt) > sinceDate)
        .map((c): TimelineEntry => ({
          type: "change",
          id: c.id,
          summary: c.summary,
          actor: c.initiatedBy,
          occurredAt: c.occurredAt,
          entityKind: c.subject.kind,
          entityId: c.subject.id,
        })),
      ...this.commits
        .filter((c) => c.projectId === projectId && new Date(c.committedAt) > sinceDate)
        .map((c): TimelineEntry => ({
          type: "commit",
          id: c.id,
          summary: c.message,
          actor: c.author,
          occurredAt: c.committedAt,
        })),
    ];
    return entries
      .sort((a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime())
      .slice(0, limit);
  }

  async findCommit(projectId: string, shaPrefix: string): Promise<Commit | null> {
    return this.commits.find((c) => c.projectId === projectId && c.sha.startsWith(shaPrefix)) ?? null;
  }
}
