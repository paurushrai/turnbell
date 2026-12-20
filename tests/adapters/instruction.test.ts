import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  buildReadaloudBlock,
  injectReadaloud,
  readaloudLedgerKey,
} from "../../src/adapters/instruction.ts";

let tmpRoot: string;
let prevTurnbellHome: string | undefined;

beforeEach(() => {
  tmpRoot = mkdtempSync(join(tmpdir(), "turnbell-instr-"));
  prevTurnbellHome = process.env.TURNBELL_HOME;
  process.env.TURNBELL_HOME = join(tmpRoot, ".config", "turnbell");
});

afterEach(() => {
  if (prevTurnbellHome === undefined) delete process.env.TURNBELL_HOME;
  else process.env.TURNBELL_HOME = prevTurnbellHome;
  rmSync(tmpRoot, { recursive: true, force: true });
});

describe("buildReadaloudBlock", () => {
  it("should_embed_the_open_command_and_temp_dir_and_the_guardrail", () => {
    const block = buildReadaloudBlock();
    expect(block).toContain("read aloud");
    // The opener is resolved per session by `turnbell open`, never hard-coded.
    expect(block).toContain("`turnbell open <file>`");
    expect(block).toContain("readaloud"); // temp dir path segment
    expect(block.toUpperCase()).toContain("INTENTIONAL"); // don't over-dump guardrail
  });
});

describe("injectReadaloud", () => {
  it("should_write_a_reversible_block_into_the_memory_file", () => {
    const path = join(tmpRoot, "CLAUDE.md");
    writeFileSync(path, "# mine\n");
    const op = injectReadaloud(path, "claude-code");
    expect(op.changed).toBe(true);
    op.apply();
    const out = readFileSync(path, "utf8");
    expect(out).toContain("# mine");
    expect(out).toContain("turnbell:readaloud:start");
  });
});

describe("readaloudLedgerKey", () => {
  it("should_namespace_by_adapter_id", () => {
    expect(readaloudLedgerKey("codex")).toBe("codex:readaloud");
  });
});
