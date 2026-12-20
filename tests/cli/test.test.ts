import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { WebhookTarget } from "../../src/core/config.ts";
import type { TurnbellEvent } from "../../src/core/events.ts";
import { projectLabel, speakableText } from "../../src/core/events.ts";
import type { Platform } from "../../src/platform/index.ts";
import type { SpeakSequencedOptions } from "../../src/platform/sequencer.ts";
import type { TestDeps } from "../../src/cli/test.ts";
import { runTest } from "../../src/cli/test.ts";

const NOW = new Date("2026-07-11T12:00:00.000Z");

let tmpRoot: string;
let turnbellHomeDir: string;
let prevTurnbellHome: string | undefined;

beforeEach(() => {
  tmpRoot = mkdtempSync(join(tmpdir(), "turnbell-test-"));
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

/** Writing a global config makes every cwd "configured" (isConfigured true). */
function configureGlobal(overrides: Record<string, unknown> = {}): void {
  mkdirSync(turnbellHomeDir, { recursive: true });
  writeFileSync(join(turnbellHomeDir, "config.json"), JSON.stringify(overrides));
}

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

interface Harness {
  deps: TestDeps;
  speak: ReturnType<typeof vi.fn>;
  notify: ReturnType<typeof vi.fn>;
  webhooks: ReturnType<typeof vi.fn>;
  out: ReturnType<typeof vi.fn>;
}

function makeDeps(): Harness {
  const speak = vi.fn<(opts: SpeakSequencedOptions) => void>();
  const notify = vi.fn<(argv: string[]) => void>();
  const webhooks =
    vi.fn<(ev: TurnbellEvent, targets: WebhookTarget[], allowHttp: boolean) => void>();
  const out = vi.fn<(text: string) => void>();
  const deps: TestDeps = {
    cwd: process.cwd(),
    platform: fakePlatform(),
    speak,
    notify,
    webhooks,
    awaitWebhooks: () => Promise.resolve(),
    out,
  };
  return { deps, speak, notify, webhooks, out };
}

function spokenText(speak: ReturnType<typeof vi.fn>): string {
  const call = speak.mock.calls[0];
  expect(call).toBeDefined();
  return (call?.[0] as SpeakSequencedOptions).text;
}

function outText(out: ReturnType<typeof vi.fn>): string {
  return out.mock.calls.map((call) => String(call[0])).join("");
}

describe("runTest default (live local check)", () => {
  it("should_drive_local_sinks_with_the_turnbell_done_line_and_not_fire_webhooks", async () => {
    configureGlobal();
    const { deps, speak, notify, webhooks } = makeDeps();
    const code = await runTest([], deps, NOW);
    expect(code).toBe(0);
    expect(spokenText(speak)).toBe(
      speakableText(`turnbell response is ready in ${projectLabel(process.cwd())}`),
    );
    expect(notify).toHaveBeenCalledTimes(1);
    expect(webhooks).not.toHaveBeenCalled();
  });

  it("should_append_the_synthetic_event_to_events_log", async () => {
    configureGlobal();
    const { deps } = makeDeps();
    await runTest([], deps, NOW);
    const line = readEventsLog();
    expect(line).toContain("turnbell-test done");
  });
});

function readEventsLog(): string {
  return readFileSync(join(turnbellHomeDir, "events.log"), "utf8").trim();
}

describe("runTest --webhook", () => {
  it("should_also_fire_webhooks_with_config_targets", async () => {
    configureGlobal({ allowHttp: false });
    const { deps, webhooks } = makeDeps();
    const code = await runTest(["--webhook"], deps, NOW);
    expect(code).toBe(0);
    expect(webhooks).toHaveBeenCalledTimes(1);
    const call = webhooks.mock.calls[0];
    expect(call?.[2]).toBe(false); // allowHttp threaded from config
  });
});

describe("runTest --show-payload", () => {
  it("should_print_webhook_payload_json_and_send_nothing", async () => {
    configureGlobal();
    const { deps, speak, notify, webhooks, out } = makeDeps();
    const code = await runTest(["--show-payload"], deps, NOW);
    expect(code).toBe(0);
    expect(speak).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
    expect(webhooks).not.toHaveBeenCalled();
    const payload = JSON.parse(outText(out)) as Record<string, unknown>;
    expect(payload).toMatchObject({
      v: 1,
      agent: "turnbell-test",
      event: "done",
      summary: "turnbell test",
      project: projectLabel(process.cwd()),
    });
    expect(payload.ts).toBe(NOW.toISOString());
  });

  it("should_take_precedence_over_webhook_and_send_nothing", async () => {
    configureGlobal();
    const { deps, speak, webhooks, out } = makeDeps();
    const code = await runTest(["--webhook", "--show-payload"], deps, NOW);
    expect(code).toBe(0);
    expect(speak).not.toHaveBeenCalled();
    expect(webhooks).not.toHaveBeenCalled();
    expect(outText(out).length).toBeGreaterThan(0);
  });

  it("should_say_what_it_set_off_so_a_silent_run_is_not_mistaken_for_a_broken_one", async () => {
    configureGlobal();
    const { deps, out } = makeDeps();
    expect(await runTest([], deps, NOW)).toBe(0);
    const text = outText(out);
    expect(text).toContain("Speaking the test alert aloud.");
    expect(text).toContain("Sent a desktop notification.");
    expect(text).toContain("Run `turnbell doctor`");
  });

  it("should_report_only_the_notification_when_the_done_mode_is_notify", async () => {
    configureGlobal({ events: { done: { mode: "notify" } } });
    const { deps, out } = makeDeps();
    await runTest([], deps, NOW);
    expect(outText(out)).not.toContain("Speaking");
    expect(outText(out)).toContain("Sent a desktop notification.");
  });

  it("should_explain_where_to_look_when_nothing_was_played", async () => {
    configureGlobal({ events: { done: { mode: "silent" } } });
    const { deps, out, speak, notify } = makeDeps();
    expect(await runTest([], deps, NOW)).toBe(0);
    expect(speak).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
    expect(outText(out)).toContain("Nothing was played");
    expect(outText(out)).toContain("turnbell status");
  });

  it("should_count_the_webhook_targets_it_sent_to", async () => {
    configureGlobal({
      webhooks: [{ name: "n", provider: "ntfy", url: "https://example.test/t", events: ["done"] }],
    });
    const { deps, out } = makeDeps();
    await runTest(["--webhook"], deps, NOW);
    expect(outText(out)).toContain("Sent to 1 webhook target(s).");
  });

  it("should_say_it_is_not_set_up_every_time_and_return_1", async () => {
    const { deps, out, speak } = makeDeps();
    expect(await runTest([], deps, NOW)).toBe(1);
    expect(await runTest([], deps, NOW)).toBe(1);
    expect(speak).not.toHaveBeenCalled();
    expect(out).toHaveBeenCalledTimes(2);
    expect(outText(out)).toContain("Run `turnbell init` first");
  });
});
