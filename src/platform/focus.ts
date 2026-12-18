/**
 * Answers one question for the router: is the app that hosts this agent session
 * the one the user currently has in front?
 *
 * No app-name table is needed. The hook runs as a descendant of the terminal or
 * editor that hosts the session (shell <- agent <- shell <- login <- app), so
 * the host is focused exactly when the frontmost app's pid is one of this
 * process's ancestors. `lsappinfo` reads the frontmost app without any
 * Accessibility or Automation permission, so this never raises a prompt.
 *
 * Limits: it is app-level, not window-level. With several windows of the same
 * app open it cannot tell which one is in front. It is macOS only, and a
 * session whose process chain does not reach the app (tmux, a detached or
 * background session) reads as not focused. Every unknown answers `false`,
 * which leaves the alert at full strength.
 */

import { spawnSync } from "node:child_process";

export interface FocusDeps {
  platformId: NodeJS.Platform;
  pid: number;
  /** Run `argv` and return its stdout, or `null` on any failure. */
  run(argv: string[]): string | null;
}

const MACOS = "darwin";
const FRONT_ASN = /ASN:[0-9A-Fa-fx-]+:/;
/** `lsappinfo` prints `"pid"=1139`, or `pid = 1139` when other fields are hidden. */
const PID_FIELD = /pid"?\s*=\s*(\d+)/;
const PS_ROW = /^\s*(\d+)\s+(\d+)\s*$/;
/** Real chains are under ten deep; the cap only guards a cyclic table. */
const MAX_ANCESTORS = 64;
const PROBE_TIMEOUT_MS = 1000;

function frontmostPid(run: FocusDeps["run"]): number | null {
  const asn = FRONT_ASN.exec(run(["lsappinfo", "front"]) ?? "")?.[0];
  if (asn === undefined) {
    return null;
  }
  const pid = PID_FIELD.exec(run(["lsappinfo", "info", "-only", "pid", asn]) ?? "")?.[1];
  return pid === undefined ? null : Number(pid);
}

function parentTable(run: FocusDeps["run"]): Map<number, number> {
  const parents = new Map<number, number>();
  for (const line of (run(["ps", "-axo", "pid=,ppid="]) ?? "").split("\n")) {
    const row = PS_ROW.exec(line);
    if (row?.[1] !== undefined && row[2] !== undefined) {
      parents.set(Number(row[1]), Number(row[2]));
    }
  }
  return parents;
}

function isAncestor(candidate: number, pid: number, parents: Map<number, number>): boolean {
  let current = parents.get(pid);
  for (let depth = 0; current !== undefined && depth < MAX_ANCESTORS; depth += 1) {
    if (current === candidate) {
      return true;
    }
    current = parents.get(current);
  }
  return false;
}

/** True when the frontmost app is an ancestor of `deps.pid`. Never throws. */
export function isHostAppFocused(deps: FocusDeps): boolean {
  if (deps.platformId !== MACOS) {
    return false;
  }
  const front = frontmostPid(deps.run);
  return front !== null && isAncestor(front, deps.pid, parentTable(deps.run));
}

/** Run a short read-only probe; any failure or timeout reads as no answer. */
export function runProbe(argv: string[]): string | null {
  const command = argv[0];
  if (command === undefined) {
    return null;
  }
  try {
    const result = spawnSync(command, argv.slice(1), {
      encoding: "utf8",
      timeout: PROBE_TIMEOUT_MS,
      stdio: ["ignore", "pipe", "ignore"],
    });
    return result.status === 0 ? result.stdout : null;
  } catch {
    return null;
  }
}
