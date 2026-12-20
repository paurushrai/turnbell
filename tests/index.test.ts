import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { isMuted } from "../src/core/config.ts";
import { run } from "../src/index.ts";

const packageJson = JSON.parse(
  readFileSync(fileURLToPath(new URL("../package.json", import.meta.url)), "utf8"),
) as { version: string };
const BANNER = `turnbell ${packageJson.version}`;

let tmpRoot: string;
let turnbellHomeDir: string;
let prevTurnbellHome: string | undefined;

beforeEach(() => {
  tmpRoot = mkdtempSync(join(tmpdir(), "turnbell-cli-"));
  turnbellHomeDir = join(tmpRoot, ".config", "turnbell");
  prevTurnbellHome = process.env.TURNBELL_HOME;
  process.env.TURNBELL_HOME = turnbellHomeDir;
});

afterEach(() => {
  if (prevTurnbellHome === undefined) {
    delete process.env.TURNBELL_HOME;
  } else {
    process.env.TURNBELL_HOME = prevTurnbellHome;
  }
  rmSync(tmpRoot, { recursive: true, force: true });
  vi.restoreAllMocks();
});

function captureStdout(): ReturnType<typeof vi.spyOn> {
  return vi.spyOn(process.stdout, "write").mockReturnValue(true);
}

function captureStderr(): ReturnType<typeof vi.spyOn> {
  return vi.spyOn(process.stderr, "write").mockReturnValue(true);
}

function stdoutText(spy: ReturnType<typeof vi.spyOn>): string {
  return spy.mock.calls.map((call: unknown[]) => String(call[0])).join("");
}

describe("run: version", () => {
  it("should_print_banner_and_return_0_for_version_flag", async () => {
    const out = captureStdout();
    expect(await run(["--version"])).toBe(0);
    expect(stdoutText(out)).toContain(BANNER);
  });

  it("should_print_banner_for_short_version_flag", async () => {
    const out = captureStdout();
    expect(await run(["-v"])).toBe(0);
    expect(stdoutText(out)).toContain(BANNER);
  });
});

describe("run: help and unknown commands", () => {
  it("should_print_the_help_screen_and_return_0_when_no_command_is_given", async () => {
    const out = captureStdout();
    expect(await run([])).toBe(0);
    expect(stdoutText(out)).toContain("Usage: turnbell <command>");
  });

  it("should_print_the_same_help_for_every_way_of_asking", async () => {
    for (const ask of ["help", "--help", "-h"]) {
      const out = captureStdout();
      expect(await run([ask])).toBe(0);
      expect(stdoutText(out)).toContain("Get started");
      out.mockRestore();
    }
  });

  it("should_describe_every_command_a_person_runs_and_hide_the_hook_only_ones", async () => {
    const out = captureStdout();
    await run(["help"]);
    const help = stdoutText(out);
    for (const command of ["init", "test", "doctor", "status", "on", "off", "quiet"]) {
      expect(help, command).toMatch(new RegExp(`^  ${command}\\b`, "m"));
    }
    for (const command of ["pause", "resume", "stop", "run", "uninstall", "--version"]) {
      expect(help, command).toMatch(new RegExp(`^  ${command}\\b`, "m"));
    }
    expect(help).not.toMatch(/^  (emit|replay)\b/m);
  });

  it("should_name_the_unknown_command_point_to_help_and_return_2", async () => {
    const err = captureStderr();
    expect(await run(["bogus"])).toBe(2);
    const text = stdoutText(err);
    expect(text).toContain('there is no "bogus" command');
    expect(text).toContain('Run "turnbell help"');
  });
});

describe("run: control commands", () => {
  it.each(["pause", "resume", "stop"])(
    "should_print_a_turnbell_line_and_return_0_for_%s",
    async (cmd) => {
      const out = captureStdout();
      const code = await run([cmd]);
      expect(code).toBe(0);
      expect(stdoutText(out)).toContain("turnbell:");
    },
  );
});

describe("run: doctor", () => {
  it("should_print_node_check_and_return_0_or_1", async () => {
    const out = captureStdout();
    const code = await run(["doctor"]);
    expect([0, 1]).toContain(code);
    expect(stdoutText(out)).toContain("Node.js");
  });
});

describe("run: mute dispatch", () => {
  it("should_toggle_the_mute_flag_for_the_cwd", async () => {
    captureStdout();
    const code = await run(["mute", "on"]);
    expect(code).toBe(0);
    expect(isMuted(process.cwd())).toBe(true);
  });
});

describe("run: emit never breaks the agent", () => {
  it("should_return_0_for_a_muted_project_without_spawning", async () => {
    captureStdout();
    // Mute the cwd so route returns early (no real speak/notify spawn). Uses an
    // unregistered agent id so the generic normalizer falls cwd back to the
    // process cwd we just muted (a real adapter takes cwd from its payload).
    await run(["mute", "on"]);
    const code = await run(["emit", "--agent", "generic-agent", "--event", "done"]);
    expect(code).toBe(0);
  });

  it("should_return_0_even_when_event_is_garbage", async () => {
    captureStdout();
    await run(["mute", "on"]);
    const code = await run(["emit", "--agent", "x", "--event", "garbage"]);
    expect(code).toBe(0);
  });
});

describe("run replay", () => {
  it("should_exit_0_silently_for_a_replay_with_nothing_parked", async () => {
    // Stale or malformed replays are the common case; they must never fail.
    expect(await run(["replay", "no-such-session", "1", "0"])).toBe(0);
    expect(await run(["replay"])).toBe(0);
  });
});
