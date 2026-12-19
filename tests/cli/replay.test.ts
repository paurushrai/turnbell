import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ReplayDeps } from "../../src/cli/replay.ts";
import { runReplay } from "../../src/cli/replay.ts";
import { HOLD_CUTOFF_MS, recordStop } from "../../src/core/hold.ts";
import type { Platform } from "../../src/platform/index.ts";
import type { SpeakSequencedOptions } from "../../src/platform/sequencer.ts";

const SESSION = "9fd5431d-22c1-41c7-a758-4003178e6252";
const T0 = 1_800_000_000_000;
const HELD = { agent: "claude-code", event: "done", payload: { cwd: "/Users/me/dev/my-app" } };

let tmpRoot: string;
let prevTurnbellHome: string | undefined;

beforeEach(() => {
  tmpRoot = mkdtempSync(join(tmpdir(), "turnbell-replay-"));
  const home = join(tmpRoot, "home");
  prevTurnbellHome = process.env.TURNBELL_HOME;
  process.env.TURNBELL_HOME = home;
  mkdirSync(home, { recursive: true });
  writeFileSync(join(home, "config.json"), "{}");
});

afterEach(() => {
  if (prevTurnbellHome === undefined) {
    delete process.env.TURNBELL_HOME;
  } else {
    process.env.TURNBELL_HOME = prevTurnbellHome;
  }
  rmSync(tmpRoot, { recursive: true, force: true });
});

function fakePlatform(): Platform {
  return {
    id: "darwin",
    voiceArgv: () => ["say", "text"],
    notifyArgv: (title, body) => ["notify", title, body],
    soundArgv: () => ["afplay", "sound"],
    enumerateVoicesArgv: () => null,
    parseVoicesOutput: () => [],
    canPauseResume: true,
    requiredBinaries: [],
  };
}

function makeDeps(): {
  deps: ReplayDeps;
  speak: ReturnType<typeof vi.fn>;
  delay: ReturnType<typeof vi.fn>;
} {
  const speak = vi.fn<(opts: SpeakSequencedOptions) => void>();
  const delay = vi.fn<(ms: number) => Promise<void>>(() => Promise.resolve());
  const deps: ReplayDeps = {
    readStdin: () => Promise.resolve(""),
    platform: fakePlatform(),
    speak,
    notify: () => {},
    webhooks: () => {},
    awaitWebhooks: () => Promise.resolve(),
    scheduleReplay: () => {},
    delay,
  };
  return { deps, speak, delay };
}

describe("runReplay", () => {
  it("should_wait_then_route_the_parked_bell_when_no_later_turn_ended", async () => {
    recordStop({ session: SESSION, taskIds: ["server"] }, HELD, T0);
    const { deps, speak, delay } = makeDeps();
    const code = await runReplay([SESSION, String(T0), "90000"], deps);
    expect(code).toBe(0);
    expect(delay).toHaveBeenCalledExactlyOnceWith(90_000);
    expect(speak).toHaveBeenCalledTimes(1);
    const spoken = (speak.mock.calls[0]?.[0] as SpeakSequencedOptions).text;
    expect(spoken).toBe("Claude Code response is ready in my app");
  });

  it("should_claim_the_bell_only_after_the_delay", async () => {
    recordStop({ session: SESSION, taskIds: ["a"] }, HELD, T0);
    const { deps, speak } = makeDeps();
    // A later turn ends while the replay is still waiting.
    deps.delay = () => {
      recordStop({ session: SESSION, taskIds: [] }, HELD, T0 + 5_000);
      return Promise.resolve();
    };
    await runReplay([SESSION, String(T0), "90000"], deps);
    expect(speak).not.toHaveBeenCalled();
  });

  it("should_stay_silent_when_the_stamp_does_not_match", async () => {
    recordStop({ session: SESSION, taskIds: ["a"] }, HELD, T0);
    const { deps, speak } = makeDeps();
    expect(await runReplay([SESSION, String(T0 - 1), "0"], deps)).toBe(0);
    expect(speak).not.toHaveBeenCalled();
  });

  it("should_cap_the_delay_at_the_hold_cutoff", async () => {
    recordStop({ session: SESSION, taskIds: ["a"] }, HELD, T0);
    const { deps, delay } = makeDeps();
    await runReplay([SESSION, String(T0), "99999999"], deps);
    expect(delay).toHaveBeenCalledExactlyOnceWith(HOLD_CUTOFF_MS);
  });

  it("should_return_0_without_waiting_on_malformed_arguments", async () => {
    for (const args of [[], [SESSION], [SESSION, "x", "5"], [SESSION, String(T0), "-5"]]) {
      const { deps, speak, delay } = makeDeps();
      expect(await runReplay(args, deps), JSON.stringify(args)).toBe(0);
      expect(delay).not.toHaveBeenCalled();
      expect(speak).not.toHaveBeenCalled();
    }
  });
});
