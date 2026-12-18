import { describe, expect, it } from "vitest";

import { spokenName } from "../../src/core/spoken-name.ts";

/** [project label as shown, what the voice engine should be handed]. */
type Case = readonly [label: string, spoken: string];

function expectAll(cases: readonly Case[]): void {
  for (const [label, spoken] of cases) {
    expect(spokenName(label), label).toBe(spoken);
  }
}

describe("spokenName", () => {
  it("should_split_a_name_made_of_two_run_together_words", () => {
    expectAll([
      ["monostart", "mono start"],
      ["turnbell", "turn bell"],
      ["daycoda", "day coda"],
      ["bobout", "bob out"],
      ["applywren", "apply wren"],
      ["dotfiles", "dot files"],
      ["codepen", "code pen"],
      ["dropbox", "drop box"],
      ["mailchimp", "mail chimp"],
      ["bitbucket", "bit bucket"],
      ["sendgrid", "send grid"],
      ["hubspot", "hub spot"],
      ["cloudflare", "cloud flare"],
      ["coinbase", "coin base"],
      ["datadog", "data dog"],
      ["airtable", "air table"],
      ["wordpress", "word press"],
      ["webpack", "web pack"],
      ["github", "git hub"],
      ["gitlab", "git lab"],
      ["webapp", "web app"],
      ["todoapp", "todo app"],
      ["opencode", "open code"],
    ]);
  });

  it("should_split_into_three_words_when_two_cannot_cover_the_name", () => {
    expectAll([
      ["myjobsearch", "my job search"],
      ["surveymonkeyapp", "survey monkey app"],
    ]);
  });

  it("should_prefer_the_split_with_the_fewest_and_most_common_words", () => {
    expectAll([
      ["stackoverflow", "stack overflow"],
      ["therapistfinder", "therapist finder"],
      ["expertsexchange", "experts exchange"],
      ["penisland", "pen island"],
      ["digitalocean", "digital ocean"],
      ["elasticsearch", "elastic search"],
    ]);
  });

  it("should_spell_out_an_initialism_joined_to_a_word", () => {
    expectAll([
      ["okmary", "O K mary"],
      ["openai", "open A I"],
      ["fastapi", "fast A P I"],
      ["nextjs", "next J S"],
      ["nodejs", "node J S"],
      ["mongodb", "mongo D B"],
      ["myapp", "my app"],
    ]);
  });

  it("should_split_a_made_up_stem_from_the_common_words_after_it", () => {
    expectAll([
      ["kyroniqtech", "kyroniq tech"],
      ["kyroniqapp", "kyroniq app"],
      ["kyroniqsite", "kyroniq site"],
      ["kyroniqtechlabs", "kyroniq tech labs"],
      ["testlifytech", "testlify tech"],
      ["supabase", "supa base"],
      ["zentrixcloud", "zentrix cloud"],
      ["analyticsapp", "analytics app"],
      ["dockerfile", "docker file"],
    ]);
  });

  it("should_spell_an_initialism_stem_before_the_words_after_it", () => {
    expectAll([
      ["vscode", "V S code"],
      ["phpunit", "P H P unit"],
      ["grpcweb", "G R P C web"],
      ["hnrcloud", "H N R cloud"],
    ]);
  });

  it("should_not_split_when_the_unknown_part_comes_after_a_known_word", () => {
    // "test" + "lify" is one coined word, not two; the same shape as shopify.
    expectAll([
      ["testlify", "testlify"],
      ["shopify", "shopify"],
      ["spotify", "spotify"],
      ["netlify", "netlify"],
      ["postgres", "postgres"],
      ["heroku", "heroku"],
      ["linkedin", "linkedin"],
    ]);
  });

  it("should_not_split_off_a_word_ending_or_leave_a_stub_of_a_stem", () => {
    expectAll([
      ["pinterest", "pinterest"],
      ["refactoring", "refactoring"],
      ["chunking", "chunking"],
      ["composable", "composable"],
      ["deduplication", "deduplication"],
      ["tokenization", "tokenization"],
      ["lodash", "lodash"],
      ["zustand", "zustand"],
      ["pytorch", "pytorch"],
      ["accenture", "accenture"],
      ["walmart", "walmart"],
      ["django", "django"],
      ["ecommerce", "ecommerce"],
      ["iphone", "iphone"],
    ]);
  });

  it("should_spell_out_a_standalone_initialism", () => {
    expectAll([
      ["hnr", "H N R"],
      ["ai job search", "A I job search"],
      ["canvas lms", "canvas L M S"],
      ["vs code snippets", "V S code snippets"],
      ["user api", "user A P I"],
      ["my cli", "my C L I"],
      ["css tricks", "C S S tricks"],
      ["html parser", "H T M L parser"],
      ["sql db", "S Q L D B"],
      ["aws infra", "A W S infra"],
      ["next.js", "next.J S"],
      ["ok", "O K"],
    ]);
  });

  it("should_split_camel_case_and_spell_its_capitalised_initialisms", () => {
    expectAll([
      ["MonoStart", "Mono Start"],
      ["myCoolApp", "my Cool App"],
      ["HTMLParser", "H T M L Parser"],
      ["APIClient", "A P I Client"],
      ["OkMary", "O K Mary"],
    ]);
  });

  it("should_leave_ordinary_words_whole_even_when_they_contain_smaller_words", () => {
    expectAll([
      ["together", "together"],
      ["nowhere", "nowhere"],
      ["therapist", "therapist"],
      ["island", "island"],
      ["carpet", "carpet"],
      ["father", "father"],
      ["legend", "legend"],
      ["pageant", "pageant"],
      ["notable", "notable"],
      ["message", "message"],
      ["office", "office"],
      ["target", "target"],
      ["budget", "budget"],
      ["mango", "mango"],
      ["hermit", "hermit"],
      ["sealant", "sealant"],
      ["mushroom", "mushroom"],
      ["butterfly", "butterfly"],
      ["armature", "armature"],
      ["antigravity", "antigravity"],
      ["terraform", "terraform"],
      ["fanatically", "fanatically"],
      ["panelist", "panelist"],
      ["portfolio", "portfolio"],
      ["playground", "playground"],
      ["shipyard", "shipyard"],
      ["webcam", "webcam"],
      ["dashboard", "dashboard"],
      ["sync", "sync"],
      ["rhythm", "rhythm"],
      ["hmm", "hmm"],
    ]);
  });

  it("should_leave_a_made_up_name_alone_when_it_is_not_built_from_words", () => {
    expectAll([
      ["kyroniq", "kyroniq"],
      ["vercel", "vercel"],
      ["figma", "figma"],
      ["zipkin", "zipkin"],
      ["kubernetes", "kubernetes"],
      ["grafana", "grafana"],
      ["prisma", "prisma"],
      ["trello", "trello"],
      ["asana", "asana"],
      ["laravel", "laravel"],
      ["anthropic", "anthropic"],
    ]);
  });

  it("should_only_touch_runs_of_letters_and_keep_everything_between_them", () => {
    expectAll([
      ["my repo, worktree fix auth", "my repo, work tree fix auth"],
      ["daycoda ads parity", "day coda ads parity"],
      ["web3app", "web3app"],
      ["k8s", "k8s"],
      ["v2", "v2"],
      ["", ""],
      ["123", "123"],
      ["café", "café"],
    ]);
  });

  it("should_use_a_pronunciation_the_user_configured_before_any_rule", () => {
    const mine = { kyroniq: "kai ron ick", Together: "to get her", okmary: "okay mary" };
    expect(spokenName("kyroniq site", mine)).toBe("kai ron ick site");
    expect(spokenName("Kyroniq", mine)).toBe("kai ron ick");
    expect(spokenName("together", mine)).toBe("to get her");
    expect(spokenName("okmary", mine)).toBe("okay mary");
  });

  it("should_let_a_user_switch_a_split_off_by_mapping_a_name_to_itself", () => {
    expect(spokenName("monostart", { monostart: "monostart" })).toBe("monostart");
  });

  it("should_ignore_malformed_pronunciation_settings", () => {
    const junk = { monostart: 7, okmary: "", constructor: "x" } as Record<string, unknown>;
    expect(spokenName("monostart okmary", junk)).toBe("mono start O K mary");
    expect(spokenName("monostart", null as unknown as Record<string, unknown>)).toBe("mono start");
    expect(spokenName("monostart", ["x"] as unknown as Record<string, unknown>)).toBe("mono start");
  });

  it("should_return_a_very_long_run_unchanged_without_hanging", () => {
    const long = "ab".repeat(5000);
    expect(spokenName(long)).toBe(long);
  });
});
