/**
 * The vocabulary behind {@link spokenName}: which words a run-together project
 * name may be split into, and which real words must be left whole.
 *
 * English words come from the generated `lexicon-data.ts` (SCOWL word lists,
 * see `scripts/build-lexicon.ts`). Two short hand-kept lists cover what a
 * general dictionary lacks and project names are full of: developer vocabulary
 * and common given names.
 */

import { PART_TIERS, WHOLE_WORDS } from "./lexicon-data.ts";

export interface Lexicon {
  /**
   * Words a name may be split into, with how rare each is (0 = most common).
   * When two splits use the same number of words, the commoner words win.
   */
  partRank: ReadonlyMap<string, number>;
  /** Real words that are never split, on top of every word in `partRank`. */
  whole: ReadonlySet<string>;
}

const TECH_WORDS =
  "admin api app apps async auth awaitable backend blog bot bots callable chat cli cloud " +
  "code config cron crypto data demo dev docs emoji frontend git hashable hasher hashers " +
  "hub infra info intro iterable kit lab labs lib libs login mail meta micro mongo mono " +
  "nano nullable ops pixel pluggable plugin plugins promo proxy repo repos sdk signup " +
  "sudo sync tech todo tool tools util utils web wiki";

const GIVEN_NAMES =
  "aaron adam alan alex alice amanda andrew angela anna anthony arjun arthur ashley " +
  "barbara benjamin betty brian carlos carol charles chris claire daniel david deborah " +
  "dennis diana donald dorothy douglas edward elena elizabeth emily emma eric ethan " +
  "frank gary george grace hannah harry helen henry isaac jack jacob james jane jason " +
  "jean jeff jennifer jessica john jose joseph joshua julia julie karen kate kevin " +
  "kumar laura lena leon linda lisa louis lucas lucy luke maria mark martha martin mary " +
  "matthew megan michael mike nancy nathan nick nina noah oliver olivia oscar pablo " +
  "patrick paul peter philip priya rachel rahul ravi richard robert roger ronald rosa " +
  "ruth ryan sam sandra sara sarah scott sean sharon simon sophia stephen steve steven " +
  "susan thomas timothy tina victor walter wendy william zach";

/** Developer words are everyday words to the people naming repos. */
const TECH_RANK = 1;
/** A given name is a plausible part, but an ordinary word is likelier. */
const NAME_RANK = 3;

/** Build a lexicon from space-separated word tiers (commonest first). */
export function buildLexicon(partTiers: readonly string[], wholeWords: string): Lexicon {
  const partRank = new Map<string, number>();
  const add = (words: string, rank: number): void => {
    for (const word of words.split(" ")) {
      if (word.length > 0 && rank < (partRank.get(word) ?? Infinity)) {
        partRank.set(word, rank);
      }
    }
  };
  partTiers.forEach(add);
  add(TECH_WORDS, TECH_RANK);
  add(GIVEN_NAMES, NAME_RANK);
  return { partRank, whole: new Set(wholeWords.split(" ")) };
}

let cached: Lexicon | null = null;

/** The shipped lexicon, built on first use: only spoken alerts pay for it. */
export function defaultLexicon(): Lexicon {
  cached ??= buildLexicon(PART_TIERS, WHOLE_WORDS);
  return cached;
}
