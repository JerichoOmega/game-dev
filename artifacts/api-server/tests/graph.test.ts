/**
 * Phase 1 — Project Graph tests
 *
 * Verifies relationship storage, traversal, and impact analysis
 * using the in-memory store.
 */

import { describe, it, expect, beforeEach } from "vitest";
import type { ProjectIntelligenceStore } from "@workspace/game-dev-core";
import { makeStore, PROJECT_FIXTURE, REQUIREMENT_FIXTURE, DECISION_FIXTURE } from "./helpers.js";

describe("ProjectGraphRepository", () => {
  let store: ProjectIntelligenceStore;
  let projectId: string;
  let reqId: string;
  let decId: string;

  beforeEach(async () => {
    store = makeStore();
    const p = await store.projects.create(PROJECT_FIXTURE);
    projectId = p.id;
    const req = await store.requirements.create({ ...REQUIREMENT_FIXTURE, projectId });
    reqId = req.id;
    const dec = await store.decisions.create({ ...DECISION_FIXTURE, projectId });
    decId = dec.id;
  });

  it("adds and retrieves a relationship", async () => {
    const rel = await store.graph.addRelationship({
      projectId,
      from: { kind: "requirement", id: reqId },
      type: "references",
      to: { kind: "decision", id: decId },
      createdBy: "test",
    });
    expect(rel.id).toBeDefined();
    expect(rel.type).toBe("references");
  });

  it("retrieves all relationships for an entity", async () => {
    await store.graph.addRelationship({
      projectId,
      from: { kind: "requirement", id: reqId },
      type: "references",
      to: { kind: "decision", id: decId },
      createdBy: "test",
    });
    const rels = await store.graph.relationshipsFor({ kind: "requirement", id: reqId });
    expect(rels).toHaveLength(1);
  });

  it("removes a relationship", async () => {
    const rel = await store.graph.addRelationship({
      projectId,
      from: { kind: "requirement", id: reqId },
      type: "references",
      to: { kind: "decision", id: decId },
      createdBy: "test",
    });
    await store.graph.removeRelationship(rel.id);
    const rels = await store.graph.relationshipsFor({ kind: "requirement", id: reqId });
    expect(rels).toHaveLength(0);
  });

  it("returns inbound and outbound relationships separately", async () => {
    await store.graph.addRelationship({
      projectId,
      from: { kind: "requirement", id: reqId },
      type: "references",
      to: { kind: "decision", id: decId },
      createdBy: "test",
    });
    const outbound = await store.graph.outbound({ kind: "requirement", id: reqId });
    const inbound = await store.graph.inbound({ kind: "decision", id: decId });
    expect(outbound).toHaveLength(1);
    expect(inbound).toHaveLength(1);
  });

  it("executes a traversal query", async () => {
    await store.graph.addRelationship({
      projectId,
      from: { kind: "requirement", id: reqId },
      type: "references",
      to: { kind: "decision", id: decId },
      createdBy: "test",
    });
    const result = await store.graph.query({
      origin: { kind: "requirement", id: reqId },
      depth: 1,
    });
    expect(result.relationships).toHaveLength(1);
    expect(result.reachable.some((e) => e.id === decId)).toBe(true);
  });

  it("answers impactedBy query", async () => {
    await store.graph.addRelationship({
      projectId,
      from: { kind: "decision", id: decId },
      type: "affects",
      to: { kind: "requirement", id: reqId },
      createdBy: "test",
    });
    const impacted = await store.graph.impactedBy({ kind: "decision", id: decId });
    expect(impacted.some((e) => e.id === reqId)).toBe(true);
  });
});
