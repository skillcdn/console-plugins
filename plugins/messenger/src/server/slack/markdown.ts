// A decision's body, written in Markdown on the console, said in a Slack message in Slack's own
// markup: what Slack draws alike kept (bold, italics, struck through, code, a quote, a link), a
// heading in bold, a list with its bullets, a table a row a line, and a picture by its name, since
// a message cannot show a file of the console's: but a picture on a line of its own that the
// message shows itself, from a copy in Slack, is a line of its own marked for it, which the message
// puts the picture in place of; and a call to someone, which a messenger they have an account in tags
// them by. Every word is escaped first, as everything a
// person writes is here (`safe`): Slack reads `<`, `>` and `&` as the start of a mention, a link or
// a broadcast, so the only markup Slack reads is what this module writes. A link is kept where it
// leads to an http(s) address, and is its words alone otherwise. What it writes is held to a
// length, cut at the end of a line.
import { safe } from "./blocks.js";

/** A call in the body, from its `@` to its end, and the markup that tags whom it calls. */
export interface Call {
  readonly at: number;
  readonly end: number;
  readonly markup: string;
}

export interface MarkupWords {
  /** A picture of the body, by its words or else its file's name. */
  readonly picture: (name: string) => string;
  /**
   * The key of a picture the message shows itself, for a line that is that picture alone, by
   * where it is and its words; null where it is named as any other.
   */
  readonly shown?: (source: string, words: string) => string | null;
  /** The calls to say as tags, where they stand as words of the text; every other is as written. */
  readonly calls?: readonly Call[];
}

/**
 * The start of a line of what `markupOf` writes that stands for a picture the message shows, its
 * key after it: a control character, which no line holds once tidied.
 */
export const SHOWN = "\u0005";

export interface Markup {
  readonly text: string;
  /** Whether some of the body was left out to keep to the length. */
  readonly cut: boolean;
}

const FENCE = /^ {0,3}(`{3,}|~{3,})/;
const HEADING = /^ {0,3}#{1,6}[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/;
const RULE = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const QUOTE = /^ {0,3}>/;
const BULLET = /^([ \t]*)[-*+][ \t]+(?:\[([ xX])\][ \t]+)?(.*)$/;
const NUMBERED = /^([ \t]*)(\d{1,9})([.)])[ \t]+(.*)$/;
const TABLE_ROW = /^ {0,3}\|/;
const TABLE_RULE = /^ {0,3}\|?[ \t]*:?-+:?[ \t]*(?:\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*$/;
/**
 * A line that is a picture and nothing else. Where it is stands in angle brackets, which hold a
 * space, as the console's page writes the name of a file that has one, or bare.
 */
const PICTURE_ALONE =
  /^ {0,3}!\[([^\]\n]*)\]\((?:<((?:[^<>\\\n]|\\.)*)>|([^()\s]*))(?:[ \t]+"[^"\n]*")?\)[ \t]*$/;
/**
 * The marks within a line, outside of which the words are escaped and their emphasis written as
 * Slack writes it: a code span, a picture, a link, and an address in angle brackets.
 */
const INLINE =
  /`([^`\n]+)`|!\[([^\]\n]*)\]\((?:<((?:[^<>\\\n]|\\.)*)>|([^()\s]*))(?:[ \t]+"[^"\n]*")?\)|\[([^\]\n]+)\]\(([^()\s]+)(?:[ \t]+"[^"\n]*")?\)|<(https?:\/\/[^\s<>|]+)>/g;
/** A mark Markdown reads as the mark alone where a backslash is written before it. */
const AFTER_BACKSLASH = /\\([!-/:-@[-`{-~])/g;
/** An address a link may lead to: http(s), with nothing Slack would read as the link's end. */
const WEB = /^https?:\/\/[^\s<>|"]+$/i;
const ADDRESS_AT_MOST = 2000;
/** How deep a list is drawn, its levels beyond drawn at the deepest. */
const LEVELS_AT_MOST = 3;
/**
 * Placeholders kept apart from what was written, which holds no control character once tidied:
 * the bold Slack writes with `*`, and the marks a backslash wrote as they are.
 */
const BOLD = "\u0001";
const KEPT: Readonly<Record<string, string>> = { "*": "\u0002", _: "\u0003", "~": "\u0004" };
/**
 * A letter or a digit beside an emphasis, which Slack reads as the middle of a word and draws the
 * marks of as they are: a space of no width between them lets it draw the emphasis, as in Korean,
 * where a particle follows the word it emphasises.
 */
const WORDISH = /[\p{L}\p{N}]/u;
const JOIN = "\u200B";

/**
 * The control characters a call stands as while its line is written, one for each it is told by,
 * which nothing a person wrote holds once tidied: so that a tag is escaped nowhere and cut nowhere.
 */
const CALL_MARKS = [
  ...Array.from({ length: 0x12 }, (_, at) => String.fromCharCode(0x0e + at)),
  ...Array.from({ length: 0x20 }, (_, at) => String.fromCharCode(0x80 + at)),
];
const CALL_MARK = new RegExp(`[${CALL_MARKS.join("")}]`, "g");

/** The body with its line ends made one, a tab four spaces and control characters taken out. */
function tidy(markdown: string): string {
  return [...markdown.replace(/\r\n?/g, "\n").replaceAll("\t", "    ")]
    .map((character) => {
      const code = character.codePointAt(0) ?? 0;
      return character === "\n" ? "\n" : code < 32 || (code >= 127 && code < 160) ? " " : character;
    })
    .join("");
}

/** A body tidied, its calls each a mark, and what a mark is said as: the tag, or the words written. */
interface Called {
  readonly body: string;
  readonly tagged: (text: string) => string;
  readonly written: (text: string) => string;
}

function withCalls(markdown: string, calls: readonly Call[]): Called {
  const marks = new Map<string, { readonly markup: string; readonly words: string }>();
  const markOf = new Map<string, string>();
  let body = "";
  let from = 0;
  for (const { at, end, markup } of [...calls].sort((a, b) => a.at - b.at)) {
    if (at < from || end <= at || end > markdown.length) {
      continue;
    }
    const words = tidy(markdown.slice(at, end)).replace(/\s+/g, " ");
    const mark = markOf.get(`${markup} ${words}`) ?? CALL_MARKS[markOf.size];
    if (mark === undefined) {
      continue;
    }
    markOf.set(`${markup} ${words}`, mark);
    marks.set(mark, { markup, words });
    body += tidy(markdown.slice(from, at)) + mark;
    from = end;
  }
  return {
    body: body + tidy(markdown.slice(from)),
    tagged: (text) => text.replace(CALL_MARK, (mark) => marks.get(mark)?.markup ?? ""),
    written: (text) => text.replace(CALL_MARK, (mark) => marks.get(mark)?.words ?? ""),
  };
}

/** An emphasis by its mark, a space of no width where a letter or a digit stands beside it. */
function marked(mark: string, inner: string, before: string, after: string): string {
  return `${WORDISH.test(before) ? JOIN : ""}${mark}${inner}${mark}${WORDISH.test(after) ? JOIN : ""}`;
}

/** Emphasis as Slack writes it, in words escaped already: bold `*`, italics `_`, struck `~`. */
function emphasis(text: string, plain: boolean): string {
  const emphasise =
    (mark: string) =>
    (whole: string, inner: string, at: number, all: string): string =>
      plain ? inner : marked(mark, inner, all[at - 1] ?? "", all[at + whole.length] ?? "");
  let out = text.replace(/\\([*_~])/g, (_, mark: string) => KEPT[mark] ?? mark);
  out = out
    .replace(/\*\*(?=\S)([^*]+?)(?<=\S)\*\*/g, emphasise(BOLD))
    .replace(/__(?=\S)([^_]+?)(?<=\S)__/g, emphasise(BOLD))
    .replace(/~~(?=\S)([^~]+?)(?<=\S)~~/g, emphasise("~"))
    .replace(/(?<![*\w])\*(?=\S)([^*]+?)(?<=\S)\*(?![*\w])/g, emphasise("_"))
    .replaceAll(BOLD, "*");
  for (const [mark, kept] of Object.entries(KEPT)) {
    out = out.replaceAll(kept, mark);
  }
  return out;
}

/** Words as Markdown reads them where a backslash is written before a mark: the mark alone. */
export function unescaped(text: string): string {
  return text.replace(AFTER_BACKSLASH, "$1");
}

/** Where a picture is, as it was written in angle brackets or bare, read as Markdown reads it. */
function whereOf(bracketed: string | undefined, bare: string | undefined): string {
  return unescaped(bracketed ?? bare ?? "");
}

/** A picture's name: its words, else the last part of where it is. */
function pictureName(words: string, source: string): string {
  const said = words.trim();
  if (said.length > 0) {
    return said;
  }
  const last = source.slice(source.lastIndexOf("/") + 1);
  try {
    return decodeURIComponent(last);
  } catch {
    return last;
  }
}

/**
 * A line's words in Slack's markup: the marks it keeps written as Slack writes them, every other
 * word escaped. `plain` drops emphasis, for a line Slack shows in bold already. A call is a tag
 * among the words, and as it was written in a link's or a picture's, which hold no tag.
 */
function inline(text: string, words: MarkupWords, called: Called, plain = false): string {
  const said = (part: string) => called.tagged(emphasis(safe(part), plain));
  let out = "";
  let from = 0;
  for (const match of text.matchAll(INLINE)) {
    out += said(text.slice(from, match.index));
    from = match.index + match[0].length;
    const [, code, alt, bracketed, source, label, address, bare] = match.map((part) =>
      part === undefined ? undefined : called.written(part),
    );
    if (code !== undefined) {
      out += `\`${safe(code)}\``;
    } else if (alt !== undefined) {
      out += safe(words.picture(pictureName(alt, whereOf(bracketed, source))));
    } else if (label !== undefined) {
      out +=
        address !== undefined && WEB.test(address) && address.length <= ADDRESS_AT_MOST
          ? `<${address.replaceAll("&", "&amp;")}|${emphasis(safe(label), true)}>`
          : emphasis(safe(label), plain);
    } else if (bare !== undefined) {
      out +=
        bare.length <= ADDRESS_AT_MOST ? `<${bare.replaceAll("&", "&amp;")}>` : safe(`<${bare}>`);
    }
  }
  return out + said(text.slice(from));
}

/** A table's row as its cells, the pipes at its ends taken off. */
function cellsOf(row: string): string[] {
  return row
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

/** A list's level by how far its line is indented, two spaces a level. */
function levelOf(indent: string): number {
  return Math.min(Math.floor(indent.length / 2), LEVELS_AT_MOST);
}

/** The words of a line Slack's markup cannot hold whole, escaped, as many as `room` takes. */
function fitted(text: string, room: number, called: Called): string {
  let out = "";
  for (const character of text) {
    const next = called.tagged(safe(character));
    if (out.length + next.length > room - 1) {
      break;
    }
    out += next;
  }
  return `${out}…`;
}

/**
 * The body in Slack's markup, its lines as they were written and the blank lines between its
 * paragraphs one, held to `max` characters: a line that would go past it is left out with every
 * line after it, a code block open then closed, and `cut` says so.
 */
export function markupOf(markdown: string, words: MarkupWords, max: number): Markup {
  const called = withCalls(markdown, words.calls ?? []);
  const inlined = (text: string, plain = false) => inline(text, words, called, plain);
  // A line longer than all the room there is cannot fit: it is read no further than that.
  const lines = called.body.split("\n").map((line) => line.slice(0, max + 1));
  const out: string[] = [];
  let length = 0;
  let fence: string | undefined;
  let cut = false;
  /** Adds a line where it fits, with room kept to close a code block that is open. */
  const add = (line: string, source: string): boolean => {
    const room = max - length - (out.length > 0 ? 1 : 0) - (fence === undefined ? 0 : 4);
    if (line.length <= room) {
      length += line.length + (out.length > 0 ? 1 : 0);
      out.push(line);
      return true;
    }
    // The first line alone too long is said as far as it goes, in plain words.
    if (out.length === 0 && room > 1) {
      out.push(fitted(source.trim(), room, called));
    }
    cut = true;
    return false;
  };
  const blank = () => {
    if (out.length > 0 && out.at(-1) !== "") {
      length += 1;
      out.push("");
    }
  };
  /** Each kind of line, said in Slack's markup; whether it fitted. */
  const said = (source: string): boolean => {
    const alone = PICTURE_ALONE.exec(called.written(source));
    const key =
      alone === null ? null : (words.shown?.(whereOf(alone[2], alone[3]), alone[1] ?? "") ?? null);
    if (key !== null) {
      return add(`${SHOWN}${key}`, source);
    }
    const heading = HEADING.exec(source);
    if (heading !== null) {
      const title = inlined(heading[1] ?? "", true).trim();
      return title.length === 0 || add(`*${title}*`, source);
    }
    if (RULE.test(source)) {
      return add("———", source);
    }
    if (QUOTE.test(source)) {
      // Slack draws one level of quote, whatever was nested.
      return add(`> ${inlined(source.replace(/^(?: {0,3}>[ \t]?)+/, ""))}`, source);
    }
    const bullet = BULLET.exec(source);
    if (bullet !== null) {
      const level = levelOf(bullet[1] ?? "");
      // A task item's two marks are both Slack's emoji, so that they match: a ballot box with a
      // check it draws as one, beside an empty box it leaves as a letter.
      const mark =
        bullet[2] === undefined ? (level === 0 ? "•" : "◦") : bullet[2] === " " ? "⬜" : "✅";
      return add(`${"    ".repeat(level)}${mark} ${inlined(bullet[3] ?? "")}`, source);
    }
    const numbered = NUMBERED.exec(source);
    if (numbered !== null) {
      const level = levelOf(numbered[1] ?? "");
      const [, , number, after, rest] = numbered;
      return add(`${"    ".repeat(level)}${number}${after} ${inlined(rest ?? "")}`, source);
    }
    return add(inlined(source.trim()), source);
  };
  for (let index = 0; index < lines.length; index += 1) {
    const source = lines[index] ?? "";
    if (fence !== undefined) {
      const closes = FENCE.exec(source)?.[1];
      if (closes !== undefined && closes[0] === fence[0] && closes.length >= fence.length) {
        fence = undefined;
        if (!add("```", source)) break;
      } else if (!add(safe(called.written(source)), source)) {
        break;
      }
      continue;
    }
    const opens = FENCE.exec(source)?.[1];
    if (opens !== undefined) {
      fence = opens;
      if (!add("```", source)) {
        fence = undefined;
        break;
      }
      continue;
    }
    if (source.trim().length === 0) {
      blank();
      continue;
    }
    // A table: a row of headings and the rule under it, then its rows, a line each.
    if (TABLE_ROW.test(source) && TABLE_RULE.test(lines[index + 1] ?? "")) {
      const heads = cellsOf(source).map((cell) => {
        const head = inlined(cell, true);
        return head.length === 0 ? "" : `*${head}*`;
      });
      let fits = add(heads.join(" | "), source);
      let row = index + 2;
      while (fits && row < lines.length && TABLE_ROW.test(lines[row] ?? "")) {
        const cells = lines[row] ?? "";
        fits = add(
          cellsOf(cells)
            .map((cell) => inlined(cell))
            .join(" | "),
          cells,
        );
        row += 1;
      }
      if (!fits) break;
      index = row - 1;
      continue;
    }
    if (!said(source)) break;
  }
  if (fence !== undefined) {
    out.push("```");
  }
  while (out.at(-1) === "") {
    out.pop();
  }
  return { text: out.join("\n"), cut };
}
