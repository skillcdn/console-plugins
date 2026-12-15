// The pictures put on a decision, sent after the message that asks it, in the same direct
// message, where an administrator turned on `outbound:files.slack.com` and the workspace's
// installation gives `files:write`. Each is read from the console (`decisions.file`, by the
// decision's id and the file's), taken for a picture by its own first bytes whatever its type
// says, and handed to Slack as Slack takes a file: an upload address asked for, the bytes sent
// there, to `files.slack.com` and no other host, and the files completed into the conversation
// together, in one message of their own. It runs once the event is kept as sent, so that a hook
// ended part way sends no message twice, and stops where the hook's time runs short: a picture
// not sent stays named in the message, as every file is, and the console shows it.
import type { PluginContext } from "@skillcdn/console/plugin";
import type { Language } from "../shared/contracts.js";
import { refusalCode } from "./integrations/hr/contract.js";
import { bot, outbound, SlackError, slack, textOf } from "./slack/api.js";
import { clean } from "./slack/blocks.js";
import { serverWords } from "./words.js";

/** The capability that lets the plugin send a picture to Slack; optional, off until turned on. */
export const PICTURES = "outbound:files.slack.com";
/** The host Slack's upload addresses are on, the one the capability names. */
const UPLOAD_HOST = "files.slack.com";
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

/** The types the console may say a picture is, which are read for one. */
const PICTURE_TYPES = new Set(["image/png", "image/jpeg", "image/gif", "image/webp"]);

/** Whether a file's own first bytes are a PNG, a JPEG, a GIF or a WebP. */
export function isPicture(bytes: Uint8Array): boolean {
  const starts = (...expected: number[]) => expected.every((byte, at) => bytes[at] === byte);
  const ascii = (from: number, text: string) =>
    [...text].every((letter, at) => bytes[from + at] === letter.charCodeAt(0));
  return (
    starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a) ||
    starts(0xff, 0xd8, 0xff) ||
    ascii(0, "GIF87a") ||
    ascii(0, "GIF89a") ||
    (ascii(0, "RIFF") && ascii(8, "WEBP"))
  );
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

/**
 * Sends each reader the pictures of the decision they were sent, as a message after it: none
 * where the capability is off, and none further once the hook's time runs short. What goes wrong
 * is logged and sends the rest on; a workspace that may not take files is passed over after its
 * first refusal.
 */
export async function sendPictures(ctx: PluginContext, shares: readonly Share[]): Promise<void> {
  if (shares.length === 0 || !ctx.plugin.capabilities.includes(PICTURES)) {
    return;
  }
  const read = new Map<string, Uint8Array | null>();
  const refused = new Set<string>();
  for (const share of shares) {
    if (ctx.signal.aborted) {
      return;
    }
    if (refused.has(share.teamId)) {
      continue;
    }
    try {
      const uploaded: { id: string; title: string }[] = [];
      for (const file of share.files) {
        if (ctx.signal.aborted) {
          break;
        }
        const key = `${share.decisionId}:${file.id}`;
        if (!read.has(key)) {
          const found = await ctx.console.decisions.file(share.decisionId, file.id);
          read.set(key, found !== null && isPicture(found.bytes) ? found.bytes : null);
        }
        const bytes = read.get(key) ?? null;
        if (bytes === null) {
          continue;
        }
        const name = clean(file.name, 200) || "picture";
        const asked = await slack(
          ctx,
          "files.getUploadURLExternal",
          { filename: name, length: bytes.length, alt_txt: name },
          bot(share.teamId),
        );
        const url = textOf(asked, "upload_url");
        const id = textOf(asked, "file_id");
        if (url === null || id === null || !isUploadUrl(url)) {
          continue;
        }
        const sent = await outbound(ctx, url, {
          method: "POST",
          headers: { "content-type": "application/octet-stream" },
          body: bytes,
        });
        if (sent.status >= 200 && sent.status < 300) {
          uploaded.push({ id, title: name });
        }
      }
      if (uploaded.length > 0) {
        await slack(
          ctx,
          "files.completeUploadExternal",
          {
            files: uploaded,
            channel_id: share.channel,
            initial_comment: serverWords(share.language).notice.decide.pictures(
              String(uploaded.length),
            ),
          },
          bot(share.teamId),
        );
      }
    } catch (error) {
      if (error instanceof SlackError && NOT_ALLOWED.has(error.code)) {
        refused.add(share.teamId);
      }
      ctx.log.warn("a decision's pictures were not sent", {
        code: error instanceof SlackError ? `slack:${error.code}` : refusalCode(error),
      });
    }
  }
}
