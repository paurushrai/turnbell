import { describe, expect, it, vi } from "vitest";

import { isHostAppFocused } from "../../src/platform/focus.ts";

const ZED_ASN = "ASN:0x0-0x45045:";
const ZED_PID = 1139;
const HOOK_PID = 18628;
/** zsh <- claude <- zsh <- login <- Zed, as measured in a Zed terminal. */
const PS_TABLE = [
  "    1     0",
  " 1105     1",
  ` ${ZED_PID}     1`,
  `93832  ${ZED_PID}`,
  "93845 93832",
  "94205 93845",
  `${HOOK_PID} 94205`,
].join("\n");

function runner(frontPid: number | null, psTable: string | null = PS_TABLE) {
  return vi.fn((argv: string[]): string | null => {
    if (argv[0] === "lsappinfo" && argv[1] === "front") {
      return `${ZED_ASN}\n`;
    }
    if (argv[0] === "lsappinfo") {
      return frontPid === null ? null : `"pid"=${frontPid}\n`;
    }
    return psTable;
  });
}

describe("isHostAppFocused", () => {
  it("should_be_true_when_the_frontmost_app_is_an_ancestor_of_this_process", () => {
    const run = runner(ZED_PID);
    expect(isHostAppFocused({ platformId: "darwin", pid: HOOK_PID, run })).toBe(true);
    expect(run).toHaveBeenCalledWith(["lsappinfo", "info", "-only", "pid", ZED_ASN]);
  });

  it("should_be_false_when_another_app_is_frontmost", () => {
    // 1105 (a browser) is running but is not in this process's ancestry.
    expect(isHostAppFocused({ platformId: "darwin", pid: HOOK_PID, run: runner(1105) })).toBe(
      false,
    );
  });

  it("should_accept_the_spaced_pid_format_lsappinfo_also_prints", () => {
    const run = vi.fn((argv: string[]): string | null => {
      if (argv[1] === "front") {
        return ZED_ASN;
      }
      return argv[0] === "lsappinfo" ? `    pid = ${ZED_PID} !cgsConnection` : PS_TABLE;
    });
    expect(isHostAppFocused({ platformId: "darwin", pid: HOOK_PID, run })).toBe(true);
  });

  it("should_be_false_without_running_anything_off_macos", () => {
    for (const platformId of ["linux", "win32"] as const) {
      const run = runner(ZED_PID);
      expect(isHostAppFocused({ platformId, pid: HOOK_PID, run })).toBe(false);
      expect(run).not.toHaveBeenCalled();
    }
  });

  it("should_fail_open_to_false_when_a_probe_fails_or_is_unparsable", () => {
    const noFront = vi.fn((): string | null => null);
    expect(isHostAppFocused({ platformId: "darwin", pid: HOOK_PID, run: noFront })).toBe(false);
    expect(isHostAppFocused({ platformId: "darwin", pid: HOOK_PID, run: runner(null) })).toBe(
      false,
    );
    expect(
      isHostAppFocused({ platformId: "darwin", pid: HOOK_PID, run: runner(ZED_PID, null) }),
    ).toBe(false);
    expect(
      isHostAppFocused({ platformId: "darwin", pid: HOOK_PID, run: runner(ZED_PID, "garbage") }),
    ).toBe(false);
  });

  it("should_be_false_for_a_detached_process_whose_parent_is_launchd", () => {
    // A held-bell replay, a --bg session, or a tmux pane: the chain stops at 1.
    const table = `${ZED_PID} 1\n${HOOK_PID} 1`;
    expect(
      isHostAppFocused({ platformId: "darwin", pid: HOOK_PID, run: runner(ZED_PID, table) }),
    ).toBe(false);
  });

  it("should_terminate_on_a_cyclic_process_table", () => {
    const table = `${HOOK_PID} 500\n500 ${HOOK_PID}`;
    expect(
      isHostAppFocused({ platformId: "darwin", pid: HOOK_PID, run: runner(ZED_PID, table) }),
    ).toBe(false);
  });
});
