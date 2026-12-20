/**
 * Brings the editor window that hosts this agent session to the front, so a
 * file opened right after lands there and not in whichever window of that
 * editor happened to be active.
 *
 * Only Zed needs this. Its CLI opens a file in the last active window and has
 * no way to name one (measured on Zed 1.32: with six windows open the file
 * went to another project, and `zed <project root>` opened a duplicate window
 * rather than focusing the existing one). The session's window is found by
 * its title, which is the project folder name.
 *
 * Finding a window by title needs macOS Accessibility permission. Trust is
 * checked silently first and nothing is attempted without it, so this never
 * raises a permission dialog. Without trust the file simply opens where Zed
 * puts it, as before.
 */

import { existsSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";

export interface HostWindowDeps {
  platformId: NodeJS.Platform;
  env: NodeJS.ProcessEnv;
  cwd: string;
  /** Run `argv` and return its stdout, or `null` on any failure. */
  run(argv: string[]): string | null;
  /** Whether `path` exists; injected so tests need no real repo. */
  exists?(path: string): boolean;
}

const MACOS = "darwin";
const ZED_TERM_PROGRAM = "zed";
/** macOS hands every child the bundle id of the app that launched it. */
const BUNDLE_ID_ENV = "__CFBundleIdentifier";
const GIT_ENTRY = ".git";
const RAISED = "raised";

/** Answers "true" only when the hosting app already holds Accessibility trust. */
const TRUST_PROBE = [
  "osascript",
  "-l",
  "JavaScript",
  "-e",
  "ObjC.import('ApplicationServices'); $.AXIsProcessTrusted()",
];

/**
 * argv = bundle id, then candidate window names, most specific first. A Zed
 * title is the folder name, or "folder — file" once a file tab is active. The
 * names arrive as arguments, never spliced into the script text. The app is
 * activated after the raise: Zed opens into its last ACTIVE window, and a
 * window raised in a background app does not become that until the app is in
 * front. (`host` and `title` are reserved in System Events, hence the longer names.)
 */
const RAISE_SCRIPT = `on run argv
  set bundleId to item 1 of argv
  tell application "System Events"
    set editorProcess to first process whose bundle identifier is bundleId
    repeat with i from 2 to count of argv
      set wanted to item i of argv
      repeat with candidate in windows of editorProcess
        set windowName to name of candidate
        if windowName is wanted or windowName starts with (wanted & " — ") then
          perform action "AXRaise" of candidate
          set frontmost of editorProcess to true
          return "${RAISED}"
        end if
      end repeat
    end repeat
  end tell
  return "none"
end run`;

/**
 * Folder names the session's window may be titled after: the working directory
 * first, then each parent up to the repository root. Without a repository only
 * the working directory is tried, so an unrelated parent is never matched.
 */
export function candidateWindowNames(
  cwd: string,
  exists: (path: string) => boolean = existsSync,
): string[] {
  const start = resolve(cwd);
  const names: string[] = [];
  let dir = start;
  for (;;) {
    names.push(basename(dir));
    if (exists(join(dir, GIT_ENTRY))) {
      return names;
    }
    const parent = dirname(dir);
    if (parent === dir) {
      return [basename(start)];
    }
    dir = parent;
  }
}

/**
 * Raise the Zed window hosting this session. Returns whether a window was
 * raised; `false` covers every reason not to (another host, another OS, no
 * trust, no matching window, a failed probe). Never throws.
 */
export function raiseSessionWindow(deps: HostWindowDeps): boolean {
  const bundleId = deps.env[BUNDLE_ID_ENV];
  if (
    deps.platformId !== MACOS ||
    deps.env.TERM_PROGRAM !== ZED_TERM_PROGRAM ||
    bundleId === undefined ||
    bundleId.length === 0
  ) {
    return false;
  }
  if (deps.run(TRUST_PROBE)?.trim() !== "true") {
    return false;
  }
  const names = candidateWindowNames(deps.cwd, deps.exists);
  return deps.run(["osascript", "-e", RAISE_SCRIPT, bundleId, ...names])?.trim() === RAISED;
}
