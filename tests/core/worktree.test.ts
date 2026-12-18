import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { projectLabel } from "../../src/core/events.ts";
import { linkedWorktree } from "../../src/core/worktree.ts";

let root: string;
let mainRepo: string;

/** Lay out a linked worktree the way `git worktree add` does (git 2.54). */
function addWorktree(worktreeDir: string, gitdir: string): void {
  mkdirSync(worktreeDir, { recursive: true });
  writeFileSync(join(worktreeDir, ".git"), `gitdir: ${gitdir}\n`);
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "turnbell-wt-"));
  mainRepo = join(root, "my-repo");
  mkdirSync(join(mainRepo, ".git", "worktrees", "fix-auth"), { recursive: true });
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("linkedWorktree", () => {
  it("should_name_the_main_repo_and_the_worktree_for_a_sibling_worktree", () => {
    const worktree = join(root, "fix-auth");
    addWorktree(worktree, join(mainRepo, ".git", "worktrees", "fix-auth"));
    expect(linkedWorktree(worktree)).toEqual({ repoDir: mainRepo, worktreeDir: worktree });
  });

  it("should_resolve_a_worktree_nested_inside_the_main_repo", () => {
    // Claude Code's default location: <repo>/.claude/worktrees/<name>.
    const worktree = join(mainRepo, ".claude", "worktrees", "add-login");
    addWorktree(worktree, join(mainRepo, ".git", "worktrees", "add-login"));
    expect(linkedWorktree(worktree)).toEqual({ repoDir: mainRepo, worktreeDir: worktree });
  });

  it("should_find_the_worktree_root_from_a_subdirectory", () => {
    const worktree = join(root, "fix-auth");
    addWorktree(worktree, join(mainRepo, ".git", "worktrees", "fix-auth"));
    const nested = join(worktree, "packages", "api");
    mkdirSync(nested, { recursive: true });
    expect(linkedWorktree(nested)?.worktreeDir).toBe(worktree);
  });

  it("should_resolve_a_relative_gitdir_against_the_worktree_root", () => {
    // `worktree.useRelativePaths` writes the pointer relative to the worktree.
    const worktree = join(root, "fix-auth");
    addWorktree(worktree, "../my-repo/.git/worktrees/fix-auth");
    expect(linkedWorktree(worktree)?.repoDir).toBe(mainRepo);
  });

  it("should_name_a_bare_repo_without_its_dot_git_suffix", () => {
    const bare = join(root, "my-repo.git");
    const worktree = join(root, "fix-auth");
    addWorktree(worktree, join(bare, "worktrees", "fix-auth"));
    expect(linkedWorktree(worktree)?.repoDir).toBe(join(root, "my-repo"));
  });

  it("should_accept_windows_separators_in_the_pointer", () => {
    const worktree = join(root, "fix-auth");
    addWorktree(worktree, "C:\\dev\\my-repo\\.git\\worktrees\\fix-auth");
    expect(linkedWorktree(worktree)?.repoDir).toBe("C:\\dev\\my-repo");
  });

  it("should_return_null_in_the_main_checkout", () => {
    expect(linkedWorktree(mainRepo)).toBeNull();
    const nested = join(mainRepo, "src");
    mkdirSync(nested);
    expect(linkedWorktree(nested)).toBeNull();
  });

  it("should_return_null_for_a_submodule_pointer", () => {
    const submodule = join(mainRepo, "vendor", "lib");
    addWorktree(submodule, join(mainRepo, ".git", "modules", "lib"));
    expect(linkedWorktree(submodule)).toBeNull();
  });

  it("should_return_null_outside_any_repo_or_for_a_missing_directory", () => {
    expect(linkedWorktree(root)).toBeNull();
    expect(linkedWorktree(join(root, "does-not-exist"))).toBeNull();
    expect(linkedWorktree("")).toBeNull();
  });

  it("should_return_null_when_the_pointer_file_is_malformed", () => {
    const worktree = join(root, "broken");
    mkdirSync(worktree);
    writeFileSync(join(worktree, ".git"), "not a pointer");
    expect(linkedWorktree(worktree)).toBeNull();
  });
});

describe("projectLabel in a linked worktree", () => {
  it("should_name_the_repo_then_the_worktree_directory", () => {
    const worktree = join(root, "fix-auth");
    addWorktree(worktree, join(mainRepo, ".git", "worktrees", "fix-auth"));
    expect(projectLabel(worktree)).toBe("my repo, worktree fix auth");
  });

  it("should_keep_the_plain_directory_name_in_the_main_checkout", () => {
    expect(projectLabel(mainRepo)).toBe("my repo");
  });
});
