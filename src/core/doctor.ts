/**
 * Prerequisite checks for turnbell. `checkAll()` inspects the host for the Node
 * runtime, the current platform's required binaries, and any installed agent
 * adapters, returning one {@link Check} per prerequisite with a copy-paste
 * `fix` where one exists.
 *
 * It must be safe to call unconditionally on any machine — including a bare one
 * missing everything — so it never spawns a shell, never evals, and swallows a
 * throwing adapter probe rather than crashing.
 */

import { homedir } from "node:os";

import type { AdapterDeps } from "../adapters/types.ts";
import type { Platform } from "../platform/index.ts";

/** One prerequisite's result. */
export interface Check {
  /** Stable identifier (binary name, `node`, or an adapter id). */
  key: string;
  /** Human-readable label. */
  label: string;
  /** Whether the prerequisite is satisfied. */
  ok: boolean;
  /** True when a failure blocks turnbell; optional/informational checks are false. */
  required: boolean;
  /** Present/missing detail (includes the resolved path when found). */
  detail: string;
  /** Copy-paste fix command, or `null` when there is nothing to run. */
  fix: string | null;
  /** True for a coding agent: not having one installed is never a fault. */
  isAgent?: boolean;
}

/**
 * Minimal structural type an agent adapter satisfies so the doctor can probe
 * it. Owned here (not imported from `adapters/`) so this compiles before the
 * adapter registry exists; the real `Adapter` structurally satisfies it.
 */
export interface DetectableAgent {
  id: string;
  title: string;
  detect(deps: AdapterDeps): Promise<{ installed: boolean; degraded?: string }>;
}

/** Minimum supported Node.js major version. */
const MIN_NODE_MAJOR = 20;
const NODE_KEY = "node";
const NODE_LABEL = "Node.js";
const NODE_FIX = `upgrade Node to >= ${MIN_NODE_MAJOR}`;

const BETA_NOTES: Partial<Record<Platform["id"], string>> = {
  linux: "Linux support is beta — engines are mock-tested, not yet live-verified.",
  win32: "Windows support is beta — engines are mock-tested, not yet live-verified.",
};

/** Strip a single leading `v` from a version string; the one source of truth. */
function stripVersionPrefix(version: string): string {
  return version.startsWith("v") ? version.slice(1) : version;
}

/** Parse the major version from a semver-ish string, or `null` if unparseable. */
function parseMajor(version: string): number | null {
  const major = Number.parseInt(stripVersionPrefix(version).split(".")[0] ?? "", 10);
  return Number.isNaN(major) ? null : major;
}

function checkNode(nodeVersion: string): Check {
  const major = parseMajor(nodeVersion);
  const ok = major !== null && major >= MIN_NODE_MAJOR;
  const version = `v${stripVersionPrefix(nodeVersion)}`;
  const detail = ok
    ? `${version} (>= ${MIN_NODE_MAJOR} required)`
    : `${version} is too old (>= ${MIN_NODE_MAJOR} required)`;
  return {
    key: NODE_KEY,
    label: NODE_LABEL,
    ok,
    required: true,
    detail,
    fix: ok ? null : NODE_FIX,
  };
}

function checkBinaries(
  platform: Platform,
  which: (bin: string) => string | null,
): Check[] {
  const betaNote = BETA_NOTES[platform.id];
  return platform.requiredBinaries.map((entry) => {
    const resolved = which(entry.name);
    const ok = resolved !== null;
    let detail = ok ? `found at ${resolved}` : "not found on PATH";
    if (betaNote !== undefined) {
      detail = `${detail} — ${betaNote}`;
    }
    return {
      key: entry.name,
      label: entry.name,
      ok,
      required: entry.optional !== true,
      detail,
      fix: entry.fix,
    };
  });
}

async function checkAdapter(
  agent: DetectableAgent,
  deps: AdapterDeps,
): Promise<Check> {
  let ok = false;
  let detail = "not installed";
  try {
    const result = await agent.detect(deps);
    ok = result.installed;
    if (result.installed) {
      detail =
        result.degraded === undefined
          ? "installed"
          : `installed (degraded: ${result.degraded})`;
    }
  } catch {
    // A throwing probe must never crash the doctor — treat as not installed.
    detail = "not installed (detection failed)";
  }
  return {
    key: agent.id,
    label: agent.title,
    ok,
    required: false,
    detail,
    fix: null,
    isAgent: true,
  };
}

/** Run every prerequisite check. Never throws. */
export async function checkAll(deps: {
  which(bin: string): string | null;
  platform: Platform;
  adapters?: DetectableAgent[];
  nodeVersion?: string;
  /** User home for adapter detection; defaults to the real home dir. */
  home?: string;
}): Promise<Check[]> {
  const nodeVersion = deps.nodeVersion ?? process.versions.node;
  const adapterDeps: AdapterDeps = {
    home: deps.home ?? homedir(),
    which: deps.which,
  };
  const adapterChecks = await Promise.all(
    (deps.adapters ?? []).map((agent) => checkAdapter(agent, adapterDeps)),
  );
  return [
    checkNode(nodeVersion),
    ...checkBinaries(deps.platform, deps.which),
    ...adapterChecks,
  ];
}

/** True iff every required check passed; optional/informational never count. */
export function allRequiredOk(checks: Check[]): boolean {
  return checks.every((check) => !check.required || check.ok);
}

const MARK_OK = "✔";
const MARK_MISSING = "✖";
/** Not a fault: an optional tool, or an agent the person does not use. */
const MARK_SKIPPED = "–";
const INSTALLED_DETAIL = "installed";
/** `turnbell run` is always there and is not an agent someone installs. */
const WRAPPER_KEY = "wrapper";

function toolLines(check: Check): string[] {
  const mark = check.ok ? MARK_OK : check.required ? MARK_MISSING : MARK_SKIPPED;
  const note = check.ok || check.required ? "" : " (optional)";
  const lines = [`${mark} ${check.label}: ${check.detail}${note}`];
  if (!check.ok && check.fix !== null) {
    lines.push(`    fix: ${check.fix}`);
  }
  return lines;
}

function agentLines(agents: readonly Check[]): string[] {
  const found = agents.filter((agent) => agent.ok);
  const missing = agents.filter((agent) => !agent.ok).map((agent) => agent.label);
  const lines = found.map((agent) =>
    agent.detail === INSTALLED_DETAIL
      ? `${MARK_OK} ${agent.label}`
      : `${MARK_OK} ${agent.label}: ${agent.detail}`,
  );
  if (found.length === 0) {
    lines.push(`${MARK_SKIPPED} None found. Install one, for example Claude Code.`);
  } else if (missing.length > 0) {
    lines.push(
      `${MARK_SKIPPED} Not found: ${missing.join(", ")} (fine if you do not use them)`,
    );
  }
  return lines;
}

function verdict(checks: readonly Check[], agentsFound: number): string {
  const faults = checks.filter((check) => check.required && !check.ok).length;
  if (faults > 0) {
    const things = faults === 1 ? "1 thing" : `${String(faults)} things`;
    return `${things} to fix above. Fix, then run \`turnbell doctor\` again.`;
  }
  if (agentsFound === 0) {
    return "turnbell can run, but there is no coding agent to alert you about yet.";
  }
  return "All set. Next: `turnbell init` to set it up, or `turnbell test` to try an alert.";
}

/**
 * The doctor's report as text. A missing agent is not shown as a failure: a
 * wall of red crosses for tools someone never installed reads as a broken
 * setup. Ends with one line saying what to do next.
 */
export function formatDoctorReport(checks: readonly Check[]): string {
  const tools = checks.filter((check) => check.isAgent !== true);
  const agents = checks.filter((check) => check.isAgent === true && check.key !== WRAPPER_KEY);
  const agentsFound = agents.filter((agent) => agent.ok).length;
  return [
    "What turnbell needs on this computer",
    ...tools.flatMap(toolLines),
    "",
    "Coding agents found",
    ...agentLines(agents),
    "",
    verdict(checks, agentsFound),
    "",
  ].join("\n");
}
