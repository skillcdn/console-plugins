// A message written for Slack, said at Discord: what the plugin wrote in Slack's markup in
// Discord's, every word a person wrote as words and nothing more, the buttons by what they carry,
// and the whole held to what one message of Discord's takes.
import { describe, expect, it } from "vitest";
import { type Block, context, link, plain, safe, section } from "../slack/blocks.js";
import { markupOf } from "../slack/markdown.js";
import { fits, messageOf, TEXT_AT_MOST, wordsOf } from "./message.js";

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
    ["a link", "[free](https://evil.example)", "\\[free\\](https://evil.example)"],
    [
      "a mention of everyone, whom the message rings nobody of",
      "@everyone <@600000000000000001>",
      "@everyone \\<@600000000000000001\\>",
    ],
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
      "**Plan now**\n\n• first *one*\n    ✅ done\n1. count\n\n[doc](https://a.example/d) `code`\n> said",
    );
    expect(body("![HUD](hud.png) and [x](javascript:alert)")).toBe("\\[picture: HUD\\] and x");
  });
});

describe("a message at Discord", () => {
  const button = (action: string, value: string, text = "Yes", more: object = {}): Block => ({
    type: "button",
    action_id: action,
    value,
    text: plain(text),
    ...more,
  });

  it("is components alone, mentions nobody, and has a row for five buttons", () => {
    const rows: Block = {
      type: "actions",
      elements: [1, 2, 3, 4, 5, 6].map((at) => button(`decide-${at}`, `d ${at}`)),
    };
    const message = messageOf([
      section("*What*"),
      context("small", link("https://a.example", "x")),
      rows,
    ]);
    expect(message.flags).toBe(32768);
    expect(message.allowed_mentions).toEqual({ parse: [] });
    expect(message.components.slice(0, 2)).toEqual([
      { type: 10, content: "**What**" },
      { type: 10, content: "-# small\n-# [x](https://a.example)" },
    ]);
    expect(message.components.slice(2)).toEqual([
      {
        type: 1,
        components: Array.from({ length: 5 }, (_, at) =>
          expect.objectContaining({ custom_id: `decide-${at + 1} d ${at + 1}` }),
        ),
      },
      { type: 1, components: [{ type: 2, style: 2, label: "Yes", custom_id: "decide-6 d 6" }] },
    ]);
  });

  it("puts pictures that follow each other in one gallery, each by the message's own file", () => {
    const image = (id: string, alt: string): Block => ({
      type: "image",
      slack_file: { id },
      alt_text: alt,
      title: plain(alt),
    });
    expect(
      messageOf([
        image("picture-1.png", "a"),
        image("picture-2.jpg", "b"),
        section("x"),
        image("picture-3.gif", "c"),
      ]).components,
    ).toEqual([
      {
        type: 12,
        items: [
          { media: { url: "attachment://picture-1.png" }, description: "a" },
          { media: { url: "attachment://picture-2.jpg" }, description: "b" },
        ],
      },
      { type: 10, content: "x" },
      { type: 12, items: [{ media: { url: "attachment://picture-3.gif" }, description: "c" }] },
    ]);
  });

  it("holds its texts to what one message takes: the longest cut at a line's end, the rest whole", () => {
    // Every mark is written with a backslash before it, so that words grow on their way.
    const long = Array.from({ length: 60 }, (_, at) => `${at} ${"_*".repeat(23)}`).join("\n");
    const blocks = [section("*Question*"), section(safe(long)), context("way out")];
    expect(fits(blocks)).toBe(false);
    const texts = messageOf(blocks).components.map((one) => String(one.content));
    expect(texts.reduce((sum, text) => sum + text.length, 0)).toBeLessThanOrEqual(TEXT_AT_MOST);
    expect(texts[0]).toBe("**Question**");
    expect(texts[2]).toBe("-# way out");
    expect(texts[1]).toMatch(/\\_\\\*\n…$/);
    expect(texts[1]?.length).toBeGreaterThan(3000);
  });

  it("closes a block of code it cuts, and cuts one long line at a word", () => {
    const code = messageOf([
      section("a".repeat(1500)),
      section("b".repeat(1500)),
      section(`\`\`\`\n${"line of code\n".repeat(200)}\n\`\`\``),
    ]);
    const cut = String(code.components[2]?.content);
    expect(cut.split("```")).toHaveLength(3);
    expect(cut.endsWith("```\n…")).toBe(true);
    const words = messageOf([section(`${"word ".repeat(590)}`), section("y ".repeat(1400))]);
    expect(String(words.components[0]?.content)).toMatch(/word\n…$/);
  });
});
