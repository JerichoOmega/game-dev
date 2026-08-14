/**
 * Game Bible Generator — Phase 1 (template-based, no AI)
 *
 * Generates Markdown sections from Project Intelligence data.
 * This is a deterministic projection from structured data; no LLM is involved.
 * Phase 2+ may layer AI-enhanced prose generation on top.
 */

import type {
  Project, Requirement, Decision, GameBibleSection, GameBibleSectionType,
} from "@workspace/game-dev-core";
import { now } from "@workspace/game-dev-core";

function heading(level: number, text: string): string {
  return `${"#".repeat(level)} ${text}\n`;
}

function table(headers: string[], rows: string[][]): string {
  const header = `| ${headers.join(" | ")} |`;
  const sep = `| ${headers.map(() => "---").join(" | ")} |`;
  const body = rows.map((r) => `| ${r.join(" | ")} |`).join("\n");
  return `${header}\n${sep}\n${body}\n`;
}

function badge(status: string): string {
  const map: Record<string, string> = {
    active: "🟢", draft: "🟡", implemented: "🔵", verified: "✅",
    deprecated: "⬛", rejected: "❌", accepted: "✅", proposed: "🟡",
    superseded: "⬛",
  };
  return `${map[status] ?? "⬜"} ${status}`;
}

// ---------------------------------------------------------------------------
// Vision section
// ---------------------------------------------------------------------------

export function generateVision(project: Project): GameBibleSection {
  const content = [
    heading(1, project.name),
    `> ${project.description}`,
    "",
    heading(2, "Project Status"),
    table(
      ["Field", "Value"],
      [
        ["Name", project.name],
        ["Status", badge(project.status)],
        ["Engine", project.engine],
        ["Visibility", project.visibility],
        ...(project.repositoryUrl ? [["Repository", project.repositoryUrl]] : []),
        ["Last Updated", project.updatedAt],
      ],
    ),
  ].join("\n");

  return makeSection("vision", project.id, "Vision", content, [project.id]);
}

// ---------------------------------------------------------------------------
// Requirements section
// ---------------------------------------------------------------------------

export function generateRequirements(project: Project, requirements: Requirement[]): GameBibleSection {
  const active = requirements.filter((r) => r.status !== "deprecated" && r.status !== "rejected");

  const rows = active.map((r) => [
    r.id,
    r.title,
    badge(r.status),
    r.priority,
    r.type,
    r.affectedSystems.join(", ") || "—",
  ]);

  const content = [
    heading(1, "Requirements"),
    `**${active.length}** active requirements across ${project.name}.`,
    "",
    active.length > 0
      ? table(["ID", "Title", "Status", "Priority", "Type", "Affected Systems"], rows)
      : "_No active requirements yet._",
    "",
    ...active.map((r) =>
      [
        heading(2, `${r.id} — ${r.title}`),
        `**Status:** ${badge(r.status)}  **Priority:** ${r.priority}  **Type:** ${r.type}`,
        "",
        r.description,
        "",
        r.affectedSystems.length > 0 ? `**Affected Systems:** ${r.affectedSystems.join(", ")}` : "",
        r.relatedDecisions.length > 0 ? `**Related Decisions:** ${r.relatedDecisions.join(", ")}` : "",
        r.source ? `**Source:** ${r.source}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
    ),
  ].join("\n");

  return makeSection("requirements", project.id, "Requirements", content, active.map((r) => r.id));
}

// ---------------------------------------------------------------------------
// Decisions section
// ---------------------------------------------------------------------------

export function generateDecisions(project: Project, decisions: Decision[]): GameBibleSection {
  const active = decisions.filter((d) => d.status === "accepted" || d.status === "proposed");

  const rows = active.map((d) => [
    d.id,
    d.title,
    badge(d.status),
    d.category,
    d.riskLevel,
    d.affectedSystems.join(", ") || "—",
  ]);

  const content = [
    heading(1, "Decisions"),
    `**${active.length}** active decisions recorded for ${project.name}.`,
    "",
    active.length > 0
      ? table(["ID", "Title", "Status", "Category", "Risk", "Affected Systems"], rows)
      : "_No decisions recorded yet._",
    "",
    ...active.map((d) =>
      [
        heading(2, `${d.id} — ${d.title}`),
        `**Status:** ${badge(d.status)}  **Category:** ${d.category}  **Risk:** ${d.riskLevel}`,
        "",
        heading(3, "Context"),
        d.context,
        "",
        heading(3, "Rationale"),
        d.rationale,
        d.consequences ? `\n**Consequences:** ${d.consequences}` : "",
        d.alternatives && d.alternatives.length > 0
          ? `\n**Alternatives considered:**\n${d.alternatives.map((a) => `- ${a}`).join("\n")}`
          : "",
        d.supersedes.length > 0 ? `\n**Supersedes:** ${d.supersedes.join(", ")}` : "",
        d.source ? `\n**Source:** ${d.source}` : "",
      ]
        .filter((s) => s !== "")
        .join("\n"),
    ),
  ].join("\n");

  return makeSection("decisions", project.id, "Decisions", content, active.map((d) => d.id));
}

// ---------------------------------------------------------------------------
// Development Status section
// ---------------------------------------------------------------------------

export function generateDevelopmentStatus(
  project: Project,
  reqCount: number,
  implementedCount: number,
  verifiedCount: number,
  openTaskCount: number,
): GameBibleSection {
  const pct = reqCount > 0 ? Math.round((implementedCount / reqCount) * 100) : 0;
  const bar = "█".repeat(Math.round(pct / 10)) + "░".repeat(10 - Math.round(pct / 10));

  const content = [
    heading(1, "Development Status"),
    `**Project:** ${project.name}  **Engine:** ${project.engine}  **Status:** ${badge(project.status)}`,
    "",
    heading(2, "Implementation Progress"),
    `\`${bar}\` ${pct}%`,
    "",
    table(
      ["Metric", "Count"],
      [
        ["Total requirements", String(reqCount)],
        ["Implemented", String(implementedCount)],
        ["Verified", String(verifiedCount)],
        ["Open tasks", String(openTaskCount)],
      ],
    ),
    "",
    `_Game Bible generated at ${now()}_`,
  ].join("\n");

  return makeSection("development_status", project.id, "Development Status", content, [project.id]);
}

// ---------------------------------------------------------------------------
// Systems section (derived from requirement affectedSystems)
// ---------------------------------------------------------------------------

export function generateSystems(project: Project, requirements: Requirement[]): GameBibleSection {
  const systemMap = new Map<string, number>();
  for (const r of requirements) {
    if (r.status === "deprecated" || r.status === "rejected") continue;
    for (const sys of r.affectedSystems) {
      systemMap.set(sys, (systemMap.get(sys) ?? 0) + 1);
    }
  }

  const rows = [...systemMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([sys, count]) => [sys, String(count)]);

  const content = [
    heading(1, "Systems"),
    `Derived from requirement coverage across ${project.name}.`,
    "",
    rows.length > 0
      ? table(["System", "Active Requirements"], rows)
      : "_No systems identified yet. Add requirements with affectedSystems set._",
  ].join("\n");

  return makeSection("systems", project.id, "Systems", content, []);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeSection(
  type: GameBibleSectionType,
  projectId: string,
  title: string,
  content: string,
  sourceEntityIds: string[],
): GameBibleSection {
  return {
    type,
    projectId,
    title,
    content,
    sourceEntityIds,
    generatedAt: now(),
    generatedBy: "game-bible-generator-v1",
    stale: false,
  };
}
