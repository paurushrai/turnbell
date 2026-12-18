/**
 * Holds a `done` bell while short-lived background work is still running, so
 * one prompt produces one bell at the real end instead of one per wake-up turn.
 *
 * An agent reports the background jobs still in flight when a turn ends, but
 * not how long they will run: a two-minute build and an all-day dev server look
 * the same. Age is the only tell, and the payload carries no start time, so
 * the first time each job is seen is persisted per session:
 *
 *   - a job younger than {@link HOLD_CUTOFF_MS} holds the bell,
 *   - a job that has outlived it is long-lived and is ignored.
 *
 * A held bell is parked, never dropped. The emit path schedules a replay for
 * the end of the hold window; it fires only if no later turn ended in between
 * (the stamp still matches), which is exactly the long-lived case where no
 * wake-up will ever come.
 *
 * Reachable from a hook, so nothing here throws: every failure returns `null`,
 * and the caller bells immediately. A lost bell is worse than an early one.
 */

import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { turnbellHome } from "./config.ts";

/** What an adapter reports about a turn end: the session and its young-or-old jobs. */
export interface HoldProbe {
  session: string;
  taskIds: string[];
}

/** A parked emit: everything needed to route the bell later. */
export interface HeldEmit {
  agent: string;
  event: string;
  payload: Record<string, unknown>;
}

/** How long to hold the bell, and the stamp a replay must present to fire. */
export interface HoldDecision {
  holdMs: number;
  stamp: number;
}

interface HoldState {
  stamp: number;
  firstSeen: Record<string, number>;
  held: HeldEmit | null;
}

/**
 * Jobs younger than this hold the bell. Long enough to cover most builds and
 * test runs, short enough that the turn which starts a dev server is not kept
 * waiting long for its (replayed) bell.
 */
export const HOLD_CUTOFF_MS = 2 * 60 * 1000;

const HOLD_DIR = "held";
const STATE_SUFFIX = ".json";
/** Session ids become file names, so anything but a plain token is refused. */
const SAFE_SESSION = /^[A-Za-z0-9_-]{1,128}$/;
/** The parked payload can hold the agent's last message; keep it owner-only. */
const STATE_FILE_MODE = 0o600;

export function heldDir(): string {
  return join(turnbellHome(), HOLD_DIR);
}

function statePath(session: string): string | null {
  return SAFE_SESSION.test(session) ? join(heldDir(), `${session}${STATE_SUFFIX}`) : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseHeld(value: unknown): HeldEmit | null {
  if (
    !isRecord(value) ||
    typeof value.agent !== "string" ||
    typeof value.event !== "string" ||
    !isRecord(value.payload)
  ) {
    return null;
  }
  return { agent: value.agent, event: value.event, payload: value.payload };
}

function parseFirstSeen(value: unknown): Record<string, number> {
  if (!isRecord(value)) {
    return {};
  }
  const firstSeen: Record<string, number> = {};
  for (const [id, seenAt] of Object.entries(value)) {
    if (typeof seenAt === "number") {
      firstSeen[id] = seenAt;
    }
  }
  return firstSeen;
}

/** Read a session's state; a missing or malformed file reads as "no state". */
function readState(path: string): HoldState | null {
  try {
    const parsed: unknown = JSON.parse(readFileSync(path, "utf8"));
    if (!isRecord(parsed) || typeof parsed.stamp !== "number") {
      return null;
    }
    return {
      stamp: parsed.stamp,
      firstSeen: parseFirstSeen(parsed.firstSeen),
      held: parseHeld(parsed.held),
    };
  } catch {
    return null;
  }
}

function writeState(path: string, state: HoldState): void {
  mkdirSync(heldDir(), { recursive: true });
  writeFileSync(path, JSON.stringify(state), { mode: STATE_FILE_MODE });
}

/** Carry each pending job's first-seen time forward; a job not seen before starts now. */
function ageTasks(
  previous: Record<string, number>,
  taskIds: string[],
  nowMs: number,
): Record<string, number> {
  const firstSeen: Record<string, number> = {};
  for (const id of taskIds) {
    firstSeen[id] = previous[id] ?? nowMs;
  }
  return firstSeen;
}

/** Remaining hold for the youngest job, clamped so a clock jump cannot exceed the cutoff. */
function remainingHold(firstSeen: Record<string, number>, nowMs: number): number {
  const newest = Math.max(...Object.values(firstSeen));
  const remaining = HOLD_CUTOFF_MS - (nowMs - newest);
  return Math.min(HOLD_CUTOFF_MS, Math.max(0, remaining));
}

/**
 * Record that a turn ended and decide whether its bell is held. Always stamps
 * the session, so a replay scheduled by an earlier turn is superseded. `held`
 * is parked only when the bell is actually held; pass `null` when the adapter
 * declined the event and there is nothing to replay.
 *
 * Returns `null` (bell now) for an unusable session key or any I/O failure.
 */
export function recordStop(
  probe: HoldProbe,
  held: HeldEmit | null,
  nowMs: number,
): HoldDecision | null {
  const path = statePath(probe.session);
  if (path === null) {
    return null;
  }
  try {
    if (probe.taskIds.length === 0) {
      rmSync(path, { force: true });
      return { holdMs: 0, stamp: nowMs };
    }
    const firstSeen = ageTasks(readState(path)?.firstSeen ?? {}, probe.taskIds, nowMs);
    const holdMs = remainingHold(firstSeen, nowMs);
    writeState(path, { stamp: nowMs, firstSeen, held: holdMs > 0 ? held : null });
    return { holdMs, stamp: nowMs };
  } catch {
    return null;
  }
}

/**
 * Claim the emit parked by the turn stamped `stamp`, at most once. Returns
 * `null` when a later turn superseded it, the work drained, or nothing was
 * parked. Job ages are kept so the next turn sees them as long-lived.
 *
 * ponytail: only a turn END supersedes a hold. A prompt sent inside the window
 * whose turn is still running when it closes gets this bell early. Fixing that
 * needs a turn-start signal (e.g. wiring a prompt-submit hook) to stamp on.
 */
export function takeHeld(session: string, stamp: number): HeldEmit | null {
  const path = statePath(session);
  if (path === null) {
    return null;
  }
  try {
    const state = readState(path);
    if (state === null || state.stamp !== stamp || state.held === null) {
      return null;
    }
    writeState(path, { ...state, held: null });
    return state.held;
  } catch {
    return null;
  }
}
