/**
 * `turnbell open <file>`: open a file for the person at the keyboard, in the
 * place they are working. The read-aloud instruction tells the model to run
 * this for anything too dense to speak, so the choice of opener is made here
 * at run time, per session, instead of being frozen into the instruction text.
 *
 * Order: a command the user configured wins. Otherwise a session hosted in an
 * editor opens the file in that editor, and a plain terminal falls back to the
 * operating system's default viewer. Before opening, the editor window hosting
 * the session is brought forward where that is possible (see
 * `platform/host-window.ts`).
 */

import { existsSync } from "node:fs";

import { defaultOpenCommand } from "../core/config.ts";
import type { HostWindowDeps } from "../platform/host-window.ts";
import { raiseSessionWindow } from "../platform/host-window.ts";

export interface OpenDeps extends HostWindowDeps {
  /** The user's `readaloud.openCommand`; "" when never set. */
  openCommand: string;
  /** Run the opener to completion; resolves to whether it succeeded. */
  launch(argv: string[]): boolean;
  err(text: string): void;
}

const EXIT_OK = 0;
const EXIT_ERROR = 1;
const EXIT_USAGE = 2;
const USAGE = "usage: turnbell open <file>\n";
const ZED_TERM_PROGRAM = "zed";
const WHITESPACE = /\s+/;
/** Guards against `openCommand: "turnbell open"`, which would call itself forever. */
const SELF_COMMAND = /^(turnbell|hollr)(\s|$)/;

/**
 * The user's own opener, or `null` when they have not chosen one. The value
 * `turnbell init` stores by default is the OS opener, which is not a choice:
 * treating it as one would stop editor sessions from ever using their editor.
 */
function customOpener(openCommand: string, platformId: NodeJS.Platform): string[] | null {
  const command = openCommand.trim();
  if (
    command.length === 0 ||
    command === defaultOpenCommand(platformId) ||
    SELF_COMMAND.test(command)
  ) {
    return null;
  }
  return command.split(WHITESPACE);
}

/** The OS default viewer. `start` is a `cmd` builtin, so Windows goes through `cmd`. */
function systemOpener(platformId: NodeJS.Platform): string[] {
  if (platformId === "win32") {
    return ["cmd", "/c", "start", ""];
  }
  return [defaultOpenCommand(platformId)];
}

/** The full command that opens `file` for this session. */
export function openerArgv(
  deps: Pick<OpenDeps, "openCommand" | "env" | "platformId">,
  file: string,
): string[] {
  const custom = customOpener(deps.openCommand, deps.platformId);
  if (custom !== null) {
    return [...custom, file];
  }
  if (deps.env.TERM_PROGRAM === ZED_TERM_PROGRAM) {
    // `--existing` keeps Zed from spawning a new window for a file outside the project.
    return ["zed", "--existing", file];
  }
  return [...systemOpener(deps.platformId), file];
}

/** Open `args[0]`; returns the process exit code. */
export function runOpen(args: string[], deps: OpenDeps): number {
  const file = args[0];
  if (file === undefined || args.length !== 1) {
    deps.err(USAGE);
    return EXIT_USAGE;
  }
  if (!(deps.exists ?? existsSync)(file)) {
    deps.err(`turnbell: no such file: ${file}\n`);
    return EXIT_ERROR;
  }
  raiseSessionWindow(deps);
  const argv = openerArgv(deps, file);
  if (!deps.launch(argv)) {
    deps.err(`turnbell: could not run: ${argv.join(" ")}\n`);
    return EXIT_ERROR;
  }
  return EXIT_OK;
}
