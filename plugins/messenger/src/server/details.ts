// What a message sent at once says of a thing beyond its line, so that the message tells what
// happened without the console opened: what each field of a task was and became, the lines its
// description changed by, the first lines of a comment, a verdict, a run's closing words or a
// task's description, a task's priority, due day and state, an answer's note. Each is read once
// for an event, and only where someone is sent it at once, from what the console says to the
// plugin with `board:read`, to whom the console told of the event and to nobody else. Each part
// is held to a few lines and cut at the end of one, the console's page linked for the rest; the
// day's message says none of it. What a person wrote is escaped, and a diff is shown as text in a
// block of code, never as markup. The pictures that came with a comment, a verdict or a run's
// closing words are read with them, by what the console lists, for the message to show
// (`pictures.ts`); a task's description has none of the console's own.
import type { PluginContext } from "@skillcdn/console/plugin";
import { z } from "@skillcdn/console/plugin";
import { HOURS_AT_MOST } from "./collections.js";
import { refusalCode } from "./integrations/hr/contract.js";
import {
  type FileRef,
  type PictureSource,
  type Pictures,
  picturesOf,
  type Shown,
  shownAmong,
} from "./pictures.js";
import { type Block, clean, context, link, paragraph, safe, section } from "./slack/blocks.js";
import { type MarkupWords, markupOf } from "./slack/markdown.js";
import type { serverWords } from "./words.js";

type NoticeWords = ReturnType<typeof serverWords>["notice"];

/** What a field of a task was or became, as it is said: words, a day, a priority, or none. */
export type FieldValue =
  { readonly text: string } | { readonly day: string } | { readonly priority: string } | null;

/** A short field of a task, what it was and what it became. */
export interface FieldChange {
  readonly field: string;
  readonly from: FieldValue;
  readonly to: FieldValue;
}

/** Markdown said under a line, held to its first lines and characters. */
export interface Excerpt {
  readonly markdown: string;
  readonly lines: number;
  readonly chars: number;
  /** The pictures the words came with, a comment's or a run's, for the message to show. */
  readonly pictures?: Pictures;
}

export interface Detail {
  readonly fields?: readonly FieldChange[];
  /** Whoever was put on a task and taken off it, by name, and how many more of each. */
  readonly workers?: {
    readonly added: readonly string[];
    readonly removed: readonly string[];
    readonly more: number;
  };
  /** The description's lines that changed, as `-` and `+` lines, and how many more there are. */
  readonly diff?: { readonly lines: readonly string[]; readonly more: number };
  readonly text?: Excerpt;
  /** A task's priority, its due day and its state, for a task given or ready. */
  readonly standing?: {
    readonly priority: string;
    readonly dueOn: string | null;
    readonly state: string;
  };
  readonly note?: string;
}

/** A comment's or a verdict's words, and a run's closing words: their first lines. */
export const SAID = { lines: 6, chars: 600 } as const;
/** A task's description, given or ready to begin: its first lines. */
export const DESCRIPTION = { lines: 4, chars: 400 } as const;
/** The lines of a diff a message shows, and the characters they come to, at most. */
const DIFF_LINES_AT_MOST = 8;
const DIFF_AT_MOST = 1000;
/** What they come to at most as Slack writes them, escaped: what a section holds, less the fence. */
const DIFF_WRITTEN_AT_MOST = 2992;
/** An answer's note: its first lines. */
const NOTE = { lines: 4, chars: 400 } as const;
/** The names of whoever was put on a task or taken off that a message says; the rest a count. */
const NAMES_AT_MOST = 5;
/** What the console bounds a text it hands over to, read no further (its `MAX_BODY_LENGTH`). */
const READ_AT_MOST = 20_000;
/**
 * The files a comment carries and the artifacts a run hands in at most, a list read no further
 * (the console's `MAX_FILES_PER_COMMENT`, `MAX_ARTIFACTS_PER_RUN`); and the pictures of either a
 * message shows, as many as a decision carries.
 */
const COMMENT_FILES_AT_MOST = 10;
const RUN_ARTIFACTS_AT_MOST = 50;
export const PICTURES_AT_MOST = 10;

/** The fields of a task said as what they were and became, in this order. */
const SHORT_FIELDS = ["title", "priority", "startsOn", "dueOn", "category", "reviewer"] as const;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const ID = /^[0-9a-f-]{1,64}$/i;

const fromTo = z.object({ from: z.unknown(), to: z.unknown() });
const changesShape = z.object({
  title: fromTo.optional(),
  priority: fromTo.optional(),
  startsOn: fromTo.optional(),
  dueOn: fromTo.optional(),
  category: fromTo.optional(),
  reviewer: fromTo.optional(),
  workers: z
    .object({
      added: z.array(z.unknown()).max(1000).optional(),
      removed: z.array(z.unknown()).max(1000).optional(),
    })
    .optional(),
  body: z
    .object({
      diff: z.string(),
      added: z.number().int().min(0).optional(),
      removed: z.number().int().min(0).optional(),
    })
    .optional(),
});

/** A person's name by their id, as the console says it; none for one it does not answer. */
async function nameOf(ctx: PluginContext, id: string): Promise<string | null> {
  const person = await ctx.console.people.get(id).catch(() => null);
  if (person === null) {
    return null;
  }
  const name = clean(person.name ?? person.login, 100);
  return name.length > 0 ? name : null;
}

/**
 * What a change to a task says each field was and became (`changes`), read
 * as data: a field of the wrong shape left out, a day that is no day, a person by their name, a
 * category by the name the workspace gives its key. None where the console says none of it.
 */
export async function changesOf(
  ctx: PluginContext,
  raw: unknown,
  categories: readonly { readonly key: string; readonly name: string }[],
): Promise<Detail | null> {
  const parsed = changesShape.safeParse(raw);
  if (!parsed.success) {
    return null;
  }
  const changes = parsed.data;
  const readValue = async (field: string, value: unknown): Promise<FieldValue> => {
    if (typeof value !== "string" || value.length === 0) {
      return null;
    }
    switch (field) {
      case "startsOn":
      case "dueOn":
        return DAY.test(value) ? { day: value } : null;
      case "priority":
        return { priority: clean(value, 20) };
      case "category": {
        const name = categories.find((category) => category.key === value)?.name ?? value;
        return { text: clean(name, 100) };
      }
      case "reviewer": {
        const name = ID.test(value) ? await nameOf(ctx, value) : null;
        return name === null ? null : { text: name };
      }
      default:
        return { text: clean(value, 200) };
    }
  };
  const fields: FieldChange[] = [];
  for (const field of SHORT_FIELDS) {
    const change = changes[field];
    if (change === undefined) {
      continue;
    }
    const from = await readValue(field, change.from);
    const to = await readValue(field, change.to);
    if (from !== null || to !== null) {
      fields.push({ field, from, to });
    }
  }
  const idsOf = (list: readonly unknown[] | undefined) =>
    (list ?? []).filter((id): id is string => typeof id === "string" && ID.test(id));
  const added = idsOf(changes.workers?.added);
  const removed = idsOf(changes.workers?.removed);
  const named = async (ids: readonly string[]) =>
    (await Promise.all(ids.slice(0, NAMES_AT_MOST).map((id) => nameOf(ctx, id)))).filter(
      (name): name is string => name !== null,
    );
  const workers =
    added.length + removed.length === 0
      ? undefined
      : {
          added: await named(added),
          removed: await named(removed),
          more:
            Math.max(0, added.length - NAMES_AT_MOST) + Math.max(0, removed.length - NAMES_AT_MOST),
        };
  const diff = changes.body === undefined ? undefined : diffOf(changes.body);
  const detail: Detail = {
    ...(fields.length === 0 ? {} : { fields }),
    ...(workers === undefined ? {} : { workers }),
    ...(diff === undefined ? {} : { diff }),
  };
  return Object.keys(detail).length === 0 ? null : detail;
}

/**
 * The lines a description changed by, from the console's unified diff: those it took out and put
 * in, never its headers or the lines around them, eight and 1,000 characters at most, fewer
 * where escaping them for Slack would run past the block that shows them, and how many more the
 * console counted.
 */
function diffOf(body: {
  readonly diff: string;
  readonly added?: number | undefined;
  readonly removed?: number | undefined;
}): Detail["diff"] {
  const changed = body.diff
    .slice(0, READ_AT_MOST)
    .split("\n")
    .filter(
      (line) =>
        (line.startsWith("+") || line.startsWith("-")) &&
        !line.startsWith("+++") &&
        !line.startsWith("---"),
    )
    // A code block ends at three backticks: none a person wrote ends this one. A line keeps its
    // spaces, which a diff reads by.
    .map((line) => paragraph(line.replaceAll("```", "ˋˋˋ"), 200));
  const lines: string[] = [];
  let length = 0;
  let written = 0;
  for (const line of changed) {
    const escaped = safe(line).length + 1;
    if (
      lines.length === DIFF_LINES_AT_MOST ||
      length + line.length + 1 > DIFF_AT_MOST ||
      written + escaped > DIFF_WRITTEN_AT_MOST
    ) {
      break;
    }
    lines.push(line);
    length += line.length + 1;
    written += escaped;
  }
  if (lines.length === 0) {
    return undefined;
  }
  const counted = (body.added ?? 0) + (body.removed ?? 0);
  return { lines, more: Math.max(changed.length, counted) - lines.length };
}

/** A text's first lines as an excerpt, or none where it says nothing. */
export function excerptOf(
  markdown: unknown,
  bound: { readonly lines: number; readonly chars: number },
): Excerpt | undefined {
  if (typeof markdown !== "string" || markdown.trim().length === 0) {
    return undefined;
  }
  return { markdown: markdown.slice(0, READ_AT_MOST), ...bound };
}

/** A file as the console lists it with a comment, and with what a run handed in, where that is one. */
const listedFile = z.object({
  id: z.string().regex(ID),
  file: z.object({
    name: z.string(),
    size: z.number().int().min(0),
    contentType: z.string().max(200),
  }),
});

/**
 * The pictures among the files the console lists with a comment or a run, read as data: the list
 * no further than the console lets one grow, an entry of another shape left out, as is a link a
 * run handed in and a file that does not say it is a picture or that `named` does not take, the
 * first ten of the rest.
 */
function picturesAmong(
  listed: unknown,
  most: number,
  named: (name: string) => boolean = () => true,
): FileRef[] {
  if (!Array.isArray(listed)) {
    return [];
  }
  const files = listed.slice(0, most).flatMap((entry: unknown): FileRef[] => {
    const parsed = listedFile.safeParse(entry);
    if (!parsed.success || !named(parsed.data.file.name)) {
      return [];
    }
    const { id, file } = parsed.data;
    return [{ id, name: clean(file.name, 200), contentType: file.contentType, size: file.size }];
  });
  return picturesOf(files).slice(0, PICTURES_AT_MOST);
}

/** The words with the pictures they came with, where there are any. */
function withPictures(words: Excerpt, source: PictureSource, files: readonly FileRef[]): Excerpt {
  return files.length === 0 ? words : { ...words, pictures: { source, files } };
}

/** What an address writes for some characters (`%20` for a space), a run of it. */
const WRITTEN_FOR = /(?:%[0-9A-Fa-f]{2})+/g;

/** A mark Markdown reads as the mark alone where a backslash is written before it. */
const AFTER_BACKSLASH = /\\([!-/:-@[-`{-~])/g;

/**
 * Whether words hold a file's name: as it is once a backslash before a mark is taken off, or as
 * an address writes it. A picture of a run is asked of the console only where its closing words
 * hold its name, since the console answers those they place (`![words](name)`, or a link) and no
 * other: this says of every name they place that they hold it, and whether they place one they
 * hold is the console's to say.
 */
export function holdsName(words: string, name: string): boolean {
  if (name.length === 0) {
    return false;
  }
  const bare = words.replace(AFTER_BACKSLASH, "$1");
  const read = bare.replace(WRITTEN_FOR, (written) => {
    try {
      return decodeURIComponent(written);
    } catch {
      return written;
    }
  });
  return bare.includes(name) || read.includes(name);
}

/**
 * A comment's words whole, by the id an event names it by, with the pictures among its files;
 * none where it cannot be read.
 */
export async function commentOf(ctx: PluginContext, id: unknown): Promise<Excerpt | undefined> {
  if (typeof id !== "string" || !ID.test(id)) {
    return undefined;
  }
  try {
    const comment: { readonly body?: unknown; readonly files?: unknown } | null =
      await ctx.console.comments.get(id);
    const words = excerptOf(comment?.body, SAID);
    return words === undefined
      ? undefined
      : withPictures(
          words,
          { kind: "comment", id },
          picturesAmong(comment?.files, COMMENT_FILES_AT_MOST),
        );
  } catch (error) {
    ctx.log.warn("a comment was not read for its words", { code: refusalCode(error) });
    return undefined;
  }
}

/**
 * A run's closing words, by the id an event names it by, with the pictures among what it handed
 * in that the words hold the name of; none where it cannot be read.
 */
export async function summaryOf(ctx: PluginContext, id: unknown): Promise<Excerpt | undefined> {
  if (typeof id !== "string" || !ID.test(id)) {
    return undefined;
  }
  try {
    const run: { readonly summary?: unknown; readonly artifacts?: unknown } | null =
      await ctx.console.runs.get(id);
    const words = excerptOf(run?.summary, SAID);
    return words === undefined
      ? undefined
      : withPictures(
          words,
          { kind: "run", id },
          picturesAmong(run?.artifacts, RUN_ARTIFACTS_AT_MOST, (name) =>
            holdsName(words.markdown, name),
          ),
        );
  } catch (error) {
    ctx.log.warn("a run was not read for its closing words", { code: refusalCode(error) });
    return undefined;
  }
}

/** A run's moments as the console answers them: when it was last heard from, and when it ended. */
const runMoments = z.object({
  lastHeardAt: z.string().max(40),
  endedAt: z.string().max(40).nullable().optional(),
});
const HOUR_MS = 3_600_000;

/**
 * For how many whole hours a run went unheard before the console ended it, from its last word to
 * its end, an hour at least, as the console counts them (the console's ADR-0299), by the id an event names
 * the run by. `endedAt` is when the event says it ended, for a run answered without its end. None
 * where the run cannot be read, where its moments are none or the wrong way round, and where they
 * come to more hours than are said.
 */
export async function unheardHoursOf(
  ctx: PluginContext,
  id: unknown,
  endedAt: string,
): Promise<number | undefined> {
  if (typeof id !== "string" || !ID.test(id)) {
    return undefined;
  }
  let read: unknown;
  try {
    read = await ctx.console.runs.get(id);
  } catch (error) {
    ctx.log.warn("a run was not read for how long it went unheard", { code: refusalCode(error) });
    return undefined;
  }
  const run = runMoments.safeParse(read);
  if (!run.success) {
    return undefined;
  }
  const lasted = Date.parse(run.data.endedAt ?? endedAt) - Date.parse(run.data.lastHeardAt);
  // A moment that is none makes this no number, which is not at least nothing either.
  if (!(lasted >= 0)) {
    return undefined;
  }
  const hours = Math.max(1, Math.floor(lasted / HOUR_MS));
  return hours > HOURS_AT_MOST ? undefined : hours;
}

/** An answer's note, its lines kept; none where it says nothing. */
export function noteOf(note: unknown): string | undefined {
  if (typeof note !== "string") {
    return undefined;
  }
  const lines = paragraph(note.slice(0, READ_AT_MOST), NOTE.chars)
    .split("\n")
    .filter((line) => line.trim().length > 0);
  const kept = lines.slice(0, NOTE.lines);
  return kept.length === 0
    ? undefined
    : `${kept.join("\n")}${lines.length > kept.length ? "\n…" : ""}`;
}

/** Markdown held to its first lines and characters in Slack's markup, and whether it was cut. */
export function excerptMarkup(
  excerpt: Excerpt,
  words: MarkupWords,
): { readonly text: string; readonly cut: boolean } {
  const lines = excerpt.markdown.split("\n");
  // Blank lines count for nothing: a paragraph's break is no line of what was said.
  const kept: string[] = [];
  let said = 0;
  for (const line of lines) {
    if (line.trim().length > 0) {
      if (said === excerpt.lines) {
        break;
      }
      said += 1;
    }
    kept.push(line);
  }
  const more =
    kept.length < lines.length && lines.slice(kept.length).some((line) => line.trim().length > 0);
  const { text, cut } = markupOf(kept.join("\n"), words, excerpt.chars);
  return { text, cut: cut || more };
}

/** A day of the console, `2026-12-20`, in the reader's words, its year said where it is not this one. */
function dayWords(words: NoticeWords, day: string, thisYear: number): string {
  const [year = 0, month = 0, date = 0] = day.split("-").map(Number);
  return words.detail.day(month, date, year === thisYear ? null : year);
}

function valueWords(words: NoticeWords, value: FieldValue, thisYear: number): string {
  if (value === null) {
    return words.detail.none;
  }
  if ("day" in value) {
    return dayWords(words, value.day, thisYear);
  }
  if ("priority" in value) {
    return words.detail.priorities[value.priority] ?? value.priority;
  }
  return value.text;
}

/**
 * What a message sent at once says of a thing under its line, as Slack's blocks: a task's
 * standing, what its fields were and became, whoever was put on it or taken off, the lines its
 * description changed by in a block of code, the first lines of what was said, with the pictures
 * of it the message shows, each in place of the line that is that picture alone, else after the
 * words, an answer's note.
 */
export function detailBlocks(
  words: NoticeWords,
  detail: Detail,
  url: string | null,
  thisYear: number,
  shown: readonly Shown[] = [],
): Block[] {
  const blocks: Block[] = [];
  const onConsole = (said: string) => (url === null ? said : `${said} — ${link(url, words.open)}`);
  if (detail.standing !== undefined) {
    const { priority, dueOn, state } = detail.standing;
    blocks.push(
      context(
        safe(
          [
            ...(priority === "normal"
              ? []
              : [words.detail.priority(words.detail.priorities[priority] ?? priority)]),
            ...(dueOn === null ? [] : [words.detail.due(dayWords(words, dueOn, thisYear))]),
            words.states[state] ?? state,
          ].join(" · "),
        ),
      ),
    );
  }
  const lines = (detail.fields ?? []).map(
    (change) =>
      `*${safe(words.detail.labels[change.field] ?? change.field)}*: ${safe(
        valueWords(words, change.from, thisYear),
      )} → ${safe(valueWords(words, change.to, thisYear))}`,
  );
  if (detail.workers !== undefined) {
    const { added, removed, more } = detail.workers;
    const names = [...added.map((name) => `+${name}`), ...removed.map((name) => `−${name}`)];
    if (names.length > 0) {
      lines.push(
        `*${safe(words.detail.labels.workers ?? "")}*: ${safe(names.join(", "))}${
          more > 0 ? ` (+${more})` : ""
        }`,
      );
    }
  }
  if (lines.length > 0) {
    blocks.push(section(lines.join("\n")));
  }
  if (detail.diff !== undefined) {
    blocks.push(section(`\`\`\`\n${detail.diff.lines.map(safe).join("\n")}\n\`\`\``));
    if (detail.diff.more > 0) {
      blocks.push(context(onConsole(safe(words.detail.moreLines(String(detail.diff.more))))));
    }
  }
  if (detail.text !== undefined) {
    const excerpt = detail.text;
    const said = shownAmong(
      (place) => excerptMarkup(excerpt, { picture: words.decide.picture, shown: place }),
      shown,
    );
    blocks.push(...said.blocks);
    if (said.blocks.length > 0 && said.cut && url !== null) {
      blocks.push(context(link(url, words.decide.more)));
    }
  }
  if (detail.note !== undefined) {
    const quoted = detail.note
      .split("\n")
      .map((line) => `> ${safe(line)}`)
      .join("\n");
    blocks.push(section(`*${safe(words.detail.note)}*\n${quoted}`));
  }
  return blocks;
}
