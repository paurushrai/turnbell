/**
 * `turnbell test [--webhook] [--show-payload]`: fire a synthetic "done" event so a
 * user can verify their setup live. It composes existing subsystems and adds NO
 * core logic — the same {@link route} the emit hook uses drives the real local
 * sinks (voice + desktop notify), which is exactly the live check a user does by
 * hand.
 *
 * Unlike `emit`, this is an interactive command: a genuine failure surfaces
 * (propagates to `main`, exit non-zero) rather than degrading to exit 0.
 *
 * All external effects are injected via {@link TestDeps} so the command is unit
 * testable without touching real audio, network, or spawn.
 */

import type { EventName, WebhookTarget } from "../core/config.ts";
import { isConfigured, loadConfig } from "../core/config.ts";
import type { TurnbellEvent } from "../core/events.ts";
import { projectLabel } from "../core/events.ts";
import { route } from "../core/router.ts";
import type { Platform } from "../platform/index.ts";
import type { speakSequenced } from "../platform/sequencer.ts";
import { webhookPayload } from "../sinks/webhook.ts";
import { settleWebhooks } from "./emit.ts";

const TEST_AGENT = "turnbell-test";
const TEST_TITLE = "turnbell";
const TEST_EVENT: EventName = "done";
const TEST_SUMMARY = "turnbell test";
const PAYLOAD_INDENT = 2;
const EXIT_OK = 0;
const EXIT_NOT_SET_UP = 1;

const NOT_SET_UP = "turnbell is not set up yet. Run `turnbell init` first.\n";
const NOTHING_FIRED =
  "Nothing was played: turnbell is off or quiet here.\n" +
  "Run `turnbell status` to see why.\n";
const HEARD_NOTHING = "Heard or saw nothing? Run `turnbell doctor`.\n";

/** What the test alert set off, so the person knows what to listen and look for. */
interface Outcome {
  spoken: string[];
  notified: number;
  webhookTargets: number;
}

/** Injected effects so `runTest` is unit-testable (no real audio/network/spawn). */
export interface TestDeps {
  /** Working directory the synthetic event targets; also selects the config. */
  cwd: string;
  platform: Platform;
  speak: typeof speakSequenced;
  notify(argv: string[]): void;
  /** Start (do not await) webhook delivery; mirrors the emit sink contract. */
  webhooks(ev: TurnbellEvent, targets: WebhookTarget[], allowHttp: boolean): void;
  /** Resolve when collected webhook deliveries settle (never rejects). */
  awaitWebhooks(): Promise<void>;
  /** Sink for `--show-payload` output. */
  out(text: string): void;
}

interface TestFlags {
  webhook: boolean;
  showPayload: boolean;
}

function parseTestFlags(args: string[]): TestFlags {
  return {
    webhook: args.includes("--webhook"),
    showPayload: args.includes("--show-payload"),
  };
}

/** The fixed synthetic event: a `done` turn from the pseudo-agent `turnbell-test`. */
function buildTestEvent(cwd: string, now: Date): TurnbellEvent {
  return {
    v: 1,
    ts: now.toISOString(),
    agent: TEST_AGENT,
    agentTitle: TEST_TITLE,
    event: TEST_EVENT,
    cwd,
    project: projectLabel(cwd),
    summary: TEST_SUMMARY,
  };
}

/**
 * Fire the synthetic event. Default: drive the real local sinks (webhooks stay
 * a no-op). `--webhook`: also fire webhooks with the effective config targets.
 * `--show-payload`: print the exact off-machine payload and send nothing — this
 * flag takes precedence.
 */
export async function runTest(
  args: string[],
  deps: TestDeps,
  now: Date,
): Promise<number> {
  const flags = parseTestFlags(args);
  const event = buildTestEvent(deps.cwd, now);
  if (flags.showPayload) {
    deps.out(`${JSON.stringify(webhookPayload(event), null, PAYLOAD_INDENT)}\n`);
    return EXIT_OK;
  }
  if (!isConfigured(deps.cwd)) {
    deps.out(NOT_SET_UP);
    return EXIT_NOT_SET_UP;
  }
  const cfg = loadConfig(deps.cwd);
  const outcome: Outcome = { spoken: [], notified: 0, webhookTargets: 0 };
  const code = route(
    event,
    cfg,
    {
      platform: deps.platform,
      speak: (opts) => {
        outcome.spoken.push(opts.text);
        deps.speak(opts);
      },
      notify: (argv) => {
        outcome.notified += 1;
        deps.notify(argv);
      },
      webhooks: (ev) => {
        if (flags.webhook) {
          outcome.webhookTargets = cfg.webhooks.length;
          deps.webhooks(ev, cfg.webhooks, cfg.allowHttp);
        }
      },
    },
    now,
  );
  await settleWebhooks(deps.awaitWebhooks());
  deps.out(describeOutcome(outcome));
  return code;
}

/**
 * A silent test is indistinguishable from a broken one, so say what was set
 * off, or that nothing was and where to look.
 */
function describeOutcome(outcome: Outcome): string {
  const lines: string[] = outcome.spoken.map((text) =>
    text.length > 0 ? "Speaking the test alert aloud.\n" : "Playing your alert sound.\n",
  );
  if (outcome.notified > 0) {
    lines.push("Sent a desktop notification.\n");
  }
  if (outcome.webhookTargets > 0) {
    lines.push(`Sent to ${String(outcome.webhookTargets)} webhook target(s).\n`);
  }
  return lines.length > 0 ? lines.join("") + HEARD_NOTHING : NOTHING_FIRED;
}
