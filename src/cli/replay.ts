/**
 * `turnbell replay <session> <stamp> <delayMs>`: the detached second half of a
 * held `done` bell (see `core/hold.ts`). `turnbell emit` starts it when young
 * background work is still running; it waits out the hold window, then
 * announces only if no later turn ended in the meantime.
 *
 * Not a user-facing command. It outlives the hook that spawned it but shares
 * the hook rule: never throw, always exit 0.
 */

import { HOLD_CUTOFF_MS, takeHeld } from "../core/hold.ts";
import type { EmitDeps } from "./emit.ts";
import { emitHeld } from "./emit.ts";

/** Emit dependencies plus the wait; `delay` must keep the process alive. */
export interface ReplayDeps extends EmitDeps {
  delay(ms: number): Promise<void>;
}

const EXIT_OK = 0;
const NON_NEGATIVE_INTEGER = /^\d+$/;

function parseCount(raw: string | undefined): number | null {
  return raw !== undefined && NON_NEGATIVE_INTEGER.test(raw) ? Number(raw) : null;
}

/** Wait, then route the parked bell unless a later turn superseded it. */
export async function runReplay(args: string[], deps: ReplayDeps): Promise<number> {
  const [session, stampRaw, delayRaw] = args;
  const stamp = parseCount(stampRaw);
  const delayMs = parseCount(delayRaw);
  if (session === undefined || stamp === null || delayMs === null) {
    return EXIT_OK;
  }
  await deps.delay(Math.min(delayMs, HOLD_CUTOFF_MS));
  const held = takeHeld(session, stamp);
  return held === null ? EXIT_OK : emitHeld(held, deps);
}
