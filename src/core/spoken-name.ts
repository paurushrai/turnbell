/**
 * Turn a project label into the text handed to the voice engine.
 *
 * Voice engines read a run-together name as one unknown word and guess at it:
 * "monostart" loses its word boundary and "okmary" becomes "ock-mary". The fix
 * is to hand the engine the words the name was built from: "mono start",
 * "O K mary". Spoken form only. The label shown in a notification, the event
 * log and webhook payloads is never changed.
 *
 * Each run of letters is handled on its own, first rule that applies wins:
 *
 * 1. a pronunciation the user configured;
 * 2. a known initialism is spelled out ("api" becomes "A P I");
 * 3. a real word is left alone, even when smaller words hide in it
 *    ("together" is not "to get her");
 * 4. a name that is entirely made of known words is split into them;
 * 5. a made-up stem followed by common words is split after the stem
 *    ("kyroniqtech" becomes "kyroniq tech");
 * 6. a short run with no vowel is spelled out ("hnr" becomes "H N R");
 * 7. anything else is left for the voice engine, unchanged.
 *
 * A wrong split is worse than none, so rule 5 is deliberately narrow. The
 * unknown part must come first: a known word followed by leftovers is how
 * "testlify" and "shopify" are built, and "test lify" is not what anyone says.
 */

import type { Lexicon } from "./lexicon.ts";
import { defaultLexicon } from "./lexicon.ts";

/** `voice.pronunciations` from config: lower-cased word to spoken text. Not validated. */
export type Pronunciations = Readonly<Record<string, unknown>>;

const LETTER_RUN = /[A-Za-z]+/g;
const LOWER_TO_UPPER = /([a-z])([A-Z])/g;
/** The boundary inside "HTMLParser": the last capital starts the next word. */
const CAPS_TO_WORD = /([A-Z]+)([A-Z][a-z])/g;
/** `y` counts: "sync", "rhythm" and "my" are words, not initialisms. */
const VOWEL = /[aeiouy]/;
/** Longer runs are not names anyone says; this also bounds the split search. */
const MAX_RUN_LETTERS = 40;
const MIN_PART_LETTERS = 3;
const MAX_VOWELLESS_LETTERS = 5;
const SPELLED_SEPARATOR = " ";

/** Initialisms that contain a vowel, so rule 5 cannot find them. */
const INITIALISMS: ReadonlySet<string> = new Set(
  "ai api aws ci cli etl erp faq id ide io ios iot ip kpi kyc ocr ok os qa seo ui url ux".split(" "),
);

/**
 * Two-letter parts allowed in a split, and only at the start or end of a name
 * ("okmary", "nextjs"). Short common words ("in", "to", "as") are left out on
 * purpose: they make almost any string splittable.
 */
const EDGE_PARTS: ReadonlySet<string> = new Set(
  "ai db go hq id io iq js ml my ok os qa ts tv ui up ux vs".split(" "),
);
const EDGE_PART_RANK = 3;
/** Rarer than every tier of part words. */
const WHOLE_WORD_RANK = 5;
const MIN_SPELLED_LETTERS = 2;

/** The made-up part of a name must be long enough to be a name of its own. */
const MIN_STEM_LETTERS = 4;
/** Rule 5 only splits off everyday words (the two commonest tiers, and tech words). */
const MAX_NAMING_RANK = 1;
/** Three-letter words allowed after a made-up stem ("kyroniqapp"). */
const SHORT_NAMING_WORDS: ReadonlySet<string> = new Set(
  "api app bot dev git hub kit lab lib ops sdk web".split(" "),
);
/**
 * Common words that are also word endings. After an unknown stem they are far
 * more often the tail of one word ("refacto-ring", "compos-able") than a second
 * word, and splitting there changes how the ending sounds.
 */
const WORD_ENDINGS: ReadonlySet<string> = new Set(
  "able ably ages ally ants hers ions lies ours ties".split(" "),
);
const ING_ENDING = /^[a-z]ings?$/;

type RankOf = (part: string, isAtEdge: boolean) => number | undefined;

interface Split {
  parts: string[];
  rankSum: number;
}

function spellOut(word: string): string {
  return word.toUpperCase().split("").join(SPELLED_SEPARATOR);
}

function isSpelled(word: string): boolean {
  const isShortEnough = word.length >= MIN_SPELLED_LETTERS && word.length <= MAX_VOWELLESS_LETTERS;
  return INITIALISMS.has(word) || (isShortEnough && !VOWEL.test(word));
}

function partRank(lexicon: Lexicon): RankOf {
  return (part, isAtEdge) => {
    if (part.length >= MIN_PART_LETTERS) {
      // A kept-whole word is a part too, or "therapistfinder" loses "therapist".
      return lexicon.partRank.get(part) ?? (lexicon.whole.has(part) ? WHOLE_WORD_RANK : undefined);
    }
    return isAtEdge && EDGE_PARTS.has(part) ? EDGE_PART_RANK : undefined;
  };
}

/** Rule 5's stricter vocabulary: everyday words that are not word endings. */
function namingRank(lexicon: Lexicon): RankOf {
  return (part) => {
    if (part.length === MIN_PART_LETTERS) {
      return SHORT_NAMING_WORDS.has(part) ? MAX_NAMING_RANK : undefined;
    }
    if (part.length < MIN_PART_LETTERS || WORD_ENDINGS.has(part) || ING_ENDING.test(part)) {
      return undefined;
    }
    const rank = lexicon.partRank.get(part);
    return rank !== undefined && rank <= MAX_NAMING_RANK ? rank : undefined;
  };
}

function isBetter(candidate: Split, current: Split | undefined): boolean {
  if (current === undefined || candidate.parts.length !== current.parts.length) {
    return current === undefined || candidate.parts.length < current.parts.length;
  }
  return candidate.rankSum < current.rankSum;
}

/**
 * The best way to cut `word` into parts `rankOf` accepts, or `null` when no cut
 * covers all of it. Fewest parts wins, then the commonest words: "pen island"
 * beats the other reading. `best[i]` is the best cut of the first `i` letters.
 */
function cover(word: string, rankOf: RankOf): string[] | null {
  const best: (Split | undefined)[] = [{ parts: [], rankSum: 0 }];
  for (let end = 1; end <= word.length; end += 1) {
    for (let start = 0; start < end; start += 1) {
      const prefix = best[start];
      const part = word.slice(start, end);
      const rank = rankOf(part, start === 0 || end === word.length);
      if (prefix === undefined || rank === undefined) {
        continue;
      }
      const candidate = { parts: [...prefix.parts, part], rankSum: prefix.rankSum + rank };
      if (isBetter(candidate, best[end])) {
        best[end] = candidate;
      }
    }
  }
  return best[word.length]?.parts ?? null;
}

/**
 * Rule 5: `[stem, ...words]`, or `null`. Only the longest run of naming words
 * at the end counts. If what it leaves is too short to be a stem, nothing is
 * split: "pinterest" ends in "interest", which leaves "p", so it stays whole
 * and never falls back to "pinte rest".
 */
function splitOffStem(word: string, lexicon: Lexicon): string[] | null {
  const rankOf = namingRank(lexicon);
  for (let cut = 1; cut <= word.length - MIN_PART_LETTERS; cut += 1) {
    const words = cover(word.slice(cut), rankOf);
    if (words !== null) {
      const stem = word.slice(0, cut);
      const isInitialism = stem.length >= MIN_PART_LETTERS && isSpelled(stem);
      return stem.length >= MIN_STEM_LETTERS || isInitialism ? [stem, ...words] : null;
    }
  }
  return null;
}

/** Rules 4 and 5: the parts to say, or `null` to leave the word alone. */
function splitWord(word: string, lexicon: Lexicon): string[] | null {
  const known = cover(word, partRank(lexicon));
  return known !== null && known.length > 1 ? known : splitOffStem(word, lexicon);
}

/** Rules 2 to 7 for one lower-case word. Returns `word` itself when unchanged. */
export function spokenWord(word: string, lexicon: Lexicon): string {
  if (INITIALISMS.has(word)) {
    return spellOut(word);
  }
  if (word.length < MIN_PART_LETTERS) {
    return isSpelled(word) ? spellOut(word) : word;
  }
  if (lexicon.partRank.has(word) || lexicon.whole.has(word)) {
    return word;
  }
  const parts = splitWord(word, lexicon);
  if (parts !== null) {
    return parts.map((part) => (isSpelled(part) ? spellOut(part) : part)).join(" ");
  }
  return isSpelled(word) ? spellOut(word) : word;
}

function configured(word: string, pronunciations: ReadonlyMap<string, string>): string | undefined {
  return pronunciations.get(word.toLowerCase());
}

/** The usable entries of a config value, keyed in lower case. */
export function usablePronunciations(
  pronunciations: Pronunciations | null | undefined,
): Map<string, string> {
  const out = new Map<string, string>();
  if (pronunciations === null || typeof pronunciations !== "object") {
    return out;
  }
  for (const [word, spoken] of Object.entries(pronunciations)) {
    if (typeof spoken === "string" && spoken.trim().length > 0) {
      out.set(word.toLowerCase(), spoken);
    }
  }
  return out;
}

function spokenRun(run: string, mine: ReadonlyMap<string, string>, lexicon: Lexicon): string {
  if (run.length > MAX_RUN_LETTERS) {
    return run;
  }
  const whole = configured(run, mine);
  if (whole !== undefined) {
    return whole;
  }
  const pieces = run.replace(LOWER_TO_UPPER, "$1 $2").replace(CAPS_TO_WORD, "$1 $2").split(" ");
  return pieces
    .map((piece) => {
      const lower = piece.toLowerCase();
      const spoken = configured(piece, mine) ?? spokenWord(lower, lexicon);
      // An untouched piece keeps its casing: engines read "Start" and "NASA" well.
      return spoken === lower ? piece : spoken;
    })
    .join(" ");
}

/**
 * The spoken form of a project label. Reachable from an agent hook, so it never
 * throws: on any failure the label is spoken as it is.
 */
export function spokenName(
  label: string,
  pronunciations?: Pronunciations | null,
  lexicon?: Lexicon,
): string {
  try {
    const mine = usablePronunciations(pronunciations);
    const words = lexicon ?? defaultLexicon();
    return label.replace(LETTER_RUN, (run) => spokenRun(run, mine, words));
  } catch {
    return label;
  }
}
