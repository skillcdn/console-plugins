// A message as Discord draws it. What a message says is written once, as Slack's blocks and in
// Slack's markup (`notices.ts`, `slack/`), and read from there. What it is about, its first block,
// is the message's own text, which is all a phone's notification shows and shows as it was typed:
// so it is said in plain words, with no mark of Discord's and none of a person's left to read, and
// names people by their names: Discord hands over no name of an account that is not in the
// conversation, whose mention the notification would show as a number.
// Everything else stands in cards under it (embeds), a picture in its place at the foot of one,
// and then the buttons, each carrying in its `custom_id` what Slack's carries as its action and
// its value, and the ways to the console as buttons that open an address. In a card the markup is
// read as Slack reads it: the links, the moments and the emphasis this plugin wrote are written
// the way Discord writes them, and every other word is escaped for it, since a person's
// `[here](https://…)`, `||…||` or `# …` would otherwise be a link, a spoiler or a heading of
// Discord's. A message rings nobody, and is held to what Discord takes.
import type { Block } from "../slack/blocks.js";

/** Discord's flag of a message made of components alone, which a text or an embed is no part of. */
const COMPONENTS = 1 << 15;
/** What the texts of one message of components come to at most. */
const COMPONENTS_AT_MOST = 4000;
/** What a message's own text, one card's words and all its cards' come to at most, and how many. */
const TEXT_AT_MOST = 2000;
export const CARD_AT_MOST = 4096;
export const CARDS_AT_MOST = 6000;
const CARDS = 10;
/** The edge of the card of a message that waits for an answer: Discord's own colour. */
const WAITING = 0x5865f2;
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
/** A button that opens an address, and what one takes of it. */
const LINK_STYLE = 5;
const LINK_AT_MOST = 512;

type Component = Readonly<Record<string, unknown>>;

interface Card {
  readonly description?: string;
  readonly image?: { readonly url: string };
  readonly color?: number;
}

/** Nobody is rung by a mention: the one a message mentions is its reader. */
const NOBODY = { parse: [] } as const;

export interface DiscordMessage {
  readonly content: string;
  readonly embeds: readonly Card[];
  readonly components: readonly Component[];
  readonly allowed_mentions: typeof NOBODY;
}

/** A message made of components alone, as 0.17.0 sent every one. */
export interface ComponentsMessage {
  readonly flags: number;
  readonly components: readonly Component[];
  readonly allowed_mentions: typeof NOBODY;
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
/** Someone tagged, by their account at Discord. */
const TAG = /^@(\d{17,20})$/;
/** A line that is one link and nothing else. */
const LINK_ALONE = /^<(https?:\/\/[^|<>\s]+)\|([^<>]+)>$/;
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

/** One thing in angle brackets, as the markup writes a tag, a moment, a link and an address. */
function bracketed(inner: string): string {
  if (TAG.test(inner)) {
    return `<${inner}>`;
  }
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

/** A space of next to no width, which ends what a mark before it would begin. */
const HAIR = "\u200A";
const NO_WIDTH = "\u200B";
/** What two characters begin together at Discord, but for a space of no width between them. */
const PAIRS = /\](?=\()|\|(?=\|)|~(?=~)|<(?=\S)|:(?=\/\/)|@(?=everyone|here)/g;

/**
 * Words that read the same where marks are shown as they are typed, as in a notification, and
 * where Discord reads them, as in the message: what would be a mark is parted by a space nobody
 * sees rather than escaped, since a notification would show the backslash. An underscore at a
 * word's edge alone is escaped, which no space keeps from being one.
 */
const quiet = (text: string): string =>
  text
    .replace(/^(?=\s*[#>*+-])/gm, NO_WIDTH)
    .replaceAll("`", "\u02CB")
    .replace(/\\(?=[^\p{L}\p{N}\s])/gu, `\\${HAIR}`)
    .replace(PAIRS, `$&${NO_WIDTH}`)
    .replace(/\*(?=\S)/g, `*${HAIR}`)
    .replace(/(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])/gu, "\\_");

/** What a message is about, as its own text says it, and where it leads. */
interface Head {
  readonly content: string;
  readonly urls: readonly string[];
}

function headOf(markup: string): Head {
  const urls: string[] = [];
  const said: string[] = [];
  let text = cleared(markup).replace(TOKEN, (whole, code?: string, inner?: string) => {
    const address = ADDRESS.exec(inner ?? "");
    if (address !== null) {
      const url = plainOf(address[1] ?? "");
      urls.push(url);
      said.push(plainOf(address[2] ?? url));
    } else {
      // A moment is the words that stand for it: a notification would show how it is written.
      said.push(plainOf(code ?? inner?.slice(inner.indexOf("|") + 1) ?? whole));
    }
    return `${FROM}${said.length - 1}${TO}`;
  });
  for (const [mark] of EMPHASES) {
    text = text.replace(mark, "$1");
  }
  const content = text
    .replace(JOIN, "")
    .split("\n")
    .map((line) => {
      const quote = line.startsWith("> ") ? "> " : "";
      const words = plainOf(line.slice(quote.length));
      return quote + quiet(words.replace(WRITTEN, (_, at: string) => said[Number(at)] ?? ""));
    })
    .join("\n");
  return { content, urls };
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

/** A button that opens an address. */
const wayTo = (url: string, words: string): Component => ({
  type: BUTTON,
  style: LINK_STYLE,
  label: [...words].slice(0, LABEL_AT_MOST).join(""),
  url,
});

/** A line of context as Discord's small text, a line of it each. */
const smallOf = (block: Block): string =>
  (block.elements as readonly Block[])
    .flatMap((element) => wordsOf(textOf(element)).split("\n"))
    .filter((line) => line.trim().length > 0)
    .map((line) => `-# ${line}`)
    .join("\n");

const rowsOf = (buttons: readonly Component[]): Component[] =>
  Array.from({ length: Math.ceil(buttons.length / BUTTONS_A_ROW) }, (_, row) => ({
    type: ROW,
    components: buttons.slice(row * BUTTONS_A_ROW, (row + 1) * BUTTONS_A_ROW),
  }));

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
      out.push(...rowsOf((block.elements as readonly Block[]).map(buttonOf)));
      continue;
    }
    const content = block.type === "context" ? smallOf(block) : wordsOf(textOf(block.text));
    if (content.trim().length > 0) {
      out.push({ type: TEXT, content });
    }
  }
  return out;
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

/** Texts held to what they come to at most together, the longest cut first and each to `each`. */
function heldTo(texts: readonly string[], each: number, all: number): string[] {
  const held = texts.map((text) => (text.length > each ? cutTo(text, each) : text));
  const over = () => held.reduce((sum, text) => sum + text.length, 0) - all;
  for (let more = over(); more > 0; more = over()) {
    const longest = held.reduce(
      (most, text, at) => (text.length > (held[most] ?? "").length ? at : most),
      0,
    );
    const text = held[longest] ?? "";
    held[longest] = cutTo(text, text.length - more);
  }
  return held;
}

/** What stands under a message's own text: the cards, the buttons pressed, and the ways out. */
interface Under {
  readonly cards: readonly { readonly words: string; readonly image: string | null }[];
  readonly presses: readonly Component[];
  readonly ways: ReadonlyMap<string, string>;
}

/**
 * The blocks under the first as cards: the words that follow each other in one, a picture at its
 * foot, and what follows a picture in the next, but for the last there may be, which takes the
 * rest above its picture. A line after all the words that is one link is a way out, a button.
 */
function underOf(blocks: readonly Block[]): Under {
  const cards: { words: string; image: string | null }[] = [];
  const presses: Component[] = [];
  const ways = new Map<string, string>();
  const last = blocks.findLastIndex((block) => block.type === "section" || block.type === "image");
  const open = (): { words: string; image: string | null } => {
    const card = cards.at(-1);
    if (card !== undefined && (card.image === null || cards.length === CARDS)) {
      return card;
    }
    const next = { words: "", image: null };
    cards.push(next);
    return next;
  };
  blocks.forEach((block, at) => {
    if (block.type === "actions") {
      presses.push(...(block.elements as readonly Block[]).map(buttonOf));
      return;
    }
    if (block.type === "image") {
      open().image = String((block.slack_file as { readonly id?: unknown } | undefined)?.id);
      return;
    }
    const small = block.type === "context";
    const elements = small ? (block.elements as readonly Block[]) : [];
    const alone = elements.length === 1 ? LINK_ALONE.exec(textOf(elements[0])) : null;
    if (at > last && alone !== null && (alone[1] ?? "").length <= LINK_AT_MOST) {
      const url = plainOf(alone[1] ?? "");
      ways.set(url, ways.get(url) ?? plainOf(alone[2] ?? ""));
      return;
    }
    const words = small ? smallOf(block) : wordsOf(textOf(block.text));
    if (words.trim().length > 0) {
      const card = open();
      card.words += card.words.length === 0 ? words : `${small ? "\n" : "\n\n"}${words}`;
    }
  });
  return { cards, presses, ways };
}

/** Whether what blocks say goes into one message whole. */
export function fits(blocks: readonly Block[]): boolean {
  const [head, ...rest] = blocks;
  const words = underOf(rest).cards.map((card) => card.words.length);
  return (
    headOf(textOf(head?.text)).content.length <= TEXT_AT_MOST &&
    words.every((length) => length <= CARD_AT_MOST) &&
    words.reduce((sum, length) => sum + length, 0) <= CARDS_AT_MOST
  );
}

/** The message blocks come to at Discord, `open` what the button to its thing on the console says. */
export function messageOf(blocks: readonly Block[], open: string): DiscordMessage {
  const [first, ...rest] = blocks;
  const head = headOf(textOf(first?.text));
  const { cards, presses, ways } = underOf(rest);
  const words = heldTo(
    cards.map((card) => card.words),
    CARD_AT_MOST,
    CARDS_AT_MOST,
  );
  // What is pressed to answer waits for its reader: its card has an edge, and its buttons a row
  // of their own over the ways out, which any other button stands after.
  const waits = presses.length > 1;
  const about = head.urls.find((url) => url.length <= LINK_AT_MOST);
  const out = [...new Map([...(about === undefined ? [] : [[about, open] as const]), ...ways])].map(
    ([url, said]) => wayTo(url, said),
  );
  return {
    content: head.content.length > TEXT_AT_MOST ? cutTo(head.content, TEXT_AT_MOST) : head.content,
    embeds: cards.map(({ image }, at) => ({
      ...((words[at] ?? "").length === 0 ? {} : { description: words[at] ?? "" }),
      ...(image === null ? {} : { image: { url: `attachment://${image}` } }),
      ...(waits ? { color: WAITING } : {}),
    })),
    components: waits ? [...rowsOf(presses), ...rowsOf(out)] : rowsOf([...out, ...presses]),
    allowed_mentions: NOBODY,
  };
}

/**
 * The same made of components alone: what a message sent so is drawn again as, since Discord takes
 * that from no message it was sent with. Those are 0.17.0's, which ask until their decision is
 * answered, and are kept for ninety days (`discord-asked`).
 */
export function componentsMessage(blocks: readonly Block[]): ComponentsMessage {
  const components = componentsOf(blocks);
  const texts = components.flatMap((one) => (one.type === TEXT ? [String(one.content)] : []));
  const held = heldTo(texts, COMPONENTS_AT_MOST, COMPONENTS_AT_MOST);
  let at = 0;
  return {
    flags: COMPONENTS,
    components: components.map((one) =>
      one.type === TEXT ? { type: TEXT, content: held[at++] ?? "" } : one,
    ),
    allowed_mentions: NOBODY,
  };
}

/** Whether a message is made of components alone, by its flags. */
export const isOfComponents = (flags: number | undefined): boolean =>
  ((flags ?? 0) & COMPONENTS) !== 0;
