// A direct message at Discord: what the console told a member, sent to the account they linked, by
// the bot of the organization's one application. It is sent where Discord is on, its application
// stands with its token taken and sends what is pressed to the endpoint, and a server is accepted,
// since a bot writes to nobody it shares no server with. An account that takes no message of the
// bot's is said to the caller, who sends it another way where there is one. A message that asks a
// decision is kept by where it is, and drawn again once the decision is answered.
import { type PluginContext, PluginError, type PluginRecord } from "@skillcdn/console/plugin";
import { isTokenProblem } from "../disconnected.js";
import type { Carried, PictureBox, Pictures, Shown } from "../pictures.js";
import { carriedPictures } from "../pictures.js";
import { isUnanswered, isUnset } from "../slack/api.js";
import type { Block } from "../slack/blocks.js";
import {
  codeOf,
  DiscordError,
  discord,
  discordOn,
  EXPLICIT_CONTENT,
  isClosed,
  isSnowflake,
  isTokenGone,
  route,
} from "./api.js";
import { componentsMessage, type DiscordMessage, messageOf } from "./message.js";
import { type DiscordAskedData, discordAsked } from "./records.js";
import {
  connectedServers,
  type DiscordAppRecord,
  type DiscordLinkRecord,
  discordAppOf,
  linkOfPerson,
} from "./store.js";

export type DiscordAskedRecord = PluginRecord<DiscordAskedData>;

/**
 * Whether Discord may take the message without its files: they are too large, not as it takes them,
 * or explicit by its own reading. An account that takes no message takes none without them either.
 */
const refusesFiles = (error: unknown): boolean =>
  error instanceof DiscordError &&
  (error.code === EXPLICIT_CONTENT ||
    ((error.status === 400 || error.status === 413) && !isClosed(error)));
/** The messages one decision is asked in at once, at most, as in Slack. */
const ASKED_AT_MOST = 100;

/** Whether a direct message can be sent at Discord at all, and what is pressed in it is heard. */
export async function discordSends(ctx: PluginContext): Promise<boolean> {
  const app = await writerOf(ctx);
  return app?.data.endpointSet === true && (await connectedServers(ctx)).length > 0;
}

/** The application whose bot can write at Discord now: Discord is on, and its token was taken. */
export async function writerOf(ctx: PluginContext): Promise<DiscordAppRecord | null> {
  const app = discordOn(ctx) ? await discordAppOf(ctx) : null;
  return app === null || isTokenProblem(app.data.problem) ? null : app;
}

/** The account a person linked to themselves; an agent account's bot is no reader's. */
export async function accountOf(
  ctx: PluginContext,
  personId: string,
): Promise<DiscordLinkRecord | null> {
  const link = await linkOfPerson(ctx, personId);
  return link !== null && link.data.kind === "person" ? link : null;
}

/** What a line of the log says of a failure. */
export const wordOf = (error: unknown): string | null =>
  error instanceof DiscordError ? error.word : codeOf(error);

export const idOf = (answer: unknown): string => {
  const id = (answer as { readonly id?: unknown } | null)?.id;
  if (!isSnowflake(id)) {
    throw new PluginError("failed", "Discord did not say what it made");
  }
  return id;
};

async function posted(
  ctx: PluginContext,
  channelId: string,
  message: DiscordMessage,
  pictures: readonly Carried[],
): Promise<string> {
  return idOf(
    await discord(ctx, "POST", route`/channels/${channelId}/messages`, {
      json: {
        ...message,
        ...(pictures.length === 0
          ? {}
          : {
              attachments: pictures.map((one, id) => ({
                id,
                filename: one.copy,
                description: one.name,
              })),
            }),
      },
      files: pictures.map((one) => ({
        name: one.copy,
        contentType: one.contentType,
        bytes: one.bytes,
      })),
    }),
  );
}

/** A message to send: whose, the pictures that go with it, and how it is drawn with those it shows. */
export interface Direct {
  readonly personId: string;
  /** The decision it asks, to be drawn again once that is answered. */
  readonly decisionId: string | null;
  readonly pictures: Pictures | null;
  readonly draw: (shown: readonly Shown[]) => readonly Block[];
  /** What the button to its thing on the console says, in the reader's language. */
  readonly open: string;
}

/**
 * Sends a message to an account. Answers `sent`; `closed` where the account takes no message of the
 * bot's; and `out` where Discord took none at all, its token missing or refused. Any other failure
 * is thrown, for the delivery to be tried again. One Discord refused with its pictures is sent
 * without them, and names them.
 */
export async function sendDirect(
  ctx: PluginContext,
  box: PictureBox,
  account: DiscordLinkRecord,
  message: Direct,
): Promise<"sent" | "closed" | "out"> {
  const { userId } = account.data;
  try {
    const channelId = idOf(
      await discord(ctx, "POST", "/users/@me/channels", { json: { recipient_id: userId } }),
    );
    let pictures =
      message.pictures === null ? [] : await carriedPictures(ctx, box, message.pictures);
    const drawn = (shown: readonly Shown[]) => messageOf(message.draw(shown), message.open);
    let messageId: string;
    try {
      messageId = await posted(ctx, channelId, drawn(pictures), pictures);
    } catch (error) {
      if (pictures.length === 0 || !refusesFiles(error)) {
        throw error;
      }
      ctx.log.warn("a message's pictures were not taken by Discord", { code: wordOf(error) });
      pictures = [];
      messageId = await posted(ctx, channelId, drawn(pictures), pictures);
    }
    if (message.decisionId !== null) {
      await ctx.records(discordAsked).create({
        decisionId: message.decisionId,
        personId: message.personId,
        userId,
        channelId,
        messageId,
        shown: pictures.map(({ fileId, copy }) => ({ fileId, copy })),
      });
    }
    return "sent";
  } catch (error) {
    if (isClosed(error)) {
      return "closed";
    }
    if (isTokenGone(error) || isUnset(error)) {
      ctx.log.warn("Discord took no message", {
        code: wordOf(error),
      });
      return "out";
    }
    throw error;
  }
}

/** Where a decision was asked at Discord, each message once. */
export async function askedAtDiscord(
  ctx: PluginContext,
  decisionId: string,
): Promise<DiscordAskedRecord[]> {
  const found = await ctx
    .records(discordAsked)
    .list({ where: { decisionId }, limit: ASKED_AT_MOST });
  return [...found.items];
}

/**
 * A message drawn again in its place, its files left as they are. One Discord refuses, the message
 * gone among them, is left; one it asks to wait for, or that nobody answered, is thrown, so that
 * the next try draws it. One sent as components alone takes nothing else (`componentsMessage`),
 * which Discord says by refusing it, and is drawn as that.
 */
export async function drawAgain(
  ctx: PluginContext,
  record: DiscordAskedRecord,
  blocks: readonly Block[],
  open: string,
): Promise<void> {
  const { channelId, messageId } = record.data;
  const draw = (json: unknown) =>
    discord(ctx, "PATCH", route`/channels/${channelId}/messages/${messageId}`, { json });
  try {
    await draw(messageOf(blocks, open)).catch((error: unknown) => {
      if (error instanceof DiscordError && error.status === 400) {
        return draw(componentsMessage(blocks));
      }
      throw error;
    });
  } catch (error) {
    ctx.log.warn("an answered decision's message at Discord was not drawn again", {
      code: wordOf(error),
    });
    if ((error instanceof PluginError && error.code === "rate_limited") || isUnanswered(error)) {
      throw error;
    }
  }
}
