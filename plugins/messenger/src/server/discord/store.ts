// Reading and writing the records of the Discord side: the one application, the servers, the
// links. Each read is bounded, since a collection is read a page at a time.
import type { PluginContext, PluginRecord } from "@skillcdn/console/plugin";
import {
  type AppProblem,
  type DiscordAppData,
  type DiscordLinkData,
  type DiscordServerData,
  discordApps,
  discordLinks,
  discordServers,
  type ServerProblem,
} from "./records.js";

export type DiscordAppRecord = PluginRecord<DiscordAppData>;
export type DiscordServerRecord = PluginRecord<DiscordServerData>;
export type DiscordLinkRecord = PluginRecord<DiscordLinkData>;

/** At most this many pages of two hundred links are read: ten thousand accounts. */
const PAGES_AT_MOST = 50;
/** The servers read at once: those waiting or accepted, and those that went, which stay kept. */
const SERVERS_KEPT_AT_MOST = 200;

/** The application, once `discord-connect` read it; none before. */
export async function discordAppOf(ctx: PluginContext): Promise<DiscordAppRecord | null> {
  return (await ctx.records(discordApps).list({ limit: 1 })).items[0] ?? null;
}

/** Notes what is wrong with the application, with Discord's own word of it where it said one. */
export async function noteDiscordProblem(
  ctx: PluginContext,
  app: DiscordAppRecord,
  problem: AppProblem,
  detail: string | null = null,
): Promise<void> {
  if (app.data.problem === problem && app.data.problemDetail === detail) {
    return;
  }
  await ctx.records(discordApps).update(app.id, {
    problem,
    problemDetail: detail === null ? null : detail.slice(0, 100),
    problemAt: ctx.now().toISOString(),
  });
}

/** Every server kept, waiting, connected or gone. */
export async function serversOf(ctx: PluginContext): Promise<DiscordServerRecord[]> {
  return [...(await ctx.records(discordServers).list({ limit: SERVERS_KEPT_AT_MOST })).items];
}

/** The servers an administrator accepted, the first accepted first. */
export async function connectedServers(ctx: PluginContext): Promise<DiscordServerRecord[]> {
  const found = await ctx
    .records(discordServers)
    .list({ where: { state: "connected" }, limit: SERVERS_KEPT_AT_MOST });
  return [...found.items].sort((a, b) =>
    (a.data.acceptedAt ?? "").localeCompare(b.data.acceptedAt ?? ""),
  );
}

export async function serverOfGuild(
  ctx: PluginContext,
  guildId: string,
): Promise<DiscordServerRecord | null> {
  return (
    (await ctx.records(discordServers).list({ where: { guildId }, limit: 1 })).items[0] ?? null
  );
}

export async function saveServer(
  ctx: PluginContext,
  server: DiscordServerRecord,
  patch: Partial<DiscordServerData>,
): Promise<DiscordServerRecord> {
  return ctx.records(discordServers).update(server.id, patch);
}

/** Notes what is wrong in a server, or that nothing is; answers the server as it stands after. */
export async function noteServerProblem(
  ctx: PluginContext,
  server: DiscordServerRecord,
  problem: ServerProblem | null,
  detail: string | null = null,
): Promise<DiscordServerRecord> {
  if (server.data.problem === problem && server.data.problemDetail === detail) {
    return server;
  }
  return saveServer(ctx, server, {
    problem,
    problemDetail: detail === null ? null : detail.slice(0, 100),
    problemAt: problem === null ? null : ctx.now().toISOString(),
  });
}

/** A person's link, live; none where they have none. */
export async function linkOfPerson(
  ctx: PluginContext,
  personId: string,
): Promise<DiscordLinkRecord | null> {
  return (await ctx.records(discordLinks).list({ where: { personId }, limit: 1 })).items[0] ?? null;
}

/**
 * The accounts at Discord, by whose each is, that a message to a reader may mention: the reader's
 * own, and of those it names the ones in a server the reader is in too, an agent account's bot
 * among them. Discord's app says such an account by its name and one it has not met by a number.
 * Who is in a server is read from the roles given there, so that nothing is asked of Discord: a
 * server that names no role says nobody is in it.
 */
export async function accountsBeside(
  ctx: PluginContext,
  reader: DiscordLinkRecord,
  personIds: readonly (string | undefined)[],
): Promise<Map<string, string>> {
  const found = new Map([[reader.data.personId, reader.data.userId]]);
  const servers = new Set(reader.data.given.map(({ guildId }) => guildId));
  const wanted = [...new Set(personIds)].filter((id): id is string => id !== undefined);
  for (let from = 0; from < wanted.length && servers.size > 0; from += 100) {
    const { items } = await ctx.records(discordLinks).list({
      where: { personId: { in: wanted.slice(from, from + 100) } },
      limit: 200,
    });
    for (const { data } of items) {
      if (data.given.some(({ guildId }) => servers.has(guildId))) {
        found.set(data.personId, data.userId);
      }
    }
  }
  return found;
}

/** The live links to an account at Discord: one, but where two were written at one moment. */
export async function linksOfUser(
  ctx: PluginContext,
  userId: string,
): Promise<DiscordLinkRecord[]> {
  return [...(await ctx.records(discordLinks).list({ where: { userId }, limit: 10 })).items];
}

/** Every live link. */
export async function everyLink(ctx: PluginContext): Promise<DiscordLinkRecord[]> {
  const found: DiscordLinkRecord[] = [];
  let after: string | undefined;
  for (let page = 0; page < PAGES_AT_MOST; page += 1) {
    const read = await ctx.records(discordLinks).list({
      limit: 200,
      ...(after === undefined ? {} : { after }),
    });
    found.push(...read.items);
    after = read.after ?? undefined;
    if (after === undefined) {
      break;
    }
  }
  return found;
}
