// A message as Discord draws it. What a message says is written once, as Slack's blocks and in
// Slack's markup (`notices.ts`, `slack/`), and read from there: a section is a text, a line of
// context a small one, an image a picture of the message's own files, the buttons rows of five,
// each carrying in its `custom_id` what Slack's carries as its action and its value. The markup is
// read as Slack reads it, so that what Slack draws Discord draws alike: the links, the moments and
// the emphasis this plugin wrote are written the way Discord writes them, and every other word is
// escaped for it, since a person's `[here](https://…)`, `||…||` or `# …` would otherwise be a
// link, a spoiler or a heading of Discord's. A message mentions nobody, and is held to what
// Discord takes: 4,000 characters in all its texts, the longest cut at the end of a line.
import type { Block } from "../slack/blocks.js";

/** Discord's flag of a message made of components alone, which a text or an embed is no part of. */
const COMPONENTS = 1 << 15;
/** What the texts of one message come to at most. */
export const TEXT_AT_MOST = 4000;
const LABEL_AT_MOST = 80;
/** How many links the words of one come to at most: each says the address again. */
const LINKS_AT_MOST = 6;
const BUTTONS_A_ROW = 5;
/** Discord's kinds of component, and of button. */
const ROW = 1;
const BUTTON = 2;
const TEXT = 10;
const GALLERY = 12;
const STYLES: Readonly<Record<string, number>> = { primary: 3, danger: 4 };
const PLAIN_STYLE = 2;

type Component = Readonly<Record<string, unknown>>;

export interface DiscordMessage {
  readonly flags: number;
  readonly components: readonly Component[];
  readonly allowed_mentions: { readonly parse: readonly never[] };
}

/** Marks put in place of what is written already, which no words hold once they are cleared of them. */
const BOLD = "\u0001";
const ITALIC = "\u0002";
const STRUCK = "\u0003";
const FROM = "\u0004";
const TO = "\u0005";
const WRITTEN = new RegExp(`${FROM}(\\d+)${TO}`, "g");
/** Slack's space of no width between a letter and an emphasis, which Discord needs none of. */
const JOIN = /\u200B/g;
const ENTITY = /&(amp|lt|gt);/g;
const ENTITIES: Readonly<Record<string, string>> = { amp: "&", lt: "<", gt: ">" };
/** A block of code on lines of its own, the only one this plugin writes. */
const FENCE = /(?:^|\n)```\n([\s\S]*?)\n```(?=\n|$)/g;
/** A span of code; what stands in angle brackets, which is this plugin's alone; and a bare address. */
const TOKEN = /`([^`\n]+)`|<([^<>\n]+)>|https?:\/\/[^\s<>|`]*[^\s<>|`*_~.,:;!?"')\]]/g;
const MOMENT = /^!date\^(\d{1,12})\^/;
const ADDRESS = /^(https?:\/\/[^|\s]+)(?:\|([\s\S]*))?$/;
/**
 * What Discord would read in words: its marks, a call to everyone or to whoever is there, which it
 * draws as one though it rings nobody, and the `(` that would give a link before it a new address.
 */
const MARKS = /[\\*_~`|[\]<>]|@(?=everyone|here)|(?<=\])\(/g;
/** The marks between two runs of a link's words, with the spaces around them. */
const BETWEEN = /(\s*(?:(?:[\\*_~`|[\]<>]|@(?=everyone|here))\s*)+)/;
/** A heading and the empty lines under it: Discord draws each as high as a line of words. */
const HEADING_GAP = /^(\*[^*\n]+\*)\n(?:[ \t]*\n)+/gm;
/** What begins a heading, a small line or a list where a line begins with it. */
const LINE_START = /^(\s*)([#+-])/;

const emphasis = (mark: "*" | "_" | "~") =>
  new RegExp(
    `(?<![\\p{L}\\p{N}${mark}])[${mark}](?=\\S)([^${mark}\\n]+?)(?<=\\S)[${mark}](?![\\p{L}\\p{N}${mark}])`,
    "gu",
  );
const EMPHASES = [
  [emphasis("*"), BOLD],
  [emphasis("_"), ITALIC],
  [emphasis("~"), STRUCK],
] as const;

/** The control characters taken out of words, their lines kept: the marks above are written after. */
function cleared(text: string): string {
  return [...text]
    .filter((character) => character === "\n" || (character.codePointAt(0) ?? 0) >= 32)
    .join("");
}

const plainOf = (markup: string): string =>
  markup.replace(ENTITY, (_, name: string) => ENTITIES[name] ?? "");

/** Words Discord is to draw as they are, on whatever line. */
const escaped = (text: string): string => text.replace(MARKS, "\\$&");

/**
 * A link. Discord draws the backslash before a mark in a link's words, where it draws none
 * elsewhere, so the marks stand outside: each run of words between them is a link of its own. It
 * ends an address at a bracket, and draws no link whose words hold an address of their own.
 */
function linkOf(url: string, words: string): string {
  const address = url.replaceAll("(", "%28").replaceAll(")", "%29");
  let links = 0;
  const said = words
    .split(BETWEEN)
    .map((part, at) => {
      if (at % 2 === 1) {
        return part.replace(/\S/g, "\\$&");
      }
      // A run of no letter is no link, and neither is one past the last: words, their `(` escaped
      // where the mark before them is a `]`.
      if (links === LINKS_AT_MOST || !/[\p{L}\p{N}]/u.test(part)) {
        return part.replace(/^\(/, "\\(");
      }
      links += 1;
      return `[${part.replaceAll("://", ":\u200B//")}](${address})`;
    })
    .join("");
  return links === 0 ? `${said} <${url}>` : said;
}

/** One thing in angle brackets, as Slack's markup writes a moment, a link and an address. */
function bracketed(inner: string): string {
  const moment = MOMENT.exec(inner);
  if (moment !== null) {
    // Discord writes it to each reader in their own time zone, as Slack does.
    return `<t:${moment[1]}:f>`;
  }
  const address = ADDRESS.exec(inner);
  if (address === null) {
    return escaped(plainOf(`<${inner}>`));
  }
  const url = plainOf(address[1] ?? "");
  const words = plainOf(address[2] ?? "").trim();
  return words.length === 0 ? `<${url}>` : linkOf(url, words);
}

function lineOf(line: string): string {
  const quote = line.startsWith("> ") ? "> " : "";
  const written: string[] = [];
  let text = line.slice(quote.length).replace(TOKEN, (whole, code?: string, inner?: string) => {
    written.push(
      code !== undefined
        ? `\`${plainOf(code)}\``
        : inner !== undefined
          ? bracketed(inner)
          : plainOf(whole),
    );
    return `${FROM}${written.length - 1}${TO}`;
  });
  for (const [mark, kept] of EMPHASES) {
    text = text.replace(mark, `${kept}$1${kept}`);
  }
  return (
    quote +
    escaped(plainOf(text.replace(JOIN, "")))
      .replace(LINE_START, "$1\\$2")
      .replaceAll(BOLD, "**")
      .replaceAll(ITALIC, "*")
      .replaceAll(STRUCK, "~~")
      .replace(WRITTEN, (_, at: string) => written[Number(at)] ?? "")
  );
}

/** Slack's markup, as this plugin writes it, in Discord's. */
export function wordsOf(markup: string): string {
  const said = cleared(markup);
  const out: string[] = [];
  let from = 0;
  const lines = (text: string) => {
    if (text.length > 0) {
      out.push(text.replace(HEADING_GAP, "$1\n").split("\n").map(lineOf).join("\n"));
    }
  };
  for (const fence of said.matchAll(FENCE)) {
    lines(said.slice(from, fence.index));
    out.push(`\`\`\`\n${plainOf(fence[1] ?? "")}\n\`\`\``);
    from = fence.index + fence[0].length + 1;
  }
  lines(said.slice(from));
  return out.join("\n");
}

const textOf = (value: unknown): string => {
  const text = (value as { readonly text?: unknown } | null)?.text;
  return typeof text === "string" ? text : "";
};

/** A button, what it carries to the endpoint its action and its value, as Slack's press says them. */
function buttonOf(element: Block): Component {
  return {
    type: BUTTON,
    style: STYLES[String(element.style ?? "")] ?? PLAIN_STYLE,
    label: [...textOf(element.text)].slice(0, LABEL_AT_MOST).join(""),
    custom_id: `${String(element.action_id)} ${String(element.value ?? "")}`.trim(),
  };
}

/** Consecutive pictures stand side by side in one gallery, each by the file of the message it is. */
function galleryItem(block: Block): Component {
  const { id } = (block.slack_file ?? {}) as { readonly id?: unknown };
  return {
    media: { url: `attachment://${String(id)}` },
    description: String(block.alt_text ?? "").slice(0, 1024),
  };
}

function componentsOf(blocks: readonly Block[]): Component[] {
  const out: Component[] = [];
  let pictures: Component[] | null = null;
  for (const block of blocks) {
    if (block.type === "image") {
      if (pictures === null) {
        pictures = [];
        out.push({ type: GALLERY, items: pictures });
      }
      pictures.push(galleryItem(block));
      continue;
    }
    pictures = null;
    if (block.type === "actions") {
      const buttons = (block.elements as readonly Block[]).map(buttonOf);
      for (let at = 0; at < buttons.length; at += BUTTONS_A_ROW) {
        out.push({ type: ROW, components: buttons.slice(at, at + BUTTONS_A_ROW) });
      }
      continue;
    }
    const content =
      block.type === "context"
        ? (block.elements as readonly Block[])
            .flatMap((element) => wordsOf(textOf(element)).split("\n"))
            .filter((line) => line.trim().length > 0)
            .map((line) => `-# ${line}`)
            .join("\n")
        : wordsOf(textOf(block.text));
    if (content.trim().length > 0) {
      out.push({ type: TEXT, content });
    }
  }
  return out;
}

const contentOf = (component: Component): string =>
  component.type === TEXT ? String(component.content) : "";

const lengthOf = (components: readonly Component[]): number =>
  components.reduce((sum, component) => sum + contentOf(component).length, 0);

/** Whether what blocks say goes into one message whole. */
export function fits(blocks: readonly Block[]): boolean {
  return lengthOf(componentsOf(blocks)) <= TEXT_AT_MOST;
}

/**
 * Words held to a length: cut at the end of a line where one ends in their second half and at a
 * word otherwise, with a block of code closed.
 */
function cutTo(content: string, most: number): string {
  const kept = content.slice(0, Math.max(0, most - 6));
  const line = kept.lastIndexOf("\n");
  const end = line * 2 >= kept.length ? line : Math.max(line, kept.lastIndexOf(" "));
  const whole = end > 0 ? kept.slice(0, end) : kept;
  const open = whole.split("\n").filter((line) => line.startsWith("```")).length % 2 === 1;
  return `${whole}${open ? "\n```" : ""}\n…`;
}

/** The message blocks come to at Discord. */
export function messageOf(blocks: readonly Block[]): DiscordMessage {
  const components = componentsOf(blocks);
  for (let over = lengthOf(components) - TEXT_AT_MOST; over > 0; ) {
    let longest = 0;
    components.forEach((component, at) => {
      if (contentOf(component).length > contentOf(components[longest] as Component).length) {
        longest = at;
      }
    });
    const content = contentOf(components[longest] as Component);
    components[longest] = { type: TEXT, content: cutTo(content, content.length - over) };
    over = lengthOf(components) - TEXT_AT_MOST;
  }
  return { flags: COMPONENTS, components, allowed_mentions: { parse: [] } };
}
