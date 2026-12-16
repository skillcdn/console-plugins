// The pictures put on a decision, where an administrator turned on `outbound:files.slack.com` and
// the workspace's installation gives `files:write`. Each is read from the console as the preview
// it draws (`decisions.file` with `preview`, from console 0.7.1): a PNG or a JPEG no longer than
// `PREVIEW_EDGE` on its longer side, upright, and nothing else of what was written beside it.
// Where it draws none (a GIF, a WebP, one too large to draw, a console busy drawing others) the
// file itself is read, as a console before 0.7.1 answers it either way; and what is read is taken
// for a picture by its own first bytes, whatever its type says. A PNG, a JPEG or a GIF is shown in
// the message that asks the decision itself: copied to the workspace before it, the copy shared
// nowhere, which leaves it to the bot whose message shows it, and put in the message as an image
// block that names the copy. What the message could not show, a WebP, which an image block does
// not take, or every picture where Slack still refused the message with them after it was asked
// again while it read the copies (ADR-0029), is handed to Slack as Slack takes a file, after the
// message, in one message of its own, once the event is kept as sent, so that a hook ended part
// way sends no message twice. Either way bytes go to `files.slack.com` and no other host, and
// nothing more goes once the hook's time runs short: a picture not sent stays named in the
// message, as every file is, and the console shows it.
import type { PluginContext, PreviewEdge } from "@skillcdn/console/plugin";
import type { Language } from "../shared/contracts.js";
import { refusalCode } from "./integrations/hr/contract.js";
import { bot, outbound, SlackError, slack, textOf } from "./slack/api.js";
import { clean } from "./slack/blocks.js";
import { serverWords } from "./words.js";

/** The capability that lets the plugin send a picture to Slack; optional, off until turned on. */
export const PICTURES = "outbound:files.slack.com";
/** The host Slack's upload addresses are on, the one the capability names. */
const UPLOAD_HOST = "files.slack.com";
/**
 * The longer side of the preview a picture is sent as: a screenshot's words still read when Slack
 * opens it large, and a phone's photograph is some hundreds of kilobytes where it was megabytes.
 */
const PREVIEW_EDGE: PreviewEdge = 1600;
/** What Slack says to a token not given `files:write`: the workspace installs the app again. */
const NOT_ALLOWED = new Set(["missing_scope", "not_allowed_token_type", "no_permission"]);

/** A file put on a decision, as the console lists it with the decision. */
export interface DecisionFileRef {
  readonly id: string;
  readonly name: string;
  readonly contentType: string;
  readonly size: number;
}

/** A decision's pictures to send to one reader, after the message sent them in a conversation. */
export interface Share {
  readonly teamId: string;
  readonly channel: string;
  readonly decisionId: string;
  readonly language: Language;
  readonly files: readonly DecisionFileRef[];
}

/** A picture a message shows itself: the file on the console, its copy in the workspace. */
export interface Shown {
  readonly fileId: string;
  readonly name: string;
  /** The copy's id in Slack, which the image block names. */
  readonly slackId: string;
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

/** The files of a decision that say they are pictures; what their bytes are is read when sent. */
export function picturesOf(files: readonly DecisionFileRef[]): DecisionFileRef[] {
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
function nameOf(file: DecisionFileRef): string {
  return clean(file.name, 200) || "picture";
}

/**
 * The name of a picture's bytes as Slack is given them: the file's, ending as the bytes are, which
 * a preview drawn as a JPEG of a PNG does not, so that Slack takes them for what they are.
 */
function fileNameOf(file: DecisionFileRef, kind: PictureKind): string {
  const name = nameOf(file);
  const lower = name.toLowerCase();
  if (ENDINGS[kind].some((ending) => lower.endsWith(ending))) {
    return name;
  }
  const bare = name.replace(/\.(?:png|jpe?g|gif|webp)$/i, "").slice(0, 190) || "picture";
  return `${bare}${ENDINGS[kind][0]}`;
}

/**
 * A file of the decision read once in a hook, as its preview where the console draws one and as
 * itself otherwise, kept where its bytes are a picture's.
 */
async function readOnce(
  ctx: PluginContext,
  box: PictureBox,
  decisionId: string,
  file: DecisionFileRef,
): Promise<Picture | null> {
  const key = `${decisionId}:${file.id}`;
  if (!box.read.has(key)) {
    const found =
      (await ctx.console.decisions.file(decisionId, file.id, { preview: PREVIEW_EDGE })) ??
      (await ctx.console.decisions.file(decisionId, file.id));
    const kind = found === null ? null : pictureKind(found.bytes);
    box.read.set(key, found === null || kind === null ? null : { kind, bytes: found.bytes });
  }
  return box.read.get(key) ?? null;
}

/** A picture's bytes sent to an upload address Slack gives; the id of the file, or none. */
async function uploaded(
  ctx: PluginContext,
  teamId: string,
  file: DecisionFileRef,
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

/** What went wrong with a picture: logged, and the workspace passed over where it may not take files. */
function failed(ctx: PluginContext, box: PictureBox, teamId: string, error: unknown): void {
  if (error instanceof SlackError && NOT_ALLOWED.has(error.code)) {
    box.refused.add(teamId);
  }
  ctx.log.warn("a decision's pictures were not sent", {
    code: error instanceof SlackError ? `slack:${error.code}` : refusalCode(error),
  });
}

/**
 * The pictures of a decision a message to a reader in a workspace shows itself: each a PNG, a
 * JPEG or a GIF by its bytes, the console's preview where it draws one, copied to the workspace
 * once, the copy shared in no conversation. None where the capability is off or the workspace may
 * not take files, and none further once the hook's time runs short, the message being what
 * matters.
 */
export async function showPictures(
  ctx: PluginContext,
  box: PictureBox,
  teamId: string,
  decisionId: string,
  files: readonly DecisionFileRef[],
): Promise<Shown[]> {
  if (files.length === 0 || !ctx.plugin.capabilities.includes(PICTURES)) {
    return [];
  }
  const shown: Shown[] = [];
  for (const file of files) {
    if (ctx.signal.aborted || box.refused.has(teamId)) {
      break;
    }
    const key = `${teamId}:${decisionId}:${file.id}`;
    if (!box.copies.has(key)) {
      let copy: string | null = null;
      try {
        const picture = await readOnce(ctx, box, decisionId, file);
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
        failed(ctx, box, teamId, error);
      }
      box.copies.set(key, copy);
    }
    const slackId = box.copies.get(key) ?? null;
    if (slackId !== null) {
      shown.push({ fileId: file.id, name: nameOf(file), slackId });
    }
  }
  return shown;
}

/**
 * The pictures of a decision that follow its message to a reader in a workspace: those it did not
 * show, but a picture that could not be copied, which stays named in the message.
 */
export function toFollow(
  box: PictureBox,
  teamId: string,
  decisionId: string,
  files: readonly DecisionFileRef[],
  shown: readonly Shown[],
): DecisionFileRef[] {
  return files.filter(
    (file) =>
      !shown.some((one) => one.fileId === file.id) &&
      !box.failed.has(`${teamId}:${decisionId}:${file.id}`),
  );
}

/** Copies Slack would not show in a message: shown to no other reader in the hook either. */
export function notShown(
  box: PictureBox,
  teamId: string,
  decisionId: string,
  shown: readonly Shown[],
): void {
  for (const one of shown) {
    box.copies.set(`${teamId}:${decisionId}:${one.fileId}`, null);
  }
}

/**
 * Sends each reader the pictures of the decision they were sent that its message did not show, as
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
        const picture = await readOnce(ctx, box, share.decisionId, file);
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
            files: sent,
            channel_id: share.channel,
            initial_comment: serverWords(share.language).notice.decide.pictures(
              String(sent.length),
            ),
          },
          bot(share.teamId),
        );
      }
    } catch (error) {
      failed(ctx, box, share.teamId, error);
    }
  }
}
