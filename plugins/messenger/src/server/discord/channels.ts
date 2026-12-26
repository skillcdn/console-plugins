// A route to a channel of a Discord server, beside Slack's in `routes.ts`: written against the
// channel as Discord has it, and told, each post kept by where it is, so that it is struck through
// once what it told is taken back. A server holds whoever it lets in, whose accounts are nobody
// the console knows, where a Slack workspace is an organization's own: so a channel that everyone
// in the server reads is told nothing until whoever writes the route says that they may, and how
// the channel stands is asked again before each telling. What stands in a channel is the
// application's, under its name, since a bot writes under nobody else's; the person it is about is
// mentioned, which tells them, and only where they are in that server.
import { type PluginContext, PluginError, type PluginRecord } from "@skillcdn/console/plugin";
import {
  type ChannelView,
  type Language,
  languageOf,
  type RouteAs,
  type RouteKind,
  type RouteView,
} from "../../shared/contracts.js";
import { workspaceLanguage } from "../people.js";
import { isUnset } from "../slack/api.js";
import { serverWords } from "../words.js";
import {
  DiscordError,
  discord,
  discordOn,
  refusalOfDiscord,
  requireDiscord,
  route,
  UNKNOWN_MESSAGE,
} from "./api.js";
import { accountOf, idOf, writerOf } from "./direct.js";
import {
  botInGuild,
  channelOf,
  channelRefused,
  channelsOfGuild,
  type GuildChannel,
  type GuildRole,
  inOrder,
  readByEveryone,
  rolesHeld,
  rolesOfGuild,
} from "./guild.js";
import { wordsOf } from "./message.js";
import { type DiscordRouteData, discordPosts, discordRoutes } from "./records.js";
import {
  connectedServers,
  type DiscordServerRecord,
  discordAppOf,
  serverOfGuild,
} from "./store.js";
import { discordWords } from "./words.js";

type DiscordRouteRecord = PluginRecord<DiscordRouteData>;

/** The routes one kind has at most that are told, and the posts one thing has: more than any has. */
const ROUTES_AT_MOST = 50;

/** A server as a route may name it: one an administrator accepted, its bot's id read. */
async function acceptedServer(
  ctx: PluginContext,
  guildId: string,
): Promise<{ readonly server: DiscordServerRecord; readonly botUserId: string }> {
  const words = discordWords(ctx.language).refused;
  requireDiscord(ctx);
  const botUserId = (await discordAppOf(ctx))?.data.botUserId ?? null;
  if (botUserId === null) {
    throw new PluginError("not_connected", words.notConnected);
  }
  const server = await serverOfGuild(ctx, guildId);
  if (server === null || server.data.state === "removed") {
    throw new PluginError("unknown_server", words.unknownServer(guildId));
  }
  if (server.data.state !== "connected") {
    throw new PluginError("not_accepted", words.notAccepted(server.data.name ?? guildId));
  }
  return { server, botUserId };
}

function viewOf(
  record: DiscordRouteRecord,
  servers: ReadonlyMap<string, DiscordServerRecord>,
): RouteView {
  const { data } = record;
  const server = servers.get(data.guildId);
  return {
    id: record.id,
    messenger: "discord",
    kind: data.kind,
    teamId: data.guildId,
    teamName: server?.data.name ?? null,
    connected: server !== undefined,
    channelId: data.channelId,
    channelName: data.channelName,
    language: data.language,
    as: "app",
    open: data.open,
  };
}

const byGuild = (servers: readonly DiscordServerRecord[]) =>
  new Map(servers.map((server) => [server.data.guildId, server]));

/** What the command `route` is asked of a channel at Discord. */
export interface RouteAsked {
  readonly channel: string;
  readonly kind: RouteKind;
  readonly language: Language | undefined;
  readonly as: RouteAs | undefined;
  readonly server: string | undefined;
  readonly open: boolean;
}

/** Writes a route to a channel of a server, once it is one the bot writes in and may be read. */
export async function routeToDiscord(
  ctx: PluginContext,
  asked: RouteAsked,
): Promise<{ readonly text: string; readonly data: RouteView }> {
  requireDiscord(ctx);
  const words = discordWords(ctx.language).refused;
  if (asked.as === "person") {
    throw new PluginError("app_only", words.appOnly);
  }
  try {
    const channel = await channelOf(ctx, asked.channel);
    if (channel === null) {
      throw new PluginError("unknown_channel", words.unknownChannel(asked.channel));
    }
    const guildId = channel.guild_id;
    if (asked.server !== undefined && asked.server !== guildId) {
      throw new PluginError("unknown_channel", words.unknownChannel(asked.channel));
    }
    const { server, botUserId } = await acceptedServer(ctx, guildId);
    // The agents' own is where agent accounts talk among themselves, and no list offers it.
    if (channel.id === server.data.agentsChannelId) {
      throw new PluginError("agents_channel", words.agentsChannel);
    }
    const [roles, holds] = await Promise.all([
      rolesOfGuild(ctx, guildId),
      rolesHeld(ctx, guildId, botUserId),
    ]);
    const refused = channelRefused(
      channel,
      botInGuild(guildId, botUserId, holds ?? new Set(), roles),
    );
    if (refused === "unseen") {
      throw new PluginError("unknown_channel", words.unknownChannel(asked.channel));
    }
    if (refused === "silent") {
      throw new PluginError("channel_silent", words.channelSilent);
    }
    const name = nameOf(channel);
    if (!asked.open && readByEveryone(channel, roles, guildId)) {
      throw new PluginError("open_channel", words.openChannel(name));
    }
    const data: DiscordRouteData = {
      kind: asked.kind,
      guildId,
      channelId: channel.id,
      channelName: name,
      language: asked.language ?? (await workspaceLanguage(ctx)) ?? languageOf(ctx.language),
      open: asked.open,
    };
    const found = await ctx
      .records(discordRoutes)
      .list({ where: { kind: data.kind, channelId: data.channelId }, limit: 1 });
    const existing = found.items[0];
    const record =
      existing === undefined
        ? await ctx.records(discordRoutes).create(data)
        : await ctx.records(discordRoutes).update(existing.id, data);
    return {
      text: serverWords(ctx.language).said.routeSaved(record.id, name),
      data: viewOf(record, byGuild(await connectedServers(ctx))),
    };
  } catch (error) {
    throw refusalOfDiscord(ctx, error);
  }
}

/** Takes a route to a channel at Discord away; whether there was one by that id. */
export async function unrouteAtDiscord(ctx: PluginContext, id: string): Promise<boolean> {
  const found = await ctx.records(discordRoutes).get(id);
  if (found === null || found.archivedAt !== null) {
    return false;
  }
  await ctx.records(discordRoutes).archive(found.id);
  return true;
}

export async function routesAtDiscord(ctx: PluginContext): Promise<RouteView[]> {
  const page = await ctx.records(discordRoutes).list({ limit: 200, order: { field: "kind" } });
  if (page.items.length === 0) {
    return [];
  }
  const servers = byGuild(await connectedServers(ctx));
  return page.items.map((record) => viewOf(record, servers));
}

const nameOf = (one: GuildChannel): string => {
  const name = (one.name ?? "").trim();
  return (name.length === 0 ? one.id : name).slice(0, 200);
};

/**
 * A server's channels a route may name, as Discord orders them: the text channels the bot sees and
 * writes in, each with whether everyone in the server reads it; the agents' own is none.
 */
export async function channelsAtDiscord(
  ctx: PluginContext,
  guildId: string,
): Promise<ChannelView[]> {
  const { server, botUserId } = await acceptedServer(ctx, guildId);
  let read: readonly [GuildRole[], GuildChannel[], ReadonlySet<string> | null];
  try {
    read = await Promise.all([
      rolesOfGuild(ctx, guildId),
      channelsOfGuild(ctx, guildId),
      rolesHeld(ctx, guildId, botUserId),
    ]);
  } catch (error) {
    throw refusalOfDiscord(ctx, error);
  }
  const [roles, channels, holds] = read;
  const bot = botInGuild(guildId, botUserId, holds ?? new Set(), roles);
  return inOrder(channels)
    .filter(
      ({ channel }) =>
        channel.id !== server.data.agentsChannelId && channelRefused(channel, bot) === null,
    )
    .map(({ channel, category }) => ({
      id: channel.id,
      name: nameOf(channel),
      private: !readByEveryone(channel, roles, guildId),
      member: true,
      category,
    }));
}

/** The one server a listing means where none is named; none where there is none, or several. */
export async function onlyServer(ctx: PluginContext): Promise<string | null> {
  const [first, ...others] = await connectedServers(ctx);
  return first === undefined || others.length > 0 ? null : first.data.guildId;
}

/** Something a producer told, and how a channel reads it. */
export interface ToldThere {
  readonly kind: RouteKind;
  /** The producer, by key, and the thing. */
  readonly plugin: string;
  readonly thing: string;
  /** Whom it is about, mentioned there. */
  readonly personId: string;
  /** The line in the markup messages are written in, the person as they are to be named in it. */
  readonly line: (language: Language, name: string) => string;
}

/** How a telling went: how many channels hold it, and those that do not, each with why. */
export interface WentThere {
  readonly done: number;
  readonly failed: readonly string[];
}

const NOWHERE: WentThere = { done: 0, failed: [] };

/** A channel that did not take it, as a delivery's note names it, with Discord's own word. */
const refusedBy = (name: string, error: DiscordError): string => `#${name}: discord:${error.word}`;

/** Why nothing can be written at Discord now, as a note says it; none where it can. */
async function silenceOf(ctx: PluginContext): Promise<string | null> {
  if ((await writerOf(ctx)) !== null) {
    return null;
  }
  return discordOn(ctx) ? "discord:no_token" : "discord:off";
}

/** What a post says: the line, its person mentioned; struck through, and said so, once taken back. */
function saidThere(what: ToldThere, language: Language, userId: string, struck: boolean): string {
  const line = wordsOf(what.line(language, `<@${userId}>`));
  return struck ? `~~${line}~~\n-# ${serverWords(language).channel.cancelled}` : line;
}

/**
 * Tells the channels a kind is routed to at Discord, each once: of a server an administrator
 * accepted, the person in it. A post is kept as it is made, so that a try after one Discord put
 * off tells the earlier ones no more. A channel gone, closed to the bot or read by everyone since
 * is said in the answer, and the others are told; where the bot can write nowhere, each is said.
 */
export async function tellChannels(ctx: PluginContext, what: ToldThere): Promise<WentThere> {
  const routes = await ctx
    .records(discordRoutes)
    .list({ where: { kind: what.kind }, limit: ROUTES_AT_MOST });
  if (routes.items.length === 0) {
    return NOWHERE;
  }
  const account = await accountOf(ctx, what.personId);
  if (account === null) {
    return NOWHERE;
  }
  const { userId } = account.data;
  const servers = byGuild(await connectedServers(ctx));
  const posted = new Set((await postsOf(ctx, what)).map((post) => post.data.routeId));
  const silence = await silenceOf(ctx);
  const failed: string[] = [];
  let done = posted.size;
  for (const { id, data } of routes.items) {
    if (posted.has(id) || !servers.has(data.guildId)) {
      continue;
    }
    if (silence !== null) {
      failed.push(`#${data.channelName}: ${silence}`);
      continue;
    }
    try {
      if ((await rolesHeld(ctx, data.guildId, userId)) === null) {
        continue;
      }
      // Asked again before each telling: who reads a channel is whoever keeps the server's to
      // change, and nobody here hears of it.
      const channel = await channelOf(ctx, data.channelId);
      if (channel === null) {
        failed.push(`#${data.channelName}: discord:unknown_channel`);
        continue;
      }
      if (
        !data.open &&
        readByEveryone(channel, await rolesOfGuild(ctx, data.guildId), data.guildId)
      ) {
        failed.push(`#${data.channelName}: open_channel`);
        continue;
      }
      const messageId = idOf(
        await discord(ctx, "POST", route`/channels/${data.channelId}/messages`, {
          json: {
            content: saidThere(what, data.language, userId, false),
            // The person it is about is told, and nobody else is rung whatever the words hold.
            allowed_mentions: { parse: [], users: [userId] },
          },
        }),
      );
      done += 1;
      await ctx.records(discordPosts).create({
        plugin: what.plugin,
        thing: what.thing,
        routeId: id,
        channelId: data.channelId,
        messageId,
        userId,
        language: data.language,
      });
    } catch (error) {
      if (error instanceof DiscordError) {
        failed.push(refusedBy(data.channelName, error));
        continue;
      }
      if (isUnset(error)) {
        failed.push(`#${data.channelName}: discord:no_token`);
        continue;
      }
      throw error;
    }
  }
  return { done, failed };
}

async function postsOf(ctx: PluginContext, what: Pick<ToldThere, "plugin" | "thing">) {
  const { items } = await ctx
    .records(discordPosts)
    .list({ where: { thing: what.thing }, limit: ROUTES_AT_MOST });
  return items.filter((post) => post.data.plugin === what.plugin);
}

/**
 * Strikes through what the channels were told of a thing, where each was told: said again as the
 * producer shows it now, under a line that says it was taken back. A post someone deleted is
 * nothing to change; a channel Discord will not change it in is said in the answer, and so is each
 * where the bot can write nowhere, which goes on saying what is no longer so.
 */
export async function strikeInChannels(ctx: PluginContext, what: ToldThere): Promise<WentThere> {
  const posts = await postsOf(ctx, what);
  if (posts.length === 0) {
    return NOWHERE;
  }
  const nameOfRoute = async (data: { readonly routeId: string; readonly channelId: string }) =>
    (await ctx.records(discordRoutes).get(data.routeId))?.data.channelName ?? data.channelId;
  const silence = await silenceOf(ctx);
  const failed: string[] = [];
  let done = 0;
  for (const { data } of posts) {
    if (silence !== null) {
      failed.push(`#${await nameOfRoute(data)}: ${silence}`);
      continue;
    }
    try {
      await discord(ctx, "PATCH", route`/channels/${data.channelId}/messages/${data.messageId}`, {
        json: {
          content: saidThere(what, data.language, data.userId, true),
          allowed_mentions: { parse: [] },
        },
      });
      done += 1;
    } catch (error) {
      const refused = error instanceof DiscordError;
      if (refused && error.code === UNKNOWN_MESSAGE) {
        done += 1;
        continue;
      }
      if (!refused && !isUnset(error)) {
        throw error;
      }
      const name = await nameOfRoute(data);
      failed.push(refused ? refusedBy(name, error) : `#${name}: discord:no_token`);
    }
  }
  return { done, failed };
}
