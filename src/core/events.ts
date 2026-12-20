/**
 * Normalized turnbell event and the pure text helpers the router needs. An event
 * is the agent-agnostic shape that adapters produce; the router consumes it.
 */

import { basename } from "node:path";

import type { EventName } from "./config.ts";
import type { Pronunciations } from "./spoken-name.ts";
import { usablePronunciations } from "./spoken-name.ts";
import { linkedWorktree } from "./worktree.ts";

/**
 * A single agent-turn signal, already normalized by an adapter. `project` is
 * the speakable label (see {@link projectLabel}); `lastResponse` is the raw
 * assistant text used by readaloud, absent when the adapter cannot supply it.
 */
export interface TurnbellEvent {
  v: 1;
  ts: string;
  agent: string;
  agentTitle: string;
  event: EventName;
  cwd: string;
  project: string;
  summary: string;
  lastResponse?: string | null;
}

const TRAILING_SEPARATORS = /[/\\]+$/;
const WORD_SEPARATORS = /[-_]/g;
const CODE_BLOCK = /```[\s\S]*?```/g;
const BACKTICK = /`/g;
const WHITESPACE_RUN = /\s+/g;
const CODE_BLOCK_PLACEHOLDER = " code block omitted. ";
const WORD = /[A-Za-z]+/g;

/**
 * Words the OS voice engines (macOS `say`, PowerShell speech, `espeak`) clip or
 * mispronounce because they aren't real dictionary words. Spoken form only —
 * never applied to text shown in a notification, log, or webhook payload.
 */
const PRONUNCIATION_OVERRIDES: ReadonlyMap<string, string> = new Map([
  ["turnbell", "turn bell"],
]);

/** Basename of `path` with `-` and `_` turned into spaces, for speaking. */
function directoryLabel(path: string): string {
  const trimmed = path.replace(TRAILING_SEPARATORS, "");
  const base = basename(trimmed) || path;
  return base.replace(WORD_SEPARATORS, " ");
}

/**
 * The speakable name of the project at `cwd`. In a linked git worktree the
 * directory is usually named after a branch, which alone reads as an unrelated
 * project, so the label leads with the repo it belongs to and then names the
 * worktree directory the session is running in: `my repo, worktree fix auth`.
 */
export function projectLabel(cwd: string): string {
  const worktree = linkedWorktree(cwd);
  if (worktree === null) {
    return directoryLabel(cwd);
  }
  return `${directoryLabel(worktree.repoDir)}, worktree ${directoryLabel(worktree.worktreeDir)}`;
}

/**
 * Make raw markdown speakable (ports v1 `transcript.prepare_speech_text`):
 * when `stripCode`, fenced blocks become a spoken placeholder and stray
 * backticks are removed; then whitespace runs collapse and the result is
 * trimmed and capped to `maxChars`.
 */
export function prepareSpeechText(
  text: string,
  maxChars: number,
  stripCode: boolean,
): string {
  let out = text;
  if (stripCode) {
    out = out.replace(CODE_BLOCK, CODE_BLOCK_PLACEHOLDER).replace(BACKTICK, "");
  }
  return out.replace(WHITESPACE_RUN, " ").trim().slice(0, maxChars);
}

/**
 * Substitute known-mispronounced words for speech only: the user's configured
 * pronunciations first, then the built-in ones. Whole-word match only (the
 * regex captures a full run of letters), so `turnbellish` is untouched.
 */
export function speakableText(text: string, pronunciations?: Pronunciations | null): string {
  const mine = usablePronunciations(pronunciations);
  return text.replace(WORD, (word) => {
    const lower = word.toLowerCase();
    return mine.get(lower) ?? PRONUNCIATION_OVERRIDES.get(lower) ?? word;
  });
}
