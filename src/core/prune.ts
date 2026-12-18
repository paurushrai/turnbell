/**
 * Best-effort age-prune of a directory turnbell leaves files in but cannot
 * always clean up itself: the read-aloud temp dir (the model writes those
 * files, turnbell never does) and the bell-hold state dir (a session killed
 * mid-hold never clears its own file). Runs in the emit path (every turn) and
 * must never throw: a hook must not break the agent turn.
 */

import { readdirSync, statSync, unlinkSync } from "node:fs";
import { join } from "node:path";

const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000;

/** Delete files in `dir` last modified more than `ttlMs` before `now`. */
export function pruneStaleFiles(dir: string, now: Date, ttlMs: number = DEFAULT_TTL_MS): void {
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return; // no dir yet, or unreadable — nothing to prune
  }
  for (const entry of entries) {
    const path = join(dir, entry);
    try {
      const stat = statSync(path);
      if (stat.isFile() && now.getTime() - stat.mtimeMs > ttlMs) {
        unlinkSync(path);
      }
    } catch {
      // A racing delete or permission error is not fatal; skip this entry.
    }
  }
}
