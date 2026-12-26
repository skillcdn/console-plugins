// A message written for Slack, said at Discord: what it is about as plain words, which a phone's
// notification shows as they are, the rest in cards in Discord's own markup, every word a person
// wrote as words and nothing more, the buttons by what they carry, and the whole held to what one
// message of Discord's takes.
import { describe, expect, it } from "vitest";
import { type Block, context, link, mention, plain, safe, section } from "../slack/blocks.js";
import { markupOf } from "../slack/markdown.js";
import {
  CARD_AT_MOST,
  CARDS_AT_MOST,
  componentsMessage,
  fits,
  isOfComponents,
  messageOf,
  wordsOf,
} from "./message.js";

const picture = (name: string) => `[picture: ${name}]`;
/** Markdown written on the console, by way of Slack's markup, as every message's body goes. */
const body = (markdown: string) => wordsOf(markupOf(markdown, { picture }, 2900).text);

describe("words at Discord", () => {
  it.each([
    [
      "a link",
      link("https://console.example.test/d/1", "WEB-12 Ship"),
      "[WEB-12 Ship](https://console.example.test/d/1)",
    ],
    [
      "a link whose address holds brackets",
      link("https://a.example/x_(y)", "x"),
      "[x](https://a.example/x_%28y%29)",
    ],
    [
      "a link's words that hold an address",
      link("https://a.example/1", "See https://b.example"),
      "[See https:\u200B//b.example](https://a.example/1)",
    ],
    [
      "a link's words that hold marks, each run between them a link and the marks words",
      link("https://a.example/1", "WEB-12 Ship *the* page"),
      "[WEB-12 Ship](https://a.example/1) \\*[the](https://a.example/1)\\* [page](https://a.example/1)",
    ],
    [
      "a link's words that begin with a mark, and none of what is no word",
      link("https://a.example/1", "[Bug] 3~5일 @everyone?!"),
      "\\[[Bug](https://a.example/1)\\] [3](https://a.example/1)\\~[5일](https://a.example/1) \\@[everyone?!](https://a.example/1)",
    ],
    [
      "a link of marks alone, by its address",
      link("https://a.example/1", "** !"),
      "\\*\\* ! <https://a.example/1>",
    ],
    [
      "a moment, for each reader's own clock",
      "<!date^1766700000^{date_short} {time}|Dec 26, 09:00>",
      "<t:1766700000:f>",
    ],
    ["bold", "*Given to you* · Hana", "**Given to you** · Hana"],
    ["italics and struck", "_soft_ and ~gone~", "*soft* and ~~gone~~"],
    [
      "bold beside a Korean particle, with no space of Slack's",
      "\u200B*배포*\u200B를",
      "**배포**를",
    ],
    [
      "bold around a link",
      `*Your answer: ${link("https://a.example", "Yes")}*`,
      "**Your answer: [Yes](https://a.example)**",
    ],
    ["a quote", "> a &lt;b&gt;", "> a \\<b\\>"],
    ["code", "run `a &lt; b * c`", "run `a < b * c`"],
    [
      "a bare address, as it is",
      "see https://a.example/some_page_here.",
      "see https://a.example/some_page_here.",
    ],
    ["what escaping wrote, read once", "&amp;lt; is safe", "&lt; is safe"],
  ])("says %s", (_what, markup, said) => {
    expect(wordsOf(markup)).toBe(said);
  });

  it("draws a block of code as it is, and what stands around it as words", () => {
    expect(wordsOf("before *it*\n\n```\n- a &lt; _b_\n+ *c*\n```\n# after")).toBe(
      "before **it**\n\n```\n- a < _b_\n+ *c*\n```\n\\# after",
    );
  });

  it.each([
    ["a link", "[free](https://evil.example)", "\\[free\\]\\(https://evil.example)"],
    [
      "a mention of everyone, whom the message rings nobody of",
      "@everyone <@600000000000000001>",
      "\\@everyone \\<@600000000000000001\\>",
    ],
    ["a call to whoever is there, and no address", "@here a@b.example", "\\@here a@b.example"],
    ["a heading", "# loud", "\\# loud"],
    ["small print", "-# small", "\\-# small"],
    ["a list", "- one", "\\- one"],
    ["a spoiler", "||look||", "\\|\\|look\\|\\|"],
    ["code left open", "a ` b", "a \\` b"],
    ["emphasis across words of a name", "snake_case_name 2*3*4", "snake\\_case\\_name 2\\*3\\*4"],
    ["a backslash", "C:\\dir", "C:\\\\dir"],
    ["the marks this module keeps its own places with", "\u0004" + "0\u0005 \u0001x\u0001", "0 x"],
  ])("escapes %s a person wrote", (_what, written, said) => {
    expect(wordsOf(safe(written))).toBe(said);
  });

  it("says a body as the console's page draws it, a person's markup its Markdown alone", () => {
    expect(
      body(
        "## Plan **now**\n\n- first *one*\n  - [x] done\n1. count\n\n[doc](https://a.example/d) `code`\n> said",
      ),
    ).toBe(
      "**Plan now**\n• first *one*\n    ✅ done\n1. count\n\n[doc](https://a.example/d) `code`\n> said",
    );
    expect(body("![HUD](hud.png) and [x](javascript:alert)")).toBe("\\[picture: HUD\\] and x");
  });

  it("links a title's words a few times at most, the rest as words", () => {
    const said = wordsOf(link("https://a.example", "a_b_c_d_e_f_g_h"));
    expect(said.split("](https://a.example)")).toHaveLength(7);
    expect(said.endsWith("[f](https://a.example)\\_g\\_h")).toBe(true);
    // What follows the last of them gives it no other address.
    expect(wordsOf(link("https://a.example", "a_b_c_d_e_f](https://evil.example)"))).toMatch(
      /\[f\]\(https:\/\/a\.example\)\\\]\\\(https:\/\/evil\.example\)$/,
    );
  });

  it("lets no word after a link end it anew, its address another's", () => {
    // Discord takes a `]` into a link's words where another follows, up to the last before a `(`.
    expect(wordsOf(`${link("https://a.example", "WEB-12")}\n&gt; so](https://evil.example)`)).toBe(
      "[WEB-12](https://a.example)\n\\> so\\]\\(https://evil.example)",
    );
  });

  it("puts what stands under a heading right under it, and keeps every other empty line", () => {
    expect(body("one\n\n## Two\n\nthree **four**\n\n**five** six\n\nseven")).toBe(
      "one\n\n**Two**\nthree **four**\n\n**five** six\n\nseven",
    );
    expect(body("```\n*a*\n\nb\n```")).toBe("```\n*a*\n\nb\n```");
  });
});

const button = (action: string, value: string, text = "Yes", more: object = {}): Block => ({
  type: "button",
  action_id: action,
  value,
  text: plain(text),
  ...more,
});
const image = (id: string, alt: string): Block => ({
  type: "image",
  slack_file: { id },
  alt_text: alt,
  title: plain(alt),
});
const said = (blocks: readonly Block[]) => messageOf(blocks, "Open");
/** A message's own text, of the block it is about. */
const textOf = (markup: string) => said([section(markup)]).content;
/** What a person wrote that Discord reads as a mark, found as Discord finds it, escapes aside. */
const READ_AS_MARK =
  /\*\S[^*]*\S?\*|\|\||~~|`|\]\(|:\/\/|<[@#:!/\w]|@everyone|@here|^\s*(?:-#|#{1,3}\s|>\s|[-*+]\s)/m;

describe("what a message at Discord is about", () => {
  it("is plain words, as a notification shows them, its links buttons under it", () => {
    const message = said([
      section(
        `*New comment* · ${safe("Hana_K")}\n${link("https://a.example/t/12", "WEB-12 Ship *the* page")} _soft_\n> See \`npm_run\` at <!date^1766700000^{time}|Dec 26, 09:00> &lt;b&gt;`,
      ),
    ]);
    expect(message.content).toBe(
      "New comment · Hana_K\nWEB-12 Ship *\u200Athe* page soft\n> See npm_run at Dec 26, 09:00 <\u200Bb>",
    );
    expect(message.embeds).toEqual([]);
    expect(message.components).toEqual([
      {
        type: 1,
        components: [{ type: 2, style: 5, label: "Open", url: "https://a.example/t/12" }],
      },
    ]);
    expect(message.allowed_mentions).toEqual({ parse: [] });
  });

  it.each([
    "[free](https://evil.example)",
    "](https://evil.example)",
    "@everyone and @here",
    "<@600000000000000009> <#600000000000000009> <:x:600000000000000009> </link:600000000000000009>",
    "<t:1766700000:R>",
    "# loud",
    "-# small",
    "- one",
    "+ one",
    "* one",
    "> said",
    ">>> said",
    "||look|| |||look|||",
    "~~gone~~",
    "`code` ```code```",
    "**loud** ***loud*** *l*",
    "\\*loud\\* \\\\*loud\\\\*",
  ])("leaves nothing of %j for Discord to read, and no backslash of its own to see", (written) => {
    const slashes = (text: string) => text.split("\\").length;
    for (const markup of [link("https://a.example", written), `x\n${safe(written)}`]) {
      const content = textOf(markup);
      expect(content).not.toMatch(READ_AS_MARK);
      expect(slashes(content)).toBe(slashes(written));
    }
  });

  it("escapes an underscore only where Discord would read it, at a word's edge", () => {
    expect(textOf(link("https://a.example", "snake_case __init__ _x"))).toBe(
      "snake_case \\_\\_init\\_\\_ \\_x",
    );
  });

  it("lets no words of two people make a mark between them", () => {
    expect(textOf(`${link("https://a.example", "[x]")}${safe("(https://evil.example)")}`)).toBe(
      "[x]\u200B(https:\u200B//evil.example)",
    );
  });

  it("mentions an account in a card, ringing nobody, and says as words what a person wrote as one", () => {
    const message = said([
      section("*What* · Hana"),
      section(`${mention("600000000000000001")}님 ${safe("<@600000000000000009>")}`),
      section(`\`${safe("<@600000000000000009>")}\``),
    ]);
    expect(message.embeds).toEqual([
      {
        description: "<@600000000000000001>님 \\<@600000000000000009\\>\n\n`<@600000000000000009>`",
      },
    ]);
    expect(message.allowed_mentions).toEqual({ parse: [] });
  });

  it("is held to what a message's own text takes", () => {
    const long = [section("word ".repeat(590)), section("x")];
    expect(fits(long)).toBe(false);
    expect(said(long).content.length).toBeLessThanOrEqual(2000);
    expect(said(long).content).toMatch(/word\n…$/);
  });
});

describe("what stands under it", () => {
  const rows = (count: number): Block => ({
    type: "actions",
    elements: Array.from({ length: count }, (_, at) => button(`decide-${at + 1}`, `d ${at + 1}`)),
  });
  const choose = context(link("https://a.example/choose", "Choose"));

  it("is a card of what it says, and where it waits for an answer the card has an edge and the ways out a row of their own", () => {
    const message = said([
      section(link("https://a.example", "What")),
      section("*Why*"),
      context("small", link("https://b.example", "x")),
      rows(6),
      choose,
    ]);
    expect(message.embeds).toEqual([
      { description: "**Why**\n-# small\n-# [x](https://b.example)", color: 0x5865f2 },
    ]);
    expect(message.components).toEqual([
      {
        type: 1,
        components: Array.from({ length: 5 }, (_, at) => ({
          type: 2,
          style: 2,
          label: "Yes",
          custom_id: `decide-${at + 1} d ${at + 1}`,
        })),
      },
      { type: 1, components: [{ type: 2, style: 2, label: "Yes", custom_id: "decide-6 d 6" }] },
      {
        type: 1,
        components: [
          { type: 2, style: 5, label: "Open", url: "https://a.example" },
          { type: 2, style: 5, label: "Choose", url: "https://a.example/choose" },
        ],
      },
    ]);
  });

  it("puts the one button of a message that asks nothing beside the ways out, and gives its card no edge", () => {
    const message = said([
      section(link("https://a.example", "What")),
      section("Why"),
      choose,
      { type: "actions", elements: [button("notice-off", "moved", "Off")] },
    ]);
    expect(message.embeds).toEqual([{ description: "Why" }]);
    expect(message.components).toEqual([
      {
        type: 1,
        components: [
          expect.objectContaining({ label: "Open" }),
          expect.objectContaining({ label: "Choose" }),
          { type: 2, style: 2, label: "Off", custom_id: "notice-off moved" },
        ],
      },
    ]);
  });

  it("says a way out once, by its own words, and keeps in the card a link that more follows", () => {
    const more = context(link("https://a.example", "Read on"));
    const links = (blocks: readonly Block[]) =>
      said(blocks).components.flatMap((row) =>
        (row.components as { label: string }[]).map(({ label }) => label),
      );
    const title = section(link("https://a.example", "What"));
    expect(links([title, section("cut…"), more])).toEqual(["Read on"]);
    expect(links([title, more, section("after")])).toEqual(["Open"]);
    expect(said([title, more, section("after")]).embeds).toEqual([
      { description: "-# [Read on](https://a.example)\n\nafter" },
    ]);
    // Discord opens no address longer than it takes from a button.
    const far = `https://a.example/${"x".repeat(500)}`;
    const message = said([section(link(far, "What")), context(link(far, "Read on"))]);
    expect(message.components).toEqual([]);
    expect(message.embeds).toEqual([{ description: `-# [Read on](${far})` }]);
  });

  it("puts each picture at the foot of the card of the words before it, by the message's own file", () => {
    expect(
      said([
        section("What"),
        section("one"),
        image("picture-1.png", "a"),
        image("picture-2.jpg", "b"),
        section("two"),
        image("picture-3.gif", "c"),
        section("end"),
      ]).embeds,
    ).toEqual([
      { description: "one", image: { url: "attachment://picture-1.png" } },
      { image: { url: "attachment://picture-2.jpg" } },
      { description: "two", image: { url: "attachment://picture-3.gif" } },
      { description: "end" },
    ]);
  });

  it("keeps every word past the last card a message takes", () => {
    const many = Array.from({ length: 12 }, (_, at) => [
      section(`words ${at}`),
      image(`picture-${at}.png`, "a"),
    ]).flat();
    const { embeds } = said([section("What"), ...many]);
    expect(embeds).toHaveLength(10);
    expect(embeds[9]?.description).toBe("words 9\n\nwords 10\n\nwords 11");
  });

  it("is held to what cards take, each and together: the longest cut at a line's end, the rest whole", () => {
    // Every mark is written with a backslash before it, so that words grow on their way.
    const long = (lines: number) =>
      section(
        safe(Array.from({ length: lines }, (_, at) => `${at} ${"_*".repeat(23)}`).join("\n")),
      );
    const blocks = [
      section("What"),
      long(60),
      image("picture-1.png", "a"),
      section("short"),
      image("picture-2.png", "b"),
      long(30),
    ];
    expect(fits(blocks)).toBe(false);
    expect(fits([section("What"), long(30)])).toBe(true);
    const words = said(blocks).embeds.map((card) => card.description ?? "");
    expect(words[0]?.length).toBeLessThanOrEqual(CARD_AT_MOST);
    expect(words[0]).toMatch(/\\_\\\*\n…$/);
    expect(words[1]).toBe("short");
    const all = words.reduce((sum, text) => sum + text.length, 0);
    expect(all).toBeLessThanOrEqual(CARDS_AT_MOST);
    expect(all).toBeGreaterThan(CARDS_AT_MOST - 400);
  });

  it("closes a block of code it cuts", () => {
    const { embeds } = said([
      section("What"),
      section("a".repeat(2000)),
      section(`\`\`\`\n${"line of code\n".repeat(200)}\n\`\`\``),
    ]);
    const cut = String(embeds[0]?.description);
    expect(cut.split("```")).toHaveLength(3);
    expect(cut.endsWith("```\n…")).toBe(true);
  });
});

describe("a message sent as components alone, drawn again", () => {
  it("is components alone again, its pictures in a gallery, held to what one takes", () => {
    const message = componentsMessage([
      section("*What*"),
      image("picture-1.png", "a"),
      image("picture-2.jpg", "b"),
      context("small", link("https://a.example", "x")),
      { type: "actions", elements: [button("notice-off", "moved", "Off")] },
    ]);
    expect(isOfComponents(message.flags)).toBe(true);
    expect(message.allowed_mentions).toEqual({ parse: [] });
    expect(message.components).toEqual([
      { type: 10, content: "**What**" },
      {
        type: 12,
        items: [
          { media: { url: "attachment://picture-1.png" }, description: "a" },
          { media: { url: "attachment://picture-2.jpg" }, description: "b" },
        ],
      },
      { type: 10, content: "-# small\n-# [x](https://a.example)" },
      { type: 1, components: [{ type: 2, style: 2, label: "Off", custom_id: "notice-off moved" }] },
    ]);
    const long = componentsMessage([
      section("Q"),
      section("a ".repeat(1400)),
      section("b ".repeat(1400)),
    ]);
    const texts = long.components.map((one) => String(one.content));
    expect(texts[0]).toBe("Q");
    expect(texts.reduce((sum, text) => sum + text.length, 0)).toBeLessThanOrEqual(4000);
    expect([isOfComponents(undefined), isOfComponents(64)]).toEqual([false, false]);
  });
});
