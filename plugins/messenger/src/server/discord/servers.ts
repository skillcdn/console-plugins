// The servers the application's bot is in. A server is listed once the bot is seen in it and
// waits: an administrator of the console accepts it, as a Slack workspace is accepted (ADR-0016),
// since what is said to the console of an accepted server's accounts an agent account takes as
// who wrote to it. Whoever keeps the messenger says the rest of an accepted server: the role a
// linked person is given and the one an agent account's bot is, the channel a bot proves itself
// in, and the one channel the plugin makes, for the agent accounts alone. A role is taken only
// where it manages nothing, so that linking opens channels and never the keeping of a server.
import { arg, defineCommand, type PluginContext, PluginError, z } from "@skillcdn/console/plugin";
import type { DiscordServerView } from "../../shared/contracts.js";
import { administers, callerPerson, ROLE, requireRole } from "../access.js";
import { saysAccounts } from "../accounts.js";
import { answeredForServer, sayAccountsOfServer } from "./accounts.js";
import { discord, isGone, isSnowflake, refusalOfDiscord, requireDiscord, route } from "./api.js";
import { type DiscordServerData, discordServers, SERVERS_AT_MOST, snowflake } from "./records.js";
import { rolesPass } from "./roles.js";
import {
  type DiscordAppRecord,
  type DiscordServerRecord,
  discordAppOf,
  noteServerProblem,
  saveServer,
  serverOfGuild,
  serversOf,
} from "./store.js";
import { discordWords } from "./words.js";

/** The role calls one command makes at most; what is left is the hourly pass's. */
export const ROLE_CALLS_A_COMMAND = 20;

/** Discord's permissions, by their bits. */
const BIT = {
  kickMembers: 1n << 1n,
  banMembers: 1n << 2n,
  administrator: 1n << 3n,
  manageChannels: 1n << 4n,
  manageGuild: 1n << 5n,
  viewAuditLog: 1n << 7n,
  viewChannel: 1n << 10n,
  sendMessages: 1n << 11n,
  manageMessages: 1n << 13n,
  embedLinks: 1n << 14n,
  attachFiles: 1n << 15n,
  readMessageHistory: 1n << 16n,
  mentionEveryone: 1n << 17n,
  manageNicknames: 1n << 27n,
  manageRoles: 1n << 28n,
  manageWebhooks: 1n << 29n,
  manageExpressions: 1n << 30n,
  manageEvents: 1n << 33n,
  manageThreads: 1n << 34n,
  createPrivateThreads: 1n << 36n,
  sendMessagesInThreads: 1n << 38n,
  moderateMembers: 1n << 40n,
} as const;

/**
 * What the bot asks of a server when it is added: to see channels, write, embed, attach and read
 * back, to give a role and to make the agents' channel, with what it allows there. It asks to
 * mention nobody at large and to administer nothing.
 */
export const BOT_PERMISSIONS =
  BIT.viewChannel |
  BIT.sendMessages |
  BIT.embedLinks |
  BIT.attachFiles |
  BIT.readMessageHistory |
  BIT.manageChannels |
  BIT.manageRoles |
  BIT.createPrivateThreads |
  BIT.sendMessagesInThreads;

/** What a role the plugin gives may not carry: anything that manages the server or its people. */
const MANAGES =
  BIT.kickMembers |
  BIT.banMembers |
  BIT.administrator |
  BIT.manageChannels |
  BIT.manageGuild |
  BIT.viewAuditLog |
  BIT.manageMessages |
  BIT.mentionEveryone |
  BIT.manageNicknames |
  BIT.manageRoles |
  BIT.manageWebhooks |
  BIT.manageExpressions |
  BIT.manageEvents |
  BIT.manageThreads |
  BIT.moderateMembers;

/** What the agents' role may do in the agents' channel: read it and open private threads there. */
const AGENTS_MAY =
  BIT.viewChannel | BIT.sendMessagesInThreads | BIT.createPrivateThreads | BIT.readMessageHistory;

/** A text channel of a server, as Discord numbers the kinds. */
const TEXT_CHANNEL = 0;
/** The name the agents' channel is made under; whoever keeps the server renames it there. */
const AGENTS_CHANNEL = "agents";

const guildBrief = z.object({ id: snowflake, name: z.string().optional() });
const guildWhole = z.object({
  id: snowflake,
  name: z.string().optional(),
  system_channel_id: z.string().nullish(),
});
const roleOf = z.object({
  id: snowflake,
  name: z.string().optional(),
  permissions: z.string().regex(/^\d{1,40}$/),
  managed: z.boolean().optional(),
});
const channelOf = z.object({
  id: snowflake,
  type: z.number().int(),
  guild_id: z.string().optional(),
});

const nameOf = (name: string | undefined): string | null =>
  name === undefined || name.trim().length === 0 ? null : name.trim().slice(0, 200);

/** The link that adds the bot to a server, to one named where one is. */
export function installUrlOf(applicationId: string, guildId: string | null = null): string {
  const query = new URLSearchParams({
    client_id: applicationId,
    scope: "bot applications.commands",
    permissions: BOT_PERMISSIONS.toString(),
    ...(guildId === null ? {} : { guild_id: guildId, disable_guild_select: "true" }),
  });
  return `https://discord.com/oauth2/authorize?${query.toString()}`;
}

/** Whether the bot is in a server now, asked of the server itself. */
async function guildOf(
  ctx: PluginContext,
  guildId: string,
): Promise<z.infer<typeof guildWhole> | null> {
  try {
    const found = guildWhole.safeParse(await discord(ctx, "GET", route`/guilds/${guildId}`));
    return found.success ? found.data : null;
  } catch (error) {
    if (isGone(error)) {
      return null;
    }
    throw error;
  }
}

function blankServer(guildId: string, name: string | null, now: string): DiscordServerData {
  return {
    guildId,
    name,
    state: "pending",
    acceptedBy: null,
    acceptedAt: null,
    memberRoleId: null,
    agentRoleId: null,
    entranceChannelId: null,
    agentsChannelId: null,
    commandsAt: null,
    problem: null,
    problemAt: null,
    seenAt: now,
  };
}

/**
 * Reads the servers the bot is in and brings the records to them: one seen for the first time
 * waits, one that came back after it went waits again, and one the bot is no longer in, asked of
 * by itself before it is believed, is taken away, with everything said of its accounts.
 */
export async function refreshServers(ctx: PluginContext): Promise<void> {
  const listed = z
    .array(z.unknown())
    .max(200)
    .parse(await discord(ctx, "GET", "/users/@me/guilds", { query: { limit: "200" } }));
  const seen = new Map<string, string | null>();
  for (const raw of listed) {
    const parsed = guildBrief.safeParse(raw);
    if (parsed.success) {
      seen.set(parsed.data.id, nameOf(parsed.data.name));
    }
  }
  const now = ctx.now().toISOString();
  const words = discordWords(ctx.language).problem;
  const kept = await serversOf(ctx);
  for (const server of kept) {
    const { guildId, state } = server.data;
    if (seen.has(guildId)) {
      const name = seen.get(guildId) ?? server.data.name;
      if (state === "removed") {
        // Back in a server it had left, or one someone disconnected: it waits to be accepted again.
        await saveServer(ctx, server, {
          state: "pending",
          name,
          seenAt: now,
          acceptedBy: null,
          acceptedAt: null,
          problem: null,
          problemAt: null,
        });
      } else if (name !== server.data.name) {
        await saveServer(ctx, server, { name, seenAt: now });
      }
      continue;
    }
    if (state === "removed" || (await guildOf(ctx, guildId)) !== null) {
      continue;
    }
    if (state === "pending") {
      await ctx.records(discordServers).archive(server.id);
      continue;
    }
    const gone = await saveServer(ctx, server, {
      state: "removed",
      acceptedBy: null,
      problem: words.left,
      problemAt: now,
    });
    await sayAccountsOfServer(ctx, gone);
  }
  const known = new Set(kept.map((server) => server.data.guildId));
  let room = SERVERS_AT_MOST - kept.filter((server) => server.data.state !== "removed").length;
  for (const [guildId, name] of seen) {
    if (!known.has(guildId) && room > 0) {
      await ctx.records(discordServers).create(blankServer(guildId, name, now));
      room -= 1;
    }
  }
}

/** The one command the application has in a server: where to link an account, and one's role now. */
export const LINK_COMMAND = "link";

/** Writes the server's commands: the whole list, which is the one command. */
async function registerCommands(
  ctx: PluginContext,
  app: DiscordAppRecord,
  guildId: string,
): Promise<void> {
  const en = discordWords("en").command;
  const ko = discordWords("ko").command;
  await discord(
    ctx,
    "PUT",
    route`/applications/${app.data.applicationId}/guilds/${guildId}/commands`,
    {
      json: [
        {
          name: LINK_COMMAND,
          type: 1,
          description: en.description,
          name_localizations: { ko: ko.name },
          description_localizations: { ko: ko.description },
        },
      ],
    },
  );
}

/** Refuses a role the plugin is not to give: none of the server's, everyone's, an app's own, or one that manages. */
async function checkedRole(ctx: PluginContext, guildId: string, roleId: string): Promise<void> {
  const words = discordWords(ctx.language).refused;
  if (roleId === guildId) {
    throw new PluginError("role_everyone", words.roleEveryone);
  }
  const roles = z
    .array(z.unknown())
    .max(1000)
    .parse(await discord(ctx, "GET", route`/guilds/${guildId}/roles`));
  const found = roles
    .map((raw) => roleOf.safeParse(raw))
    .find((parsed) => parsed.success && parsed.data.id === roleId);
  if (found === undefined || !found.success) {
    throw new PluginError("unknown_role", words.unknownRole(roleId));
  }
  if (found.data.managed === true) {
    throw new PluginError("role_managed", words.roleManaged);
  }
  if ((BigInt(found.data.permissions) & MANAGES) !== 0n) {
    throw new PluginError("role_manages", words.roleManages);
  }
}

/** Refuses a channel that is not a text channel of the server. */
async function checkedTextChannel(
  ctx: PluginContext,
  guildId: string,
  channelId: string,
): Promise<void> {
  const words = discordWords(ctx.language).refused;
  let found: z.infer<typeof channelOf> | null = null;
  try {
    const parsed = channelOf.safeParse(await discord(ctx, "GET", route`/channels/${channelId}`));
    found = parsed.success ? parsed.data : null;
  } catch (error) {
    if (!isGone(error)) {
      throw error;
    }
  }
  if (found === null || found.guild_id !== guildId || found.type !== TEXT_CHANNEL) {
    throw new PluginError("not_text_channel", words.notTextChannel(channelId));
  }
}

/** Whether a channel the server names still stands at Discord. */
async function channelStands(ctx: PluginContext, channelId: string): Promise<boolean> {
  try {
    await discord(ctx, "GET", route`/channels/${channelId}`);
    return true;
  } catch (error) {
    if (isGone(error)) {
      return false;
    }
    throw error;
  }
}

/**
 * Makes the agents' channel: a text channel nobody sees but the role the server names for agent
 * accounts and the plugin's own bot, where the agents open private threads between themselves.
 */
async function makeAgentsChannel(
  ctx: PluginContext,
  app: DiscordAppRecord,
  server: DiscordServerRecord,
  agentRoleId: string,
): Promise<string> {
  const words = discordWords(ctx.language);
  if (app.data.botUserId === null) {
    throw new PluginError("not_connected", words.refused.notConnected);
  }
  const guildId = server.data.guildId;
  const made = channelOf.safeParse(
    await discord(ctx, "POST", route`/guilds/${guildId}/channels`, {
      json: {
        name: AGENTS_CHANNEL,
        type: TEXT_CHANNEL,
        topic: words.agentsChannelTopic,
        permission_overwrites: [
          { id: guildId, type: 0, deny: BIT.viewChannel.toString() },
          { id: agentRoleId, type: 0, allow: AGENTS_MAY.toString() },
          {
            id: app.data.botUserId,
            type: 1,
            allow: (AGENTS_MAY | BIT.sendMessages).toString(),
          },
        ],
      },
    }),
  );
  if (!made.success) {
    throw new PluginError("discord", words.refused.discordSaid("no_channel"));
  }
  return made.data.id;
}

/** A server as the status and the page say it. */
export async function serverView(
  ctx: PluginContext,
  server: DiscordServerRecord,
): Promise<DiscordServerView> {
  const { data } = server;
  let acceptedBy: DiscordServerView["acceptedBy"] = null;
  let answered = false;
  try {
    const person = data.acceptedBy === null ? null : await ctx.console.people.get(data.acceptedBy);
    acceptedBy =
      person === null ? null : { id: person.id, login: person.login, name: person.name ?? null };
    answered = await answeredForServer(ctx, server);
  } catch {
    // Without the people, the server is said as nobody's: nothing is told of it either.
  }
  return {
    guildId: data.guildId,
    name: data.name,
    state: data.state === "connected" ? "connected" : "pending",
    acceptedBy,
    acceptedAt: data.acceptedAt,
    accounts: !saysAccounts(ctx) ? "off" : answered ? "told" : "administrator",
    mayAccept: administers(ctx),
    memberRoleId: data.memberRoleId,
    agentRoleId: data.agentRoleId,
    entranceChannelId: data.entranceChannelId,
    agentsChannelId: data.agentsChannelId,
    problem: data.problem,
    problemAt: data.problemAt,
  };
}

/** The id a flag names, or `none` to name none any more; refused where it is neither. */
function idOrNone(ctx: PluginContext, value: string | undefined): string | null | undefined {
  if (value === undefined) {
    return undefined;
  }
  const word = value.trim();
  if (word.toLowerCase() === "none") {
    return null;
  }
  if (!isSnowflake(word)) {
    throw new PluginError("invalid_id", discordWords(ctx.language).refused.invalidId(word));
  }
  return word;
}

const idArg = (about: string) => arg.text({ about, optional: true, max: 20 });

export const discordServer = defineCommand({
  about: "Accepts a Discord server, or says its roles, its entrance and its agents' channel.",
  args: {
    server: arg.text({ about: "the server's id at Discord, as status lists them", max: 20 }),
    accept: arg.boolean({
      about: "accept the server, as an administrator of the console",
      optional: true,
    }),
    disconnect: arg.boolean({ about: "take the server away", optional: true }),
    "member-role": idArg("the id of the role a linked person is given; none to give none"),
    "agent-role": idArg(
      "the id of the role a linked agent account's bot is given; none to give none",
    ),
    entrance: idArg("the id of the text channel a bot proves itself in; none to name none"),
    "agents-channel": arg.boolean({
      about: "make the channel the agent accounts alone see",
      optional: true,
    }),
  },
  roles: [ROLE],
  async run(ctx, args) {
    requireRole(ctx);
    requireDiscord(ctx);
    const words = discordWords(ctx.language);
    const guildId = args.server.trim();
    if (!isSnowflake(guildId)) {
      throw new PluginError("invalid_id", words.refused.invalidId(guildId));
    }
    const app = await discordAppOf(ctx);
    if (app === null) {
      throw new PluginError("not_connected", words.refused.notConnected);
    }
    const memberRole = idOrNone(ctx, args["member-role"]);
    const agentRole = idOrNone(ctx, args["agent-role"]);
    const entrance = idOrNone(ctx, args.entrance);
    const said: string[] = [];
    try {
      let server = await serverOfGuild(ctx, guildId);
      if (args.disconnect === true) {
        if (server === null || server.data.state === "removed") {
          throw new PluginError("unknown_server", words.refused.unknownServer(guildId));
        }
        const gone = await saveServer(ctx, server, { state: "removed", acceptedBy: null });
        await sayAccountsOfServer(ctx, gone);
        const { left } = await rolesPass(ctx, ROLE_CALLS_A_COMMAND);
        return {
          text: [
            words.said.disconnected(gone.data.name ?? guildId),
            ...(left > 0 ? [words.said.rolesLeft(String(left))] : []),
          ].join("\n"),
          data: { server: guildId, state: "removed" },
        };
      }
      if (args.accept === true) {
        // Accepting is what makes a server's accounts trusted: an administrator's alone.
        if (!administers(ctx)) {
          throw new PluginError("forbidden", words.refused.acceptAdmin);
        }
        const guild = await guildOf(ctx, guildId);
        if (guild === null) {
          throw new PluginError("unknown_server", words.refused.unknownServer(guildId));
        }
        const now = ctx.now().toISOString();
        const name = nameOf(guild.name);
        const system = isSnowflake(guild.system_channel_id) ? guild.system_channel_id : null;
        if (server === null) {
          const others = (await serversOf(ctx)).filter((one) => one.data.state !== "removed");
          if (others.length >= SERVERS_AT_MOST) {
            throw new PluginError("too_many", words.refused.tooManyServers);
          }
          server = await ctx.records(discordServers).create(blankServer(guildId, name, now));
        }
        server = await saveServer(ctx, server, {
          state: "connected",
          name,
          acceptedBy: callerPerson(ctx)?.id ?? null,
          acceptedAt: now,
          seenAt: now,
          entranceChannelId: server.data.entranceChannelId ?? system,
          problem: null,
          problemAt: null,
        });
        try {
          await registerCommands(ctx, app, guildId);
          server = await saveServer(ctx, server, { commandsAt: now });
        } catch (error) {
          if (error instanceof PluginError) {
            throw error;
          }
          server = await noteServerProblem(ctx, server, words.problem.commands);
        }
        await sayAccountsOfServer(ctx, server);
        said.push(words.said.accepted(name ?? guildId));
      }
      if (server === null || server.data.state === "removed") {
        throw new PluginError("unknown_server", words.refused.unknownServer(guildId));
      }
      const changes = memberRole !== undefined || agentRole !== undefined || entrance !== undefined;
      if ((changes || args["agents-channel"] === true) && server.data.state !== "connected") {
        throw new PluginError(
          "not_accepted",
          words.refused.notAccepted(server.data.name ?? guildId),
        );
      }
      if (typeof memberRole === "string") {
        await checkedRole(ctx, guildId, memberRole);
      }
      if (typeof agentRole === "string") {
        await checkedRole(ctx, guildId, agentRole);
      }
      if (typeof entrance === "string") {
        await checkedTextChannel(ctx, guildId, entrance);
      }
      if (changes) {
        server = await saveServer(ctx, server, {
          ...(memberRole === undefined ? {} : { memberRoleId: memberRole }),
          ...(agentRole === undefined ? {} : { agentRoleId: agentRole }),
          ...(entrance === undefined ? {} : { entranceChannelId: entrance }),
        });
        said.push(words.said.serverSaved(server.data.name ?? guildId));
      }
      if (args["agents-channel"] === true) {
        const role = server.data.agentRoleId;
        if (role === null) {
          throw new PluginError("no_agent_role", words.refused.noAgentRole);
        }
        const kept = server.data.agentsChannelId;
        if (kept !== null && (await channelStands(ctx, kept))) {
          said.push(words.said.agentsChannelStands(kept));
        } else {
          const made = await makeAgentsChannel(ctx, app, server, role);
          server = await saveServer(ctx, server, { agentsChannelId: made });
          said.push(words.said.agentsChannelMade(made));
        }
      }
      if (args.accept === true || memberRole !== undefined || agentRole !== undefined) {
        const { left } = await rolesPass(ctx, ROLE_CALLS_A_COMMAND);
        if (left > 0) {
          said.push(words.said.rolesLeft(String(left)));
        }
      }
      const view = await serverView(ctx, server);
      if (said.length === 0) {
        said.push(words.said.serverStands(view.name ?? guildId, view.state));
      }
      return { text: said.join("\n"), data: { server: view } };
    } catch (error) {
      throw refusalOfDiscord(ctx, error);
    }
  },
});
