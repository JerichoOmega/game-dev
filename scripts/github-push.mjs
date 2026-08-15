/**
 * Push local commits to GitHub using the Git Data API
 * via @replit/connectors-sdk proxyFetch (OAuth token proxy).
 *
 * Usage: node scripts/github-push.mjs
 */

import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import pkg from "@replit/connectors-sdk";
const { ReplitConnectors } = pkg;
const rc = new ReplitConnectors();

const OWNER = "JerichoOmega";
const REPO  = "game-dev";
const BRANCH = "main";

const proxyFetch = await rc.createProxyFetch("github");

// ─── Git helpers ─────────────────────────────────────────────────────────────

function git(cmd) {
  return execSync(`git -C /home/runner/workspace ${cmd}`, { encoding: "utf8" }).trim();
}

// ─── API helpers ──────────────────────────────────────────────────────────────

async function api(method, path, body) {
  const url = `https://api.github.com/repos/${OWNER}/${REPO}${path}`;
  const res = await proxyFetch(url, {
    method,
    headers: { "Content-Type": "application/json", "Accept": "application/vnd.github+json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`GitHub ${method} ${path} → ${res.status}: ${text}`);
  return JSON.parse(text);
}

async function createBlob(content) {
  const r = await api("POST", "/git/blobs", {
    content: Buffer.from(content).toString("base64"),
    encoding: "base64",
  });
  return r.sha;
}

// ─── Main ─────────────────────────────────────────────────────────────────────

const headSha   = git("rev-parse HEAD");
const parentSha = git("rev-parse HEAD~1");
const commitMsg = git("log -1 --pretty=%B");

console.log(`HEAD:   ${headSha}`);
console.log(`parent: ${parentSha}`);

// Get current GitHub main branch SHA
const refData = await api("GET", `/git/refs/heads/${BRANCH}`);
const remoteSha = refData.object.sha;
console.log(`GitHub ${BRANCH}: ${remoteSha}`);

if (remoteSha !== parentSha) {
  console.warn(`⚠️  Remote ${remoteSha} != local parent ${parentSha}. Will push on top of remote.`);
}

// Get list of changed files (vs parent commit)
const changedRaw = git(`diff --name-status HEAD~1 HEAD`);
const lines = changedRaw.split("\n").filter(Boolean);

console.log(`\nChanged files (${lines.length}):`);
lines.forEach((l) => console.log(" ", l));

const treeItems = [];

for (const line of lines) {
  const [status, ...parts] = line.split("\t");
  const filePath = parts[parts.length - 1];

  if (status === "D") {
    // Deleted file — include with null sha
    treeItems.push({ path: filePath, mode: "100644", type: "blob", sha: null });
    continue;
  }

  // Read file content
  let content;
  try {
    content = readFileSync(`/home/runner/workspace/${filePath}`);
  } catch {
    console.warn(`  Skipping unreadable file: ${filePath}`);
    continue;
  }

  const blobSha = await createBlob(content);
  treeItems.push({ path: filePath, mode: "100644", type: "blob", sha: blobSha });
  console.log(`  blob ${blobSha.slice(0, 8)}  ${filePath}`);
}

// Create tree
const treeRes = await api("POST", "/git/trees", {
  base_tree: remoteSha,
  tree: treeItems,
});
console.log(`\nTree: ${treeRes.sha}`);

// Create commit
const commitRes = await api("POST", "/git/commits", {
  message: commitMsg,
  tree:    treeRes.sha,
  parents: [remoteSha],
});
console.log(`Commit: ${commitRes.sha}`);

// Update ref
await api("PATCH", `/git/refs/heads/${BRANCH}`, {
  sha:   commitRes.sha,
  force: false,
});
console.log(`\n✅ Pushed to github.com/${OWNER}/${REPO}/tree/${BRANCH}`);
console.log(`   Commit SHA: ${commitRes.sha}`);
