import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { HeldEmit } from "../../src/core/hold.ts";
import { HOLD_CUTOFF_MS, heldDir, recordStop, takeHeld } from "../../src/core/hold.ts";

const SESSION = "9fd5431d-22c1-41c7-a758-4003178e6252";
const T0 = 1_800_000_000_000;
const HELD: HeldEmit = { agent: "claude-code", event: "done", payload: { cwd: "/x" } };

let tmpRoot: string;
let prevTurnbellHome: string | undefined;

beforeEach(() => {
  tmpRoot = mkdtempSync(join(tmpdir(), "turnbell-hold-"));
  prevTurnbellHome = process.env.TURNBELL_HOME;
  process.env.TURNBELL_HOME = join(tmpRoot, "home");
});

afterEach(() => {
  if (prevTurnbellHome === undefined) {
    delete process.env.TURNBELL_HOME;
  } else {
    process.env.TURNBELL_HOME = prevTurnbellHome;
  }
  rmSync(tmpRoot, { recursive: true, force: true });
});

function stateFiles(): string[] {
  return existsSync(heldDir()) ? readdirSync(heldDir()) : [];
}

describe("recordStop", () => {
  it("should_not_hold_or_write_state_when_no_work_is_pending", () => {
    const decision = recordStop({ session: SESSION, taskIds: [] }, HELD, T0);
    expect(decision).toEqual({ holdMs: 0, stamp: T0 });
    expect(stateFiles()).toEqual([]);
  });

  it("should_hold_for_the_full_cutoff_when_a_task_is_first_seen", () => {
    const decision = recordStop({ session: SESSION, taskIds: ["a"] }, HELD, T0);
    expect(decision).toEqual({ holdMs: HOLD_CUTOFF_MS, stamp: T0 });
  });

  it("should_hold_only_for_the_remaining_window_when_the_task_was_seen_before", () => {
    recordStop({ session: SESSION, taskIds: ["a"] }, HELD, T0);
    const later = T0 + 45_000;
    const decision = recordStop({ session: SESSION, taskIds: ["a"] }, HELD, later);
    expect(decision).toEqual({ holdMs: HOLD_CUTOFF_MS - 45_000, stamp: later });
  });

  it("should_not_hold_when_every_pending_task_has_outlived_the_cutoff", () => {
    // A dev server: still running long after it started, so it must not keep
    // holding the bell.
    recordStop({ session: SESSION, taskIds: ["server"] }, HELD, T0);
    const decision = recordStop(
      { session: SESSION, taskIds: ["server"] },
      HELD,
      T0 + HOLD_CUTOFF_MS,
    );
    expect(decision?.holdMs).toBe(0);
  });

  it("should_hold_for_the_newest_task_when_an_old_and_a_new_task_are_pending", () => {
    recordStop({ session: SESSION, taskIds: ["server"] }, HELD, T0);
    const later = T0 + HOLD_CUTOFF_MS + 1_000;
    const decision = recordStop({ session: SESSION, taskIds: ["server", "build"] }, HELD, later);
    expect(decision?.holdMs).toBe(HOLD_CUTOFF_MS);
  });

  it("should_remove_the_state_file_when_pending_work_drains", () => {
    recordStop({ session: SESSION, taskIds: ["a"] }, HELD, T0);
    expect(stateFiles()).toHaveLength(1);
    const decision = recordStop({ session: SESSION, taskIds: [] }, HELD, T0 + 10_000);
    expect(decision?.holdMs).toBe(0);
    expect(stateFiles()).toEqual([]);
  });

  it("should_forget_a_task_that_is_no_longer_pending", () => {
    recordStop({ session: SESSION, taskIds: ["a"] }, HELD, T0);
    recordStop({ session: SESSION, taskIds: ["b"] }, HELD, T0 + HOLD_CUTOFF_MS);
    // "a" reappearing later is a new task id in practice; it must start fresh.
    const later = T0 + 3 * HOLD_CUTOFF_MS;
    const decision = recordStop({ session: SESSION, taskIds: ["a", "b"] }, HELD, later);
    expect(decision?.holdMs).toBe(HOLD_CUTOFF_MS);
  });

  it("should_never_hold_longer_than_the_cutoff_when_the_clock_moved_backwards", () => {
    recordStop({ session: SESSION, taskIds: ["a"] }, HELD, T0);
    const decision = recordStop({ session: SESSION, taskIds: ["a"] }, HELD, T0 - 60_000);
    expect(decision?.holdMs).toBe(HOLD_CUTOFF_MS);
  });

  it("should_fail_open_when_the_session_key_is_not_a_safe_file_name", () => {
    for (const session of ["", "../../etc/passwd", "a/b", "a".repeat(200)]) {
      expect(recordStop({ session, taskIds: ["a"] }, HELD, T0), session).toBeNull();
    }
    expect(stateFiles()).toEqual([]);
  });

  it("should_start_fresh_when_the_state_file_is_corrupt", () => {
    mkdirSync(heldDir(), { recursive: true });
    writeFileSync(join(heldDir(), `${SESSION}.json`), "{not json");
    const decision = recordStop({ session: SESSION, taskIds: ["a"] }, HELD, T0);
    expect(decision?.holdMs).toBe(HOLD_CUTOFF_MS);
  });

  it("should_fail_open_when_state_cannot_be_written", () => {
    // TURNBELL_HOME is a file, so the state directory cannot be created.
    writeFileSync(join(tmpRoot, "home"), "");
    expect(recordStop({ session: SESSION, taskIds: ["a"] }, HELD, T0)).toBeNull();
  });
});

describe("takeHeld", () => {
  it("should_return_the_parked_emit_once_when_the_stamp_matches", () => {
    recordStop({ session: SESSION, taskIds: ["a"] }, HELD, T0);
    expect(takeHeld(SESSION, T0)).toEqual(HELD);
    expect(takeHeld(SESSION, T0)).toBeNull();
  });

  it("should_return_null_when_a_later_stop_superseded_the_hold", () => {
    recordStop({ session: SESSION, taskIds: ["a"] }, HELD, T0);
    recordStop({ session: SESSION, taskIds: ["a"] }, HELD, T0 + 5_000);
    expect(takeHeld(SESSION, T0)).toBeNull();
  });

  it("should_return_null_when_the_work_drained_before_the_replay", () => {
    recordStop({ session: SESSION, taskIds: ["a"] }, HELD, T0);
    recordStop({ session: SESSION, taskIds: [] }, HELD, T0 + 5_000);
    expect(takeHeld(SESSION, T0)).toBeNull();
  });

  it("should_return_null_when_nothing_was_parked_for_the_stop", () => {
    // The adapter declined the event (e.g. a sub-agent is still running).
    recordStop({ session: SESSION, taskIds: ["a"] }, null, T0);
    expect(takeHeld(SESSION, T0)).toBeNull();
  });

  it("should_keep_task_ages_after_a_replay_so_the_next_stop_is_not_held", () => {
    recordStop({ session: SESSION, taskIds: ["server"] }, HELD, T0);
    takeHeld(SESSION, T0);
    const decision = recordStop(
      { session: SESSION, taskIds: ["server"] },
      HELD,
      T0 + HOLD_CUTOFF_MS + 1,
    );
    expect(decision?.holdMs).toBe(0);
  });

  it("should_return_null_for_an_unsafe_or_unknown_session", () => {
    expect(takeHeld("../x", T0)).toBeNull();
    expect(takeHeld(SESSION, T0)).toBeNull();
  });
});
