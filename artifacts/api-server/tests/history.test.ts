/**
 * Phase 1 — History & provenance tests
 *
 * Verifies the append-only history log, commit records, and timeline view.
 */

import { describe, it, expect, beforeEach } from "vitest";
import type { ProjectIntelligenceStore } from "@workspace/game-dev-core";
import { makeStore, PROJECT_FIXTURE, REQUIREMENT_FIXTURE } from "./helpers.js";

describe("HistoryRepository", () => {
  let store: ProjectIntelligenceStore;
  let projectId: string;
  let reqId: string;

  beforeEach(async () => {
    store = makeStore();
    const p = await store.projects.create(PROJECT_FIXTURE);
    projectId = p.id;
    const req = await store.requirements.create({ ...REQUIREMENT_FIXTURE, projectId });
    reqId = req.id;
  });

  it("records a change", async () => {
    const change = await store.history.recordChange({
      projectId,
      category: "requirement_added",
      subject: { kind: "requirement", id: reqId },
      summary: "REQ added: player can swim",
      initiatedBy: "user:alice",
    });
    expect(change.id).toBeDefined();
    expect(change.occurredAt).toBeDefined();
    expect(change.category).toBe("requirement_added");
  });

  it("returns changes for project newest first", async () => {
    await store.history.recordChange({
      projectId,
      category: "requirement_added",
      subject: { kind: "requirement", id: reqId },
      summary: "First change",
      initiatedBy: "user:alice",
    });
    await store.history.recordChange({
      projectId,
      category: "requirement_modified",
      subject: { kind: "requirement", id: reqId },
      summary: "Second change",
      initiatedBy: "user:alice",
    });
    const changes = await store.history.changesForProject(projectId);
    expect(changes).toHaveLength(2);
    // Newest first
    expect(changes[0]!.summary).toBe("Second change");
  });

  it("returns changes for a specific entity", async () => {
    await store.history.recordChange({
      projectId,
      category: "requirement_added",
      subject: { kind: "requirement", id: reqId },
      summary: "REQ change",
      initiatedBy: "user:alice",
    });
    await store.history.recordChange({
      projectId,
      category: "decision_added",
      subject: { kind: "decision", id: "DEC-0001" },
      summary: "DEC change",
      initiatedBy: "user:alice",
    });
    const reqChanges = await store.history.changesForEntity({ kind: "requirement", id: reqId });
    expect(reqChanges).toHaveLength(1);
    expect(reqChanges[0]!.category).toBe("requirement_added");
  });

  it("records and finds a commit", async () => {
    const commit = await store.history.recordCommit({
      projectId,
      sha: "abc123def456abc123def456abc123def456abc1",
      message: "feat: implement swimming mechanic",
      author: "alice@game.dev",
      branch: "main",
      changeIds: [],
      touchedEntities: [{ kind: "requirement", id: reqId }],
      committedAt: new Date().toISOString(),
      source: "human",
    });
    expect(commit.id).toBeDefined();
    const found = await store.history.findCommit(projectId, "abc123");
    expect(found).not.toBeNull();
    expect(found!.sha).toBe(commit.sha);
  });

  it("produces a merged timeline view", async () => {
    await store.history.recordChange({
      projectId,
      category: "requirement_added",
      subject: { kind: "requirement", id: reqId },
      summary: "REQ added",
      initiatedBy: "user:alice",
    });
    await store.history.recordCommit({
      projectId,
      sha: "deadbeef00000000000000000000000000000000",
      message: "initial commit",
      author: "alice@game.dev",
      branch: "main",
      changeIds: [],
      touchedEntities: [],
      committedAt: new Date().toISOString(),
      source: "human",
    });
    const timeline = await store.history.timeline(projectId);
    expect(timeline.length).toBe(2);
    // Entries are sorted newest first
    const types = timeline.map((e) => e.type);
    expect(types).toContain("change");
    expect(types).toContain("commit");
  });

  it("filters timeline by 'since' date", async () => {
    await store.history.recordChange({
      projectId,
      category: "requirement_added",
      subject: { kind: "requirement", id: reqId },
      summary: "Change before cutoff",
      initiatedBy: "user:alice",
    });
    const cutoff = new Date().toISOString();
    await new Promise((r) => setTimeout(r, 5)); // tiny gap
    await store.history.recordChange({
      projectId,
      category: "requirement_modified",
      subject: { kind: "requirement", id: reqId },
      summary: "Change after cutoff",
      initiatedBy: "user:alice",
    });
    const filtered = await store.history.timeline(projectId, cutoff);
    expect(filtered.length).toBe(1);
    expect(filtered[0]!.summary).toBe("Change after cutoff");
  });
});
