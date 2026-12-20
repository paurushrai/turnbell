/**
 * Mode router: turns one normalized {@link TurnbellEvent} into sink calls (speak,
 * desktop notify, webhooks) according to the effective config. Runs inside a
 * Claude Code hook, so the whole body is crash-proof — any throw returns 0.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import type { TurnbellConfig } from "./config.ts";
import {
  turnbellHome,
  inQuietHours,
  isConfigured,
  isMuted,
  isProjectEnabled,
  quietActive,
} from "./config.ts";
import type { EventName } from "./config.ts";
import type { TurnbellEvent } from "./events.ts";
import { prepareSpeechText, speakableText } from "./events.ts";
import { spokenName } from "./spoken-name.ts";
import type { Platform } from "../platform/index.ts";
import type { speakSequenced } from "../platform/sequencer.ts";

/** Injected sinks + platform, so the router is fully unit-testable. */
export interface RouterDeps {
  platform: Platform;
  speak: typeof speakSequenced;
  notify(argv: string[]): void;
  webhooks(ev: TurnbellEvent): void;
  /**
   * Whether the app hosting the session is frontmost. Optional: a caller with
   * no notion of a host (e.g. `turnbell test`) omits it and always alerts.
   */
  isHostFocused?(): boolean;
}

const NOTIFY_TITLE = "turnbell";
const HINT_MESSAGE = "turnbell: not configured — run turnbell init\n";
const HINT_MARKER = "hint-shown";
const EVENTS_LOG = "events.log";
const EVENTS_LOG_CAP = 50;
const SUPPRESS = "suppress";
const QUIET_WHEN_FOCUSED = "quiet";

const LINE_BUILDERS: Record<EventName, (agentTitle: string, project: string) => string> = {
  done: (agentTitle, project) => `${agentTitle} response is ready in ${project}`,
  blocked: (agentTitle, project) => `${agentTitle} needs your input in ${project}`,
  error: (agentTitle, project) => `${agentTitle} hit an error in ${project}`,
};

const EXIT_OK = 0;
const EXIT_HINT = 1;

/** Route `ev`; returns a process exit code (1 only for the once-only hint). */
export function route(
  ev: TurnbellEvent,
  cfg: TurnbellConfig,
  deps: RouterDeps,
  now: Date,
): number {
  try {
    if (quietActive(now)) {
      return EXIT_OK;
    }
    if (isMuted(ev.cwd)) {
      return EXIT_OK;
    }
    if (!isConfigured(ev.cwd)) {
      return showHintOnce();
    }
    if (isProjectEnabled(ev.cwd)) {
      dispatchRouted(ev, cfg, deps, now);
      return EXIT_OK;
    }
    if (cfg.activation === "opt-in") {
      return EXIT_OK;
    }
    dispatchRouted(ev, cfg, deps, now);
    return EXIT_OK;
  } catch {
    // A hook must never break the agent turn: swallow any failure.
    return EXIT_OK;
  }
}

/** Print the setup hint exactly once (marker file), returning its exit code. */
function showHintOnce(): number {
  const marker = join(turnbellHome(), HINT_MARKER);
  if (existsSync(marker)) {
    return EXIT_OK;
  }
  try {
    mkdirSync(turnbellHome(), { recursive: true });
    writeFileSync(marker, "");
  } catch {
    return EXIT_OK;
  }
  process.stderr.write(HINT_MESSAGE);
  return EXIT_HINT;
}

/** Fire every sink for a configured, non-muted event. */
function dispatchRouted(
  ev: TurnbellEvent,
  cfg: TurnbellConfig,
  deps: RouterDeps,
  now: Date,
): void {
  const quiet = inQuietHours(cfg.quietHours, now);
  fireWebhooks(ev, cfg, deps, quiet);
  fireSinks(ev, cfg, deps, effectiveMode(cfg, ev.event), quiet);
  appendEventLog(ev);
}

/** Webhooks fire for every routed event unless quiet-hours suppression is on. */
function fireWebhooks(
  ev: TurnbellEvent,
  cfg: TurnbellConfig,
  deps: RouterDeps,
  quiet: boolean,
): void {
  if (quiet && cfg.quietHoursWebhooks === SUPPRESS) {
    return;
  }
  deps.webhooks(ev);
}

/** Speak / notify per mode; silent or unknown modes fire no local sinks. */
function fireSinks(
  ev: TurnbellEvent,
  cfg: TurnbellConfig,
  deps: RouterDeps,
  mode: string | undefined,
  quiet: boolean,
): void {
  const line = LINE_BUILDERS[ev.event](ev.agentTitle, ev.project);
  if (mode === "readaloud") {
    // Read-aloud speech is the response itself, so focus never silences it.
    if (!quiet) {
      speak(deps, cfg, speechText(ev, cfg, mode));
    }
    if (cfg.notify.desktop) {
      desktopNotify(deps, line);
    }
    return;
  }
  const isAudible = !quiet && !isQuietedByFocus(cfg, deps);
  if (mode === "announce") {
    if (isAudible) {
      speak(deps, cfg, speechText(ev, cfg, mode));
    }
    if (cfg.notify.desktop) {
      desktopNotify(deps, line);
    }
  } else if (mode === "notify") {
    if (isAudible && cfg.notify.sound !== null) {
      speak(deps, cfg, ""); // empty text → sequencer plays the sound only
    }
    desktopNotify(deps, line);
  }
}

/**
 * True when the user opted into `whenFocused: "quiet"` and is already looking
 * at the app hosting the session, so a spoken "response is ready" adds nothing.
 * The banner still fires: focus is app-level, and with several windows of that
 * app open the banner is what says which project finished. The probe runs only
 * when the setting is on, and an absent or failing probe never quiets.
 */
function isQuietedByFocus(cfg: TurnbellConfig, deps: RouterDeps): boolean {
  const notify: unknown = cfg.notify;
  if (!isRecord(notify) || notify.whenFocused !== QUIET_WHEN_FOCUSED) {
    return false;
  }
  try {
    return deps.isHostFocused?.() ?? false;
  } catch {
    // A failed probe must cost nothing: alert at full strength.
    return false;
  }
}

/**
 * What the voice says: in readaloud the prepared last response, otherwise (or
 * when that is empty) the announce line with the project name in its spoken
 * form. The shown line keeps the name as written.
 */
function speechText(ev: TurnbellEvent, cfg: TurnbellConfig, mode: string): string {
  const mine = cfg.voice.pronunciations;
  const response = mode === "readaloud" ? readaloudResponse(ev, cfg) : "";
  if (response.length > 0) {
    return speakableText(response, mine);
  }
  const line = LINE_BUILDERS[ev.event](ev.agentTitle, spokenName(ev.project, mine));
  return speakableText(line, mine);
}

/** The last response prepared for speech; empty when there is nothing to read. */
function readaloudResponse(ev: TurnbellEvent, cfg: TurnbellConfig): string {
  const raw = ev.lastResponse;
  if (raw === null || raw === undefined || raw.length === 0) {
    return "";
  }
  return prepareSpeechText(raw, cfg.readaloud.maxChars, cfg.readaloud.stripCode);
}

function speak(deps: RouterDeps, cfg: TurnbellConfig, text: string): void {
  deps.speak({
    text,
    voice: cfg.voice.name,
    rateWpm: cfg.voice.rateWpm,
    sound: cfg.notify.sound,
    platform: deps.platform,
  });
}

function desktopNotify(deps: RouterDeps, line: string): void {
  const argv = deps.platform.notifyArgv(NOTIFY_TITLE, line);
  if (argv !== null) {
    deps.notify(argv);
  }
}

/** Config is not value-validated, so read the mode defensively. */
function effectiveMode(cfg: TurnbellConfig, event: EventName): string | undefined {
  const mode = readMode(cfg, event);
  if (mode === "readaloud" && event !== "done") {
    return "announce"; // readaloud only makes sense once the turn is over
  }
  return mode;
}

function readMode(cfg: TurnbellConfig, event: EventName): string | undefined {
  const events: unknown = cfg.events;
  if (!isRecord(events)) {
    return undefined;
  }
  const entry = events[event];
  if (!isRecord(entry)) {
    return undefined;
  }
  return typeof entry.mode === "string" ? entry.mode : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Append one capped line to events.log; never throws out of the router. */
function appendEventLog(ev: TurnbellEvent): void {
  try {
    const home = turnbellHome();
    const path = join(home, EVENTS_LOG);
    const line = `${ev.ts} ${ev.agent} ${ev.event} ${ev.project}`;
    mkdirSync(home, { recursive: true });
    const lines = [...readLogLines(path), line].slice(-EVENTS_LOG_CAP);
    writeFileSync(path, `${lines.join("\n")}\n`);
  } catch {
    // events.log is best-effort telemetry; failing to write it is not fatal.
  }
}

function readLogLines(path: string): string[] {
  try {
    return readFileSync(path, "utf8")
      .split("\n")
      .filter((entry) => entry.length > 0);
  } catch {
    return [];
  }
}
