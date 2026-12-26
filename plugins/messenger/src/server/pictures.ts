// The pictures put on a decision, and those that came with the words a message says, a comment's,
// a verdict's or the closing words of a run, where an administrator turned on
// `outbound:files.slack.com` and the workspace's installation gives `files:write`. Each is read
// from the console as the preview it draws (`file` of `decisions`, `comments` and `runs`, with
// `preview`): a PNG or a JPEG no longer than `PREVIEW_EDGE` on its longer side, upright, and
// nothing else of what was written beside it. Where it draws none (a GIF, a WebP, one too large
// to draw, a console busy drawing others) the file itself is read, of a decision alone: the
// preview is all the console answers a plugin of a comment's picture or a run's, which is then
// said by its name. What is read is taken for a picture by its own first bytes, whatever its type
// says. A PNG, a JPEG or a GIF is shown in the message itself: copied to the workspace before it,
// the copy shared nowhere, which leaves it to the bot whose message shows it, and put in the
// message as an image block that names the copy. What the message could not show, a WebP, which
// an image block does not take, or every picture where Slack still refused the message with them
// after it was asked again while it read the copies (ADR-0029), is handed to Slack as Slack takes
// a file, after the message, in one message of its own, once the event is kept as sent, so that a
// hook ended part way sends no message twice. Either way bytes go to `files.slack.com` and no
// other host, and nothing more goes once the hook's time runs short: a picture not sent stays
// named in the message, and the console shows it. A message to Discord carries its pictures as
// its own files (`carriedPictures`), to the host the message itself goes to.
import type { PluginContext, PreviewEdge } from "@skillcdn/console/plugin";
import { refusalCode } from "./integrations/hr/contract.js";
import { bot, outbound, SlackError, slack, textOf } from "./slack/api.js";
import { type Block, clean, plain, section } from "./slack/blocks.js";
import { type Markup, type MarkupWords, SHOWN } from "./slack/markdown.js";

/** The capability that lets the plugin send a picture to Slack; optional, off until turned on. */
export const PICTURES = "outbound:files.slack.com";
/** The host Slack's upload addresses are on, the one the capability names. */
const UPLOAD_HOST = "files.slack.com";
/**
 * The longer side of the preview a picture is sent as: a screenshot's words still read when Slack
 * opens it large, and a phone's photograph is some hundreds of kilobytes where it was megabytes.
 */
const PREVIEW_EDGE: PreviewEdge = 1600;
/** What the pictures of one message to Discord come to at most: what one call carries, less its words. */
const CARRIED_AT_MOST = 9 * 1024 * 1024;
/** What Slack says to a token not given `files:write`: the workspace installs the app again. */
const NOT_ALLOWED = new Set(["missing_scope", "not_allowed_token_type", "no_permission"]);

/** A file put on a decision or in a comment, or handed in by a run, as the console lists it there. */
export interface FileRef {
  readonly id: string;
  readonly name: string;
  readonly contentType: string;
  readonly size: number;
}

/** What the console keeps a picture with, by which it is read: a decision, a comment or a run. */
export interface PictureSource {
  readonly kind: "decision" | "comment" | "run";
  readonly id: string;
}

/** The pictures that came with a decision or with words, and what the console keeps them with. */
export interface Pictures {
  readonly source: PictureSource;
  readonly files: readonly FileRef[];
}

/** The pictures to send to one reader, after the message sent them in a conversation. */
export interface Share extends Pictures {
  readonly teamId: string;
  readonly channel: string;
}

/** A picture a message shows itself: the file on the console, its copy where the message is. */
export interface Shown {
  readonly fileId: string;
  readonly name: string;
  /** The copy as the message names it: its id in Slack, the name of the message's file at Discord. */
  readonly copy: string;
}

/** A picture that goes with a message to Discord, as one of its files. */
export interface Carried extends Shown {
  readonly contentType: string;
  readonly bytes: Uint8Array;
}

/**
 * What one hook read of the console's files and gave each workspace, so that a picture told to
 * several people is read once and copied to a workspace once, a workspace that may not take files
 * is asked once, and a picture that could not be copied is not tried again after the message.
 */
export interface PictureBox {
  readonly read: Map<string, Picture | null>;
  readonly copies: Map<string, string | null>;
  readonly refused: Set<string>;
  readonly failed: Set<string>;
}

export function pictureBox(): PictureBox {
  return { read: new Map(), copies: new Map(), refused: new Set(), failed: new Set() };
}

/** What a picture is by its first bytes. */
export type PictureKind = "png" | "jpeg" | "gif" | "webp";

interface Picture {
  readonly kind: PictureKind;
  readonly bytes: Uint8Array;
}

/** The endings a picture's name is given by its kind, the first where it has none of them. */
const ENDINGS: Readonly<Record<PictureKind, readonly string[]>> = {
  png: [".png"],
  jpeg: [".jpg", ".jpeg"],
  gif: [".gif"],
  webp: [".webp"],
};

/** The kinds an image block shows; a WebP goes as a file. */
const SHOWN_KINDS: ReadonlySet<PictureKind> = new Set(["png", "jpeg", "gif"]);

/** The types the console may say a picture is, which are read for one. */
const PICTURE_TYPES = new Set(["image/png", "image/jpeg", "image/gif", "image/webp"]);

/** Whether a file's own first bytes are a PNG, a JPEG, a GIF or a WebP, and which. */
export function pictureKind(bytes: Uint8Array): PictureKind | null {
  const starts = (...expected: number[]) => expected.every((byte, at) => bytes[at] === byte);
  const ascii = (from: number, text: string) =>
    [...text].every((letter, at) => bytes[from + at] === letter.charCodeAt(0));
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) {
    return "png";
  }
  if (starts(0xff, 0xd8, 0xff)) {
    return "jpeg";
  }
  if (ascii(0, "GIF87a") || ascii(0, "GIF89a")) {
    return "gif";
  }
  return ascii(0, "RIFF") && ascii(8, "WEBP") ? "webp" : null;
}

/** Whether a file's own first bytes are a picture's. */
export function isPicture(bytes: Uint8Array): boolean {
  return pictureKind(bytes) !== null;
}

/** The files that say they are pictures; what their bytes are is read when sent. */
export function picturesOf(files: readonly FileRef[]): FileRef[] {
  return files.filter((file) => PICTURE_TYPES.has(file.contentType.toLowerCase()));
}

/** Only an address of Slack's upload host, over https, is sent bytes. */
function isUploadUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && parsed.hostname === UPLOAD_HOST;
  } catch {
    return false;
  }
}

/** A file's name as Slack is given it. */
function nameOf(file: FileRef): string {
  return clean(file.name, 200) || "picture";
}

/**
 * The name of a picture's bytes as Slack is given them: the file's, ending as the bytes are, which
 * a preview drawn as a JPEG of a PNG does not, so that Slack takes them for what they are.
 */
function fileNameOf(file: FileRef, kind: PictureKind): string {
  const name = nameOf(file);
  const lower = name.toLowerCase();
  if (ENDINGS[kind].some((ending) => lower.endsWith(ending))) {
    return name;
  }
  const bare = name.replace(/\.(?:png|jpe?g|gif|webp)$/i, "").slice(0, 190) || "picture";
  return `${bare}${ENDINGS[kind][0]}`;
}

/** A picture of a source in the box, by the file it is. */
function keyOf(source: PictureSource, fileId: string): string {
  return `${source.kind}:${source.id}:${fileId}`;
}

/**
 * A picture as the console answers it: its preview where the console draws one, and of a
 * decision's the file itself otherwise. Of a comment's and a run's the preview is all a plugin
 * reads, and a call without it is refused.
 */
async function fromConsole(
  ctx: PluginContext,
  source: PictureSource,
  fileId: string,
): Promise<{ readonly bytes: Uint8Array } | null> {
  const preview = { preview: PREVIEW_EDGE } as const;
  switch (source.kind) {
    case "decision":
      return (
        (await ctx.console.decisions.file(source.id, fileId, preview)) ??
        (await ctx.console.decisions.file(source.id, fileId))
      );
    case "comment":
      return ctx.console.comments.file(source.id, fileId, preview);
    case "run":
      return ctx.console.runs.file(source.id, fileId, preview);
  }
}

/** A file of a source read once in a hook, kept where its bytes are a picture's. */
async function readOnce(
  ctx: PluginContext,
  box: PictureBox,
  source: PictureSource,
  file: FileRef,
): Promise<Picture | null> {
  const key = keyOf(source, file.id);
  if (!box.read.has(key)) {
    const found = await fromConsole(ctx, source, file.id);
    const kind = found === null ? null : pictureKind(found.bytes);
    box.read.set(key, found === null || kind === null ? null : { kind, bytes: found.bytes });
  }
  return box.read.get(key) ?? null;
}

/** A picture's bytes sent to an upload address Slack gives; the id of the file, or none. */
async function uploaded(
  ctx: PluginContext,
  teamId: string,
  file: FileRef,
  picture: Picture,
): Promise<string | null> {
  const asked = await slack(
    ctx,
    "files.getUploadURLExternal",
    {
      filename: fileNameOf(file, picture.kind),
      length: picture.bytes.length,
      alt_txt: nameOf(file),
    },
    bot(teamId),
  );
  const url = textOf(asked, "upload_url");
  const id = textOf(asked, "file_id");
  if (url === null || id === null || !isUploadUrl(url)) {
    return null;
  }
  const sent = await outbound(ctx, url, {
    method: "POST",
    headers: { "content-type": "application/octet-stream" },
    body: picture.bytes,
  });
  return sent.status >= 200 && sent.status < 300 ? id : null;
}

/** Whose pictures a line of the log says they are, by what the console keeps them with. */
export const WHOSE: Readonly<Record<PictureSource["kind"], string>> = {
  decision: "a decision's",
  comment: "a comment's",
  run: "a run's",
};

/** What went wrong with a picture: logged, and the workspace passed over where it may not take files. */
function failed(
  ctx: PluginContext,
  box: PictureBox,
  teamId: string,
  source: PictureSource,
  error: unknown,
): void {
  if (error instanceof SlackError && NOT_ALLOWED.has(error.code)) {
    box.refused.add(teamId);
  }
  ctx.log.warn(`${WHOSE[source.kind]} pictures were not sent`, {
    code: error instanceof SlackError ? `slack:${error.code}` : refusalCode(error),
  });
}

/**
 * The pictures of a source a message to a reader in a workspace shows itself: each a PNG, a
 * JPEG or a GIF by its bytes, the console's preview where it draws one, copied to the workspace
 * once, the copy shared in no conversation. None where the capability is off or the workspace may
 * not take files, and none further once the hook's time runs short, the message being what
 * matters.
 */
export async function showPictures(
  ctx: PluginContext,
  box: PictureBox,
  teamId: string,
  source: PictureSource,
  files: readonly FileRef[],
): Promise<Shown[]> {
  if (files.length === 0 || !ctx.plugin.capabilities.includes(PICTURES)) {
    return [];
  }
  const shown: Shown[] = [];
  for (const file of files) {
    if (ctx.signal.aborted || box.refused.has(teamId)) {
      break;
    }
    const key = `${teamId}:${keyOf(source, file.id)}`;
    if (!box.copies.has(key)) {
      let copy: string | null = null;
      try {
        const picture = await readOnce(ctx, box, source, file);
        if (picture !== null && SHOWN_KINDS.has(picture.kind)) {
          const id = await uploaded(ctx, teamId, file, picture);
          if (id !== null) {
            // Completed with no conversation, the copy is shared nowhere: the bot that put it there
            // shows it in its message, and nobody finds it among a conversation's files.
            await slack(
              ctx,
              "files.completeUploadExternal",
              { files: [{ id, title: nameOf(file) }] },
              bot(teamId),
            );
            copy = id;
          }
        }
      } catch (error) {
        // Sent after the message, it would be refused the same way: a picture over what the
        // console carries from a plugin, say, which no try of the plugin's gets through.
        box.failed.add(key);
        failed(ctx, box, teamId, source, error);
      }
      box.copies.set(key, copy);
    }
    const copy = box.copies.get(key) ?? null;
    if (copy !== null) {
      shown.push({ fileId: file.id, name: nameOf(file), copy });
    }
  }
  return shown;
}

/**
 * The pictures of a source that go with a message to Discord, which takes them as files of the
 * message and shows every kind: as many as one call carries, in their order, one that does not fit
 * passed over and named in the message as any other. Each file is called by its place, since
 * Discord writes a name in its own way and the message finds its files by theirs. Nothing of it
 * goes to Slack's hosts, so nothing of it waits for the capability that lets a picture go there.
 */
export async function carriedPictures(
  ctx: PluginContext,
  box: PictureBox,
  { source, files }: Pictures,
): Promise<Carried[]> {
  const carried: Carried[] = [];
  let bytes = 0;
  for (const file of files) {
    if (ctx.signal.aborted) {
      break;
    }
    try {
      const picture = await readOnce(ctx, box, source, file);
      if (picture !== null && bytes + picture.bytes.length <= CARRIED_AT_MOST) {
        bytes += picture.bytes.length;
        carried.push({
          fileId: file.id,
          name: nameOf(file),
          copy: `picture-${carried.length + 1}${ENDINGS[picture.kind][0]}`,
          contentType: `image/${picture.kind}`,
          bytes: picture.bytes,
        });
      }
    } catch (error) {
      ctx.log.warn(`${WHOSE[source.kind]} picture was not read`, { code: refusalCode(error) });
    }
  }
  return carried;
}

/**
 * The pictures of a source that follow its message to a reader in a workspace: those it did not
 * show, but a picture that could not be copied, which stays named in the message.
 */
export function toFollow(
  box: PictureBox,
  teamId: string,
  source: PictureSource,
  files: readonly FileRef[],
  shown: readonly Shown[],
): FileRef[] {
  return files.filter(
    (file) =>
      !shown.some((one) => one.fileId === file.id) &&
      !box.failed.has(`${teamId}:${keyOf(source, file.id)}`),
  );
}

/** Copies Slack would not show in a message: shown to no other reader in the hook either. */
export function notShown(
  box: PictureBox,
  teamId: string,
  source: PictureSource,
  shown: readonly Shown[],
): void {
  for (const one of shown) {
    box.copies.set(`${teamId}:${keyOf(source, one.fileId)}`, null);
  }
}

/**
 * Sends each reader the pictures they were sent a message of that the message did not show, as
 * a message after it: none where the capability is off, and none further once the hook's time runs
 * short. What goes wrong is logged and sends the rest on; a workspace that may not take files is
 * passed over after its first refusal.
 */
export async function sendPictures(
  ctx: PluginContext,
  box: PictureBox,
  shares: readonly Share[],
): Promise<void> {
  if (shares.length === 0 || !ctx.plugin.capabilities.includes(PICTURES)) {
    return;
  }
  for (const share of shares) {
    if (ctx.signal.aborted) {
      return;
    }
    if (box.refused.has(share.teamId)) {
      continue;
    }
    try {
      const sent: { id: string; title: string }[] = [];
      for (const file of share.files) {
        if (ctx.signal.aborted) {
          break;
        }
        const picture = await readOnce(ctx, box, share.source, file);
        if (picture === null) {
          continue;
        }
        const id = await uploaded(ctx, share.teamId, file, picture);
        if (id !== null) {
          sent.push({ id, title: nameOf(file) });
        }
      }
      if (sent.length > 0) {
        await slack(
          ctx,
          "files.completeUploadExternal",
          {
            // The pictures alone, right under the message they belong to: words of their own would
            // say only what their place says.
            files: sent,
            channel_id: share.channel,
          },
          bot(share.teamId),
        );
      }
    } catch (error) {
      failed(ctx, box, share.teamId, share.source, error);
    }
  }
}

/**
 * Whether a picture words place, by where they say it is, is a file a message shows: its id, or
 * its name, which is the last part of an address or all that is written, since a name may hold
 * what an address ends at (`#`, `?`).
 */
function isFile(source: string, one: Shown): boolean {
  const path = source.split(/[?#]/, 1)[0] ?? "";
  const last = path.slice(path.lastIndexOf("/") + 1);
  let name = last;
  try {
    name = decodeURIComponent(last);
  } catch {
    // Read as it is written.
  }
  return (
    last === one.fileId ||
    [name, source.replace(/^\.\//, "")].some(
      (said) => said.length > 0 && clean(said, 200) === one.name,
    )
  );
}

/** A picture the message shows, by its copy where the message is, under its file's name. */
function pictureBlock(one: Shown, words: string): Block {
  return {
    type: "image",
    slack_file: { id: one.copy },
    alt_text: clean(words, 2000) || one.name,
    title: plain(one.name, 2000),
  };
}

/**
 * Words as a message's blocks, with the pictures the message shows among them: each in place of
 * the line that is that picture alone, the words' sections around it, and after the words where
 * no line of what is said is, as where its line is what the words were cut at; any other picture
 * is said by its name. `write` writes the words in Slack's markup with what places a picture
 * (`shown` of `markupOf`); `cut` is whether it left some of them out, said after the last words.
 */
export function shownAmong(
  write: (place: NonNullable<MarkupWords["shown"]>) => Markup,
  shown: readonly Shown[],
): { readonly blocks: Block[]; readonly cut: boolean } {
  // The words each picture is placed with, by its file: one placed twice is named the second time.
  const said = new Map<string, string>();
  const { text, cut } = write((source, alt) => {
    const one = shown.find((picture) => !said.has(picture.fileId) && isFile(source, picture));
    if (one === undefined) {
      return null;
    }
    said.set(one.fileId, alt);
    return one.fileId;
  });
  const blocks: Block[] = [];
  const placed = new Set<string>();
  let lines: string[] = [];
  // The lines between two pictures as one section, without the blank lines at its ends, the
  // indent of its first line kept.
  const flush = () => {
    while (lines[0]?.trim() === "") {
      lines.shift();
    }
    while (lines.at(-1)?.trim() === "") {
      lines.pop();
    }
    if (lines.length > 0) {
      blocks.push(section(lines.join("\n")));
    }
    lines = [];
  };
  for (const line of text.length === 0 ? [] : [...text.split("\n"), ...(cut ? ["…"] : [])]) {
    const one = line.startsWith(SHOWN)
      ? shown.find((picture) => picture.fileId === line.slice(SHOWN.length))
      : undefined;
    if (one === undefined) {
      lines.push(line);
      continue;
    }
    flush();
    placed.add(one.fileId);
    blocks.push(pictureBlock(one, said.get(one.fileId) ?? ""));
  }
  flush();
  return {
    blocks: [
      ...blocks,
      ...shown.filter((one) => !placed.has(one.fileId)).map((one) => pictureBlock(one, "")),
    ],
    cut,
  };
}
