import { describe, expect, it, vi } from "vitest";

import { candidateWindowNames, raiseSessionWindow } from "../../src/platform/host-window.ts";

const ZED_ENV = { TERM_PROGRAM: "zed", __CFBundleIdentifier: "dev.zed.Zed" };
const REPO = "/Users/me/dev/my-app";
const hasGitAtRepo = (path: string): boolean => path === `${REPO}/.git`;

function runner(trusted: string | null, raised: string | null = "raised\n") {
  return vi.fn((argv: string[]): string | null =>
    argv.includes("JavaScript") ? trusted : raised,
  );
}

describe("candidateWindowNames", () => {
  it("should_offer_only_the_working_directory_at_the_repo_root", () => {
    expect(candidateWindowNames(REPO, hasGitAtRepo)).toEqual(["my-app"]);
  });

  it("should_walk_up_to_the_repo_root_from_a_subdirectory", () => {
    expect(candidateWindowNames(`${REPO}/packages/api`, hasGitAtRepo)).toEqual([
      "api",
      "packages",
      "my-app",
    ]);
  });

  it("should_offer_only_the_working_directory_outside_any_repo", () => {
    // Without a repo boundary, an unrelated parent folder must never match.
    expect(candidateWindowNames("/Users/me/notes/today", () => false)).toEqual(["today"]);
  });
});

describe("raiseSessionWindow", () => {
  it("should_raise_the_window_named_after_the_project_when_trusted", () => {
    const run = runner("true\n");
    const raised = raiseSessionWindow({
      platformId: "darwin",
      env: ZED_ENV,
      cwd: REPO,
      run,
      exists: hasGitAtRepo,
    });
    expect(raised).toBe(true);
    const raiseCall = run.mock.calls[1]?.[0] ?? [];
    expect(raiseCall[0]).toBe("osascript");
    // Bundle id and names travel as arguments, after the script text.
    expect(raiseCall.slice(3)).toEqual(["dev.zed.Zed", "my-app"]);
  });

  it("should_never_attempt_the_raise_without_accessibility_trust", () => {
    // The raise is what would trigger a permission dialog, so it must not run.
    for (const answer of ["false\n", null, "garbage"]) {
      const run = runner(answer);
      expect(
        raiseSessionWindow({ platformId: "darwin", env: ZED_ENV, cwd: REPO, run }),
      ).toBe(false);
      expect(run).toHaveBeenCalledTimes(1);
    }
  });

  it("should_report_false_when_no_window_matches_or_the_raise_fails", () => {
    for (const result of ["none\n", null]) {
      const run = runner("true\n", result);
      expect(
        raiseSessionWindow({ platformId: "darwin", env: ZED_ENV, cwd: REPO, run }),
      ).toBe(false);
    }
  });

  it("should_do_nothing_outside_a_zed_session_on_macos", () => {
    const cases = [
      { platformId: "linux" as const, env: ZED_ENV },
      { platformId: "darwin" as const, env: { TERM_PROGRAM: "vscode", __CFBundleIdentifier: "x" } },
      { platformId: "darwin" as const, env: { TERM_PROGRAM: "zed" } },
      { platformId: "darwin" as const, env: {} },
    ];
    for (const { platformId, env } of cases) {
      const run = runner("true\n");
      expect(raiseSessionWindow({ platformId, env, cwd: REPO, run })).toBe(false);
      expect(run).not.toHaveBeenCalled();
    }
  });
});
