/**
 * Claude Code's side of the bell hold (see `core/hold.ts`): which background
 * jobs listed in a `Stop` payload might finish soon and wake the agent again.
 *
 * Only `shell` tasks qualify. A `monitor` is long-lived by design, and
 * delegated work (sub-agents, workflows) is already held outright by the
 * adapter's `normalize`. Verified on Claude Code 2.1.352: each entry of
 * `background_tasks` carries a stable `id` and a `type`.
 */

import type { EventName } from "../core/config.ts";
import type { HoldProbe } from "../core/hold.ts";

const DONE_EVENT: EventName = "done";
const SESSION_KEY = "session_id";
const BACKGROUND_TASKS_KEY = "background_tasks";
const SHELL_TASK_TYPE = "shell";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function shellTaskIds(tasks: unknown): string[] {
  if (!Array.isArray(tasks)) {
    return [];
  }
  const ids: string[] = [];
  for (const task of tasks) {
    if (isRecord(task) && task.type === SHELL_TASK_TYPE && typeof task.id === "string") {
      ids.push(task.id);
    }
  }
  return ids;
}

/**
 * The hold probe for a `done` payload, or `null` to opt out (another event, or
 * no session to key the state on). An absent task list (Claude Code < 2.1.145)
 * reports no tasks, so those users are never held.
 */
export function shellHoldProbe(raw: unknown, eventHint: EventName): HoldProbe | null {
  if (eventHint !== DONE_EVENT || !isRecord(raw)) {
    return null;
  }
  const session = raw[SESSION_KEY];
  if (typeof session !== "string") {
    return null;
  }
  return { session, taskIds: shellTaskIds(raw[BACKGROUND_TASKS_KEY]) };
}
