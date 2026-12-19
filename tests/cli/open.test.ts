import { describe, expect, it, vi } from "vitest";

import type { OpenDeps } from "../../src/cli/open.ts";
import { openerArgv, runOpen } from "../../src/cli/open.ts";

const FILE = "/tmp/turnbell/readaloud/notes.md";
const ZED_ENV = { TERM_PROGRAM: "zed", __CFBundleIdentifier: "dev.zed.Zed" };

function makeDeps(overrides: Partial<OpenDeps> = {}): {
  deps: OpenDeps;
  launch: ReturnType<typeof vi.fn>;
  err: ReturnType<typeof vi.fn>;
  calls: string[];
} {
  const calls: string[] = [];
  const launch = vi.fn((argv: string[]): boolean => {
    calls.push(`launch:${argv[0] ?? ""}`);
    return true;
  });
  const err = vi.fn<(text: string) => void>();
  const deps: OpenDeps = {
    platformId: "darwin",
    env: {},
    cwd: "/Users/me/dev/my-app",
    openCommand: "",
    run: (argv) => {
      calls.push(argv.includes("JavaScript") ? "trust-probe" : "raise");
      return argv.includes("JavaScript") ? "true\n" : "raised\n";
    },
    exists: () => true,
    launch,
    err,
    ...overrides,
  };
  return { deps, launch, err, calls };
}

describe("openerArgv", () => {
  it("should_use_the_command_the_user_configured", () => {
    const base = { env: ZED_ENV, platformId: "darwin" as const };
    expect(openerArgv({ ...base, openCommand: "mdpreview" }, FILE)).toEqual(["mdpreview", FILE]);
    expect(openerArgv({ ...base, openCommand: "  code  -r " }, FILE)).toEqual([
      "code",
      "-r",
      FILE,
    ]);
  });

  it("should_open_in_zed_when_the_session_runs_in_a_zed_terminal", () => {
    expect(openerArgv({ openCommand: "", env: ZED_ENV, platformId: "darwin" }, FILE)).toEqual([
      "zed",
      "--existing",
      FILE,
    ]);
  });

  it("should_not_treat_the_stored_os_default_as_a_user_choice", () => {
    // `turnbell init` stores "open" on macOS; an editor session must still win.
    expect(
      openerArgv({ openCommand: "open", env: ZED_ENV, platformId: "darwin" }, FILE),
    ).toEqual(["zed", "--existing", FILE]);
  });

  it("should_fall_back_to_the_system_viewer_in_a_plain_terminal", () => {
    const plain = { openCommand: "", env: { TERM_PROGRAM: "Apple_Terminal" } };
    expect(openerArgv({ ...plain, platformId: "darwin" }, FILE)).toEqual(["open", FILE]);
    expect(openerArgv({ ...plain, platformId: "linux" }, FILE)).toEqual(["xdg-open", FILE]);
    expect(openerArgv({ ...plain, platformId: "win32" }, FILE)).toEqual([
      "cmd",
      "/c",
      "start",
      "",
      FILE,
    ]);
  });

  it("should_ignore_a_configured_command_that_would_call_turnbell_again", () => {
    for (const openCommand of ["turnbell open", "turnbell", "hollr open"]) {
      expect(openerArgv({ openCommand, env: {}, platformId: "darwin" }, FILE)).toEqual([
        "open",
        FILE,
      ]);
    }
  });
});

describe("runOpen", () => {
  it("should_raise_the_session_window_before_launching_the_opener", () => {
    const { deps, calls } = makeDeps({ env: ZED_ENV, openCommand: "mdpreview" });
    expect(runOpen([FILE], deps)).toBe(0);
    expect(calls).toEqual(["trust-probe", "raise", "launch:mdpreview"]);
  });

  it("should_still_open_the_file_when_no_window_can_be_raised", () => {
    const { deps, launch } = makeDeps({ env: ZED_ENV, run: () => null });
    expect(runOpen([FILE], deps)).toBe(0);
    expect(launch).toHaveBeenCalledExactlyOnceWith(["zed", "--existing", FILE]);
  });

  it("should_return_2_with_usage_when_the_file_argument_is_missing_or_extra", () => {
    for (const args of [[], [FILE, "extra"]]) {
      const { deps, launch, err } = makeDeps();
      expect(runOpen(args, deps)).toBe(2);
      expect(err).toHaveBeenCalledWith("usage: turnbell open <file>\n");
      expect(launch).not.toHaveBeenCalled();
    }
  });

  it("should_return_1_without_launching_when_the_file_does_not_exist", () => {
    const { deps, launch, err } = makeDeps({ exists: () => false });
    expect(runOpen([FILE], deps)).toBe(1);
    expect(launch).not.toHaveBeenCalled();
    expect(err).toHaveBeenCalledWith(`turnbell: no such file: ${FILE}\n`);
  });

  it("should_return_1_and_name_the_command_when_the_opener_fails", () => {
    const { deps, err } = makeDeps({ launch: () => false });
    expect(runOpen([FILE], deps)).toBe(1);
    expect(err).toHaveBeenCalledWith(`turnbell: could not run: open ${FILE}\n`);
  });
});
