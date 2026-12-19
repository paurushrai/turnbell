/**
 * Detects a linked git worktree without running git. `git worktree add` leaves
 * a `.git` FILE in the new checkout holding one line,
 * `gitdir: <main>/.git/worktrees/<name>`, while the main checkout has a `.git`
 * directory. Reading that pointer is enough to name the repo a worktree
 * belongs to, which its own directory name (often a branch name) does not say.
 *
 * Reachable from a hook, so nothing here throws: any unreadable or unexpected
 * layout reads as "not a linked worktree".
 */

import { readFileSync, statSync } from "node:fs";
import { dirname, isAbsolute, join, resolve } from "node:path";

/** A linked worktree: the repo it belongs to and the worktree's own root. */
export interface LinkedWorktree {
  repoDir: string;
  worktreeDir: string;
}

const GIT_ENTRY = ".git";
const POINTER = /^gitdir:\s*(.+?)\s*$/m;
/** `<common dir>/worktrees/<name>`; a submodule's `modules/<name>` never matches. */
const WORKTREE_GITDIR = /^(.+)[/\\]worktrees[/\\][^/\\]+[/\\]?$/;
/** A normal repo's common dir is `<repo>/.git`; a bare repo's is `<repo>.git`. */
const DOT_GIT_DIR = /[/\\]\.git$/;
const BARE_SUFFIX = /\.git$/;
/** A drive-letter path is absolute even when this process runs on POSIX. */
const WINDOWS_ABSOLUTE = /^[A-Za-z]:[/\\]/;

/** Nearest ancestor of `start` (inclusive) that holds a `.git` entry, if any. */
function findGitRoot(start: string): string | null {
  let dir = resolve(start);
  for (;;) {
    try {
      statSync(join(dir, GIT_ENTRY));
      return dir;
    } catch {
      // No `.git` here; keep walking up.
    }
    const parent = dirname(dir);
    if (parent === dir) {
      return null;
    }
    dir = parent;
  }
}

/** The pointer target when `.git` is a worktree-style file, else `null`. */
function readGitdir(root: string): string | null {
  try {
    const entry = join(root, GIT_ENTRY);
    if (!statSync(entry).isFile()) {
      return null;
    }
    const target = POINTER.exec(readFileSync(entry, "utf8"))?.[1];
    if (target === undefined) {
      return null;
    }
    const absolute = isAbsolute(target) || WINDOWS_ABSOLUTE.test(target);
    return absolute ? target : resolve(root, target);
  } catch {
    return null;
  }
}

/** The repo directory a worktree gitdir belongs to, or `null` if it is not one. */
function repoDirOf(gitdir: string): string | null {
  const commonDir = WORKTREE_GITDIR.exec(gitdir)?.[1];
  if (commonDir === undefined) {
    return null;
  }
  return DOT_GIT_DIR.test(commonDir)
    ? commonDir.replace(DOT_GIT_DIR, "")
    : commonDir.replace(BARE_SUFFIX, "");
}

/** Describe the linked worktree containing `cwd`, or `null` when there is none. */
export function linkedWorktree(cwd: string): LinkedWorktree | null {
  if (cwd.length === 0) {
    return null;
  }
  const worktreeDir = findGitRoot(cwd);
  if (worktreeDir === null) {
    return null;
  }
  const gitdir = readGitdir(worktreeDir);
  const repoDir = gitdir === null ? null : repoDirOf(gitdir);
  return repoDir === null ? null : { repoDir, worktreeDir };
}
