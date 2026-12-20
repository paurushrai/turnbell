import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { renderLexiconData } from "../../scripts/build-lexicon.ts";

const GENERATE_TIMEOUT_MS = 120_000;
/** The whole published package was 176 kB before this file existed. */
const MAX_DATA_BYTES = 600_000;

describe("lexicon-data", () => {
  const committed = readFileSync(
    new URL("../../src/core/lexicon-data.ts", import.meta.url),
    "utf8",
  );

  it(
    "should_match_the_generator_so_a_rule_change_cannot_ship_stale_words",
    () => {
      // A boolean keeps a failure readable: the files are half a megabyte each.
      const isCurrent = committed === renderLexiconData();
      expect(isCurrent, "stale: run `npm run build:lexicon` and commit the result").toBe(true);
    },
    GENERATE_TIMEOUT_MS,
  );

  it("should_stay_inside_the_package_size_budget", () => {
    expect(committed.length).toBeLessThan(MAX_DATA_BYTES);
  });
});
