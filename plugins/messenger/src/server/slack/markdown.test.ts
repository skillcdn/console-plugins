// A decision's body in Slack's markup: what Slack draws alike kept, the rest said plainly, every
// word escaped so that only the markup written here is Slack's, and the whole held to a length.
import { describe, expect, it } from "vitest";
import { markupOf } from "./markdown.js";

const words = { picture: (name: string) => `[Picture: ${name}]` };
const said = (markdown: string, max = 2900) => markupOf(markdown, words, max).text;

describe("a body in Slack's markup", () => {
  it("writes the emphasis, the code and the links Slack draws as Slack writes them", () => {
    expect(said("**Bold**, *italic*, _also_, ~~gone~~ and `code`")).toBe(
      "*Bold*, _italic_, _also_, ~gone~ and `code`",
    );
    expect(said("Read [the spec](https://example.test/a?b=1&c=2) first")).toBe(
      "Read <https://example.test/a?b=1&amp;c=2|the spec> first",
    );
    expect(said("See <https://example.test/x>")).toBe("See <https://example.test/x>");
    // Inside code nothing is emphasis, and everything is escaped.
    expect(said("`**a** <b>`")).toBe("`**a** &lt;b&gt;`");
    expect(said("a \\*not italic\\* b")).toBe("a *not italic* b");
  });

  it("puts a tag in place of a call, among the marks, the particles and the cut around it", () => {
    const calls = (markdown: string, ...called: readonly string[]) =>
      called.map((words, at) => {
        const from = markdown.indexOf(words);
        return { at: from, end: from + words.length, markup: `<@U${at}>` };
      });
    const tagged = (markdown: string, called: readonly string[], max = 2900) =>
      markupOf(markdown, { ...words, calls: calls(markdown, ...called) }, max).text;
    expect(tagged("@io님, **@Mira\nFern**께 물어봐요 & go", ["@io", "@Mira\nFern"])).toBe(
      "<@U0>님, *<@U1>*\u200B께 물어봐요 &amp; go",
    );
    expect(tagged("a\r\n\t@io\r\n## @mo\n- @io2", ["@io", "@mo", "@io2"])).toBe(
      "a\n<@U0>\n*<@U1>*\n• <@U2>",
    );
    // Within a link's words and a picture's, and in a picture's address, a call is words.
    expect(tagged("[ask @io](https://a.example) ![by @mo](x.png)", ["@io", "@mo"])).toBe(
      "<https://a.example|ask @io> [Picture: by @mo]",
    );
    // A tag is whole or not there: a line it does not fit is left out, and the first cut before it.
    expect(tagged("one\n@io", ["@io"], 8)).toBe("one");
    expect(tagged("one two @io three", ["@io"], 10)).toBe("one two …");
    // One outside the words, one inside another and one of no length change nothing.
    expect(
      markupOf(
        "@io <a>",
        {
          ...words,
          calls: [
            { at: 0, end: 3, markup: "<@U1>" },
            { at: 1, end: 3, markup: "<@U2>" },
            { at: 4, end: 4, markup: "<@U3>" },
            { at: 5, end: 90, markup: "<@U4>" },
          ],
        },
        2900,
      ).text,
    ).toBe("<@U1> &lt;a&gt;");
  });

  it("reads no control character a person wrote as a call", () => {
    const written = Array.from({ length: 0xa0 }, (_, code) => String.fromCharCode(code)).join("");
    const text = markupOf(
      `@io ${written}`,
      { ...words, calls: [{ at: 0, end: 3, markup: "<@U1>" }] },
      2900,
    ).text;
    expect(text.split("<@U1>")).toHaveLength(2);
  });

  it("keeps an emphasis a Korean particle follows, with a space of no width beside it", () => {
    expect(said("**정책**은 그대로")).toBe("*정책*\u200B은 그대로");
    expect(said("새 **정책**")).toBe("새 *정책*");
    expect(said("x**y**")).toBe("x\u200B*y*");
  });

  it("draws headings, lists, quotes, rules and tables as lines Slack reads", () => {
    const body = [
      "# Where it stands",
      "",
      "",
      "- one **thing**",
      "  - under it",
      "        - deeper still, drawn at the deepest",
      "* [ ] to do",
      "+ [x] done",
      "1. first",
      "2) second",
      "> quoted",
      ">> nested",
      "---",
      "| Option | Cost |",
      "|:--|--:|",
      "| A | `1` |",
      "| B |  |",
      "after",
    ].join("\n");
    expect(said(body)).toBe(
      [
        "*Where it stands*",
        "",
        "• one *thing*",
        "    ◦ under it",
        "            ◦ deeper still, drawn at the deepest",
        "⬜ to do",
        "✅ done",
        "1. first",
        "2) second",
        "> quoted",
        "> nested",
        "———",
        "*Option* | *Cost*",
        "A | `1`",
        "B | ",
        "after",
      ].join("\n"),
    );
    expect(said("## **Bold** heading ##")).toBe("*Bold heading*");
  });

  it("keeps a code block as it was written, escaped, and closes one left open", () => {
    expect(said("```ts\nconst a = <b> && **c**;\n```\nafter")).toBe(
      "```\nconst a = &lt;b&gt; &amp;&amp; **c**;\n```\nafter",
    );
    expect(said("~~~\nopen <!here>")).toBe("```\nopen &lt;!here&gt;\n```");
  });

  it("names a picture by its words, else by its file, since the message cannot show it", () => {
    expect(said("![The HUD at 1080p](hud-1080p.png)")).toBe("[Picture: The HUD at 1080p]");
    expect(said("Before: ![](shots/%ED%99%94%EB%A9%B4.png) and after")).toBe(
      "Before: [Picture: 화면.png] and after",
    );
    expect(said("![<!channel>](x.png)")).toBe("[Picture: &lt;!channel&gt;]");
  });

  it("marks a line that is a picture the message shows alone, and names it anywhere else", () => {
    const asked: string[][] = [];
    const showing = {
      ...words,
      shown: (source: string, alt: string) => {
        asked.push([source, alt]);
        return source.endsWith("hud.png") ? "f1" : null;
      },
    };
    const body = [
      "Before",
      "",
      '  ![The HUD](shots/hud.png "at 1080p")  ',
      "See ![HUD](hud.png) here",
      "> ![HUD](hud.png)",
      "- ![HUD](hud.png)",
      "```",
      "![HUD](hud.png)",
      "```",
      "![Other](other.png)",
    ].join("\n");
    expect(markupOf(body, showing, 2900).text.split("\n")).toEqual([
      "Before",
      "",
      "\u0005f1",
      "See [Picture: HUD] here",
      "> [Picture: HUD]",
      "• [Picture: HUD]",
      "```",
      "![HUD](hud.png)",
      "```",
      "[Picture: Other]",
    ]);
    // Only a line that is a picture alone is asked of, with its words as written.
    expect(asked).toEqual([
      ["shots/hud.png", "The HUD"],
      ["other.png", "Other"],
    ]);
    // A mark can only come from the module: what was written loses its control characters.
    expect(markupOf("\u0005f1", showing, 2900).text).toBe("f1");
  });

  it("reads where a picture is in angle brackets, as the console's page writes a name with a space", () => {
    expect(said("![](<my shot.png>)")).toBe("[Picture: my shot.png]");
    expect(said('Before ![The page](<my shot.png> "at 1080p") after')).toBe(
      "Before [Picture: The page] after",
    );
    // A backslash before a mark is taken off, in brackets and out of them, and no other.
    expect(said("![](<R\\&D \\<draft\\>.png>)")).toBe("[Picture: R&amp;D &lt;draft&gt;.png]");
    expect(said("![](a\\_b.png)")).toBe("[Picture: a_b.png]");
    expect(said("![](<a\\b c.png>)")).toBe("[Picture: a\\b c.png]");
    // Brackets left open, or with one inside, are no address in brackets: read as before.
    expect(said("![](<my shot.png)")).toBe("![](&lt;my shot.png)");
    expect(said("![](<a.png)")).toBe("[Picture: &lt;a.png]");
    expect(said("![](<a<b.png>)")).toBe("[Picture: &lt;a&lt;b.png&gt;]");
    const asked: string[][] = [];
    const showing = {
      ...words,
      shown: (source: string, alt: string) => {
        asked.push([source, alt]);
        return "f1";
      },
    };
    expect(
      markupOf("Before\n\n  ![](<R\\&D shot #2.png>)  \n\nAfter", showing, 2900).text.split("\n"),
    ).toEqual(["Before", "", "\u0005f1", "", "After"]);
    expect(asked).toEqual([["R&D shot #2.png", ""]]);
  });

  it("makes nothing written a mention, a broadcast or a link Slack would read", () => {
    const out = said(
      [
        "<!channel> <!here> <@U0MINSU01> <#C0ABC|general> <https://evil.example|bank> & co",
        "[click](javascript:alert(1)) [js](javascript:alert) [rel](notes/plan) [pipe](https://a.example/x|y) [gt](https://a.example/x>y)",
        "[<!everyone>](https://ok.example)",
      ].join("\n"),
    );
    expect(out).toBe(
      [
        "&lt;!channel&gt; &lt;!here&gt; &lt;@U0MINSU01&gt; &lt;#C0ABC|general&gt; &lt;https://evil.example|bank&gt; &amp; co",
        "[click](javascript:alert(1)) js rel pipe gt",
        "<https://ok.example|&lt;!everyone&gt;>",
      ].join("\n"),
    );
  });

  it("takes control characters out and makes every line end one", () => {
    expect(said("a\u0000b\u0007c\r\nd\re\u009bf\tg")).toBe("a b c\nd\ne f    g");
  });

  it("holds the whole to the length, cut at the end of a line, and says it was cut", () => {
    const lines = Array.from({ length: 200 }, (_, n) => `Line ${n} of the body`);
    const { text, cut } = markupOf(lines.join("\n"), words, 300);
    expect(cut).toBe(true);
    expect(text.length).toBeLessThanOrEqual(300);
    expect(text.endsWith(lines[text.split("\n").length - 1] ?? "")).toBe(true);
    expect(markupOf("short", words, 300)).toEqual({ text: "short", cut: false });
    // A first line longer than all the room is said as far as it goes.
    const long = markupOf(`<${"&".repeat(5000)}`, words, 100);
    expect(long.cut).toBe(true);
    expect(long.text.length).toBeLessThanOrEqual(100);
    expect(long.text.startsWith("&lt;&amp;")).toBe(true);
    expect(long.text.endsWith("…")).toBe(true);
    // A code block the cut falls in is closed within the length.
    const code = markupOf(["```", ...lines].join("\n"), words, 120);
    expect(code.text.endsWith("\n```")).toBe(true);
    expect(code.text.length).toBeLessThanOrEqual(120);
  });

  it("says nothing of a body with nothing in it", () => {
    expect(markupOf("", words, 2900)).toEqual({ text: "", cut: false });
    expect(markupOf("\n \n\t\n", words, 2900)).toEqual({ text: "", cut: false });
  });

  it("stays within the length and Slack's own marks on any text, and quickly on the worst", () => {
    let seed = 7;
    const next = () => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
      return seed;
    };
    const pieces = ["*", "**", "_", "~~", "`", "```", "[", "](", ")", "![", "<", ">", "&", "|"];
    const more = [
      "#",
      "- ",
      "> ",
      "1. ",
      "\n",
      " ",
      "한",
      "a",
      "https://x.example/",
      "\u0000",
      "\\",
    ];
    const all = [...pieces, ...more];
    for (let round = 0; round < 300; round += 1) {
      const text = Array.from({ length: 200 }, () => all[next() % all.length]).join("");
      const { text: out } = markupOf(text, words, 500);
      expect(out.length).toBeLessThanOrEqual(500);
      // Every angle bracket left is a link this module wrote, to an http(s) address.
      for (const match of out.matchAll(/<([^>]*)>?/g)) {
        expect(match[1]).toMatch(/^https?:\/\//);
      }
    }
    const started = performance.now();
    markupOf(`${"**a".repeat(7000)}\n${"*".repeat(20_000)}\n${"[".repeat(20_000)}`, words, 2900);
    markupOf("|".repeat(20_000), words, 2900);
    markupOf(
      `${"![](<".repeat(4000)}\n![](<${"\\a".repeat(10_000)}\n![](<${"a".repeat(20_000)}`,
      words,
      2900,
    );
    expect(performance.now() - started).toBeLessThan(1000);
  });
});
