/**
 * The help screen, written for someone who has never used a command-line tool:
 * commands are grouped by what the person wants to do, each with one plain
 * sentence. Commands only an agent's hook calls (`emit`, `replay`) are left out.
 */

export const HELP_COMMANDS: ReadonlySet<string> = new Set(["help", "--help", "-h"]);

export const HELP_TEXT = `turnbell tells you the moment your coding agent finishes or needs you.

Usage: turnbell <command>

Get started
  init              Set up turnbell: choose your agents and how to be alerted
  test              Play a test alert, to check that your setup works
  doctor            Check that everything turnbell needs is installed
  status            Show whether turnbell is on in this folder, and why

Turn alerts on and off
  on                Turn alerts on for the folder you are in
  off               Turn alerts off for the folder you are in
  quiet 30m         Silence every project for 30 minutes (also 90s, 2h)
  quiet             Silence every project until you run "turnbell quiet off"

While turnbell is reading a response aloud
  pause             Pause the reading
  resume            Carry on from where it paused
  stop              Stop the reading

Other
  run -- <command>  Run any command and get an alert when it ends
  uninstall         Remove everything turnbell set up
  --version         Show which version is installed

New here? Run "turnbell init", then "turnbell test".
Full guide: https://github.com/paurushrai/turnbell#readme
`;

/** What to print for a command turnbell does not know. */
export function unknownCommandText(command: string): string {
  return `turnbell: there is no "${command}" command.\nRun "turnbell help" to see what you can do.\n`;
}
