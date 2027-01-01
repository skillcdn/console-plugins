// The servers the application's bot is in. A server is listed once the bot is seen in it and
// waits: an administrator of the console accepts it, as a Slack workspace is accepted (ADR-0016),
// since what is said to the console of an accepted server's accounts an agent account takes as
// who wrote to it. Whoever keeps the messenger says the rest of an accepted server: the role a
// linked person is given and the one an agent account's bot is, the channel a bot proves itself
// in, and the one channel the plugin makes, for the agent accounts alone. A role is taken only
// where it manages nothing (guild.ts), so that linking opens channels and never the keeping of a
// server; and what is asked is held against Discord before any of it is written.
import { arg, defineCommand, type PluginContext, PluginError, z } from "@skillcdn/console/plugin";
import type { DiscordServerView } from "../../shared/contracts.js";
import { administers, callerPerson, ROLE, requireRole } from "../access.js";
import { saysAccounts } from "../accounts.js";
import { itemOfServer, keepDisconnected } from "../disconnected.js";
import { hrState } from "../integrations/hr/contract.js";
import { brokenSince } from "../store.js";
import { answeredForServer, sayAccountsOfServer } from "./accounts.js";
import {
  codeOf,
  DiscordError,
  discord,
  discordOn,
  isGone,
  isSnowflake,
  refusalOfDiscord,
  requireDiscord,
  route,
} from "./api.js";
import {
  agentsChannelPermissions,
  agentsMay,
  BOT_PERMISSIONS,
  botInGuild,
  channelRefused,
  channelsOfGuild,
  roleRefused,
  rolesHeld,
  rolesOfGuild,
  TEXT_CHANNEL,
} from "./guild.js";
import { keepLinkNotices } from "./notices.js";
import { type DiscordServerData, discordServers, SERVERS_AT_MOST, snowflake } from "./records.js";
import { hasRoleProblem, rolesPass } from "./roles.js";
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

/** The name the agents' channel is made under; whoever keeps the server renames it there. */
const AGENTS_CHANNEL = "agents";

const guildBrief = z.object({ id: snowflake, name: z.string().optional() });
const guildWhole = z.object({
  id: snowflake,
  name: z.string().optional(),
  system_channel_id: z.string().nullish(),
});
const nameOf = (name: string | undefined): string | null =>
  name === undefined || name.trim().length === 0 ? null : name.trim().slice(0, 200);

/** The link that adds the bot to a server, which whoever opens it chooses. */
export function installUrlOf(applicationId: string): string {
  const query = new URLSearchParams({
    client_id: applicationId,
    scope: "bot applications.commands",
    permissions: BOT_PERMISSIONS.toString(),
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
    inviteUrl: null,
    commandsAt: null,
    problem: null,
    problemDetail: null,
    problemAt: null,
    seenAt: now,
  };
}

/** What a server that waits again is: nobody's answer for it, and nothing wrong said of it. */
const WAITING = {
  state: "pending",
  acceptedBy: null,
  acceptedAt: null,
  problem: null,
  problemDetail: null,
  problemAt: null,
} as const;

/**
 * Reads the servers the bot is in and brings the records to them: one seen for the first time
 * waits, one that came back after it went waits again, and one the bot is no longer in, asked of
 * by itself before it is believed, is taken away, with everything said of its accounts. An accepted
 * one whose commands are not those it is to have has them registered now.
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
  const app = await discordAppOf(ctx);
  const kept = await serversOf(ctx);
  const leave = await leaveWanted(ctx);
  for (const server of kept) {
    const { guildId, state } = server.data;
    if (seen.has(guildId)) {
      const name = seen.get(guildId) ?? server.data.name;
      if (state === "removed") {
        // Back in a server it had left: it waits to be accepted again.
        await saveServer(ctx, server, { ...WAITING, name, seenAt: now });
        continue;
      }
      const after =
        name === server.data.name ? server : await saveServer(ctx, server, { name, seenAt: now });
      if (app !== null && owesCommands(after, leave)) {
        await withCommands(ctx, app, after, leave);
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
      ...WAITING,
      state: "removed",
      brokenAt: now,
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

/** The application's command in every server: where to link an account, and one's role now. */
export const LINK_COMMAND = "link";
/**
 * The one beside it while HR is on: one's own leave. Never the word "leave", by which a person
 * would think to leave the server.
 */
export const LEAVE_COMMAND = "time-off";

/**
 * Whether a server's list has the command: HR on in a version read here, with a kind of leave to
 * ask for. A server lets in people the console does not know, and a command that could only refuse
 * is none to show them.
 */
const leaveWanted = async (ctx: PluginContext): Promise<boolean> => {
  const hr = await hrState(ctx);
  return hr.state === "on" && hr.offers;
};

/** Whether a server's commands are not those it is to have: never registered, or before HR came or went. */
const owesCommands = ({ data }: DiscordServerRecord, leave: boolean): boolean =>
  data.state === "connected" &&
  (data.commandsAt === null || (data.leaveCommand ?? false) !== leave);

/** Writes the server's commands: the whole list, so that one no longer in it is gone. */
async function registerCommands(
  ctx: PluginContext,
  app: DiscordAppRecord,
  guildId: string,
  leave: boolean,
): Promise<void> {
  const [en, ko] = [discordWords("en"), discordWords("ko")];
  const command = (name: string, word: "command" | "leaveCommand") => ({
    name,
    type: 1,
    description: en[word].description,
    name_localizations: { ko: ko[word].name },
    description_localizations: { ko: ko[word].description },
  });
  await discord(
    ctx,
    "PUT",
    route`/applications/${app.data.applicationId}/guilds/${guildId}/commands`,
    {
      json: [
        command(LINK_COMMAND, "command"),
        ...(leave ? [command(LEAVE_COMMAND, "leaveCommand")] : []),
      ],
    },
  );
}

/** Registers a server's commands and says so on it; where Discord refuses, that is said instead. */
async function withCommands(
  ctx: PluginContext,
  app: DiscordAppRecord,
  server: DiscordServerRecord,
  leave: boolean,
): Promise<DiscordServerRecord> {
  try {
    await registerCommands(ctx, app, server.data.guildId, leave);
  } catch (error) {
    if (!(error instanceof DiscordError)) {
      // Discord asked to wait, or never answered: the hour registers it.
      ctx.log.warn("a server's commands were not registered", { code: codeOf(error) });
      return server;
    }
    // A word on its roles, which somebody waits for, stands over this one.
    return hasRoleProblem(server) ? server : noteServerProblem(ctx, server, "commands", error.word);
  }
  const registered = await saveServer(ctx, server, {
    commandsAt: ctx.now().toISOString(),
    leaveCommand: leave,
  });
  return registered.data.problem === "commands"
    ? noteServerProblem(ctx, registered, null)
    : registered;
}

/**
 * Brings the commands of every accepted server to HR as it stands: called as HR comes, goes or
 * changes. What fails is the hour's to try again.
 */
export async function keepCommands(ctx: PluginContext): Promise<void> {
  const app = discordOn(ctx) ? await discordAppOf(ctx) : null;
  if (app === null) {
    return;
  }
  const leave = await leaveWanted(ctx);
  for (const server of await serversOf(ctx)) {
    if (owesCommands(server, leave)) {
      await withCommands(ctx, app, server, leave);
    }
  }
}

/** What someone names of a server: what is said of each, `null` where none is named any more. */
interface Named {
  readonly memberRole: string | null | undefined;
  readonly agentRole: string | null | undefined;
  readonly entrance: string | null | undefined;
}

/**
 * Holds what is named against the server as Discord has it, before any of it is written: a role
 * the plugin does not give, and a channel that is no text channel the bot sees and writes in, are
 * refused in words that say why.
 */
async function requireNameable(
  ctx: PluginContext,
  guildId: string,
  botUserId: string | null,
  named: Named,
): Promise<void> {
  const words = discordWords(ctx.language).refused;
  const asked = [named.memberRole, named.agentRole].filter((one) => typeof one === "string");
  if (asked.length === 0 && typeof named.entrance !== "string") {
    return;
  }
  // Everyone's role has the server's own id: known without asking.
  if (asked.includes(guildId)) {
    throw new PluginError("role_everyone", words.roleEveryone);
  }
  if (botUserId === null) {
    throw new PluginError("not_connected", words.notConnected);
  }
  const [roles, holds] = await Promise.all([
    rolesOfGuild(ctx, guildId),
    rolesHeld(ctx, guildId, botUserId),
  ]);
  const bot = botInGuild(guildId, botUserId, holds ?? new Set(), roles);
  for (const roleId of asked) {
    const found = roles.find((one) => one.id === roleId);
    if (found === undefined) {
      throw new PluginError("unknown_role", words.unknownRole(roleId));
    }
    switch (roleRefused(found, bot, guildId)) {
      case "managed":
        throw new PluginError("role_managed", words.roleManaged);
      case "manages":
        throw new PluginError("role_manages", words.roleManages);
      case "above":
        throw new PluginError("role_above", words.roleAbove);
      default:
    }
  }
  if (typeof named.entrance === "string") {
    const found = (await channelsOfGuild(ctx, guildId)).find((one) => one.id === named.entrance);
    const refused = found === undefined ? "unseen" : channelRefused(found, bot);
    if (refused === "unseen") {
      throw new PluginError("not_text_channel", words.notTextChannel(named.entrance));
    }
    if (refused === "silent") {
      throw new PluginError("channel_silent", words.channelSilent);
    }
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
  const made = z.object({ id: snowflake }).safeParse(
    await discord(ctx, "POST", route`/guilds/${guildId}/channels`, {
      json: {
        name: AGENTS_CHANNEL,
        type: TEXT_CHANNEL,
        topic: words.agentsChannelTopic,
        permission_overwrites: agentsChannelPermissions(guildId, agentRoleId, app.data.botUserId),
      },
    }),
  );
  if (!made.success) {
    throw new PluginError("discord", words.refused.discordSaid("no_channel"));
  }
  return made.data.id;
}

/**
 * Opens the agents' channel to the role the server now names for agent accounts, before the role
 * they had is closed out of it, so that the channel follows the role; one that is gone is passed
 * over, and made again when it is asked for.
 */
async function openAgentsChannelTo(
  ctx: PluginContext,
  channelId: string,
  roles: { readonly from: string | null; readonly to: string | null },
): Promise<void> {
  try {
    if (roles.to !== null) {
      await discord(ctx, "PUT", route`/channels/${channelId}/permissions/${roles.to}`, {
        json: agentsMay,
      });
    }
    if (roles.from !== null) {
      await discord(ctx, "DELETE", route`/channels/${channelId}/permissions/${roles.from}`);
    }
  } catch (error) {
    if (!isGone(error)) {
      throw error;
    }
  }
}

/** The Discord servers the workspace names at most, as far as they are read. */
const NAMED_AT_MOST = 20;

/**
 * The Discord servers the workspace names for its agents in the console's settings (Services), by
 * id: where an agent account's bot is sent, and under which the console asks who wrote. What an
 * administrator wrote there that is no id of Discord's is no server, and is said back to nobody.
 */
export async function serversOfWorkspace(ctx: PluginContext): Promise<readonly string[]> {
  const { services } = await ctx.console.workspace();
  const ids = services
    .filter(({ role, service }) => role === "messenger" && service.kind === "discord")
    .map(({ service }) => service.server ?? "")
    .filter((id) => snowflake.safeParse(id).success);
  return [...new Set(ids)].slice(0, NAMED_AT_MOST);
}

/** A server as the status and the page say it. */
export async function serverView(
  ctx: PluginContext,
  server: DiscordServerRecord,
  named?: readonly string[],
): Promise<DiscordServerView> {
  const { data } = server;
  const ofWorkspace = (named ?? (await serversOfWorkspace(ctx))).includes(data.guildId);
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
    inviteUrl: data.inviteUrl,
    ofWorkspace,
    problem:
      data.problem === null
        ? null
        : discordWords(ctx.language).problem[data.problem](data.problemDetail ?? ""),
    problemAt: data.problemAt,
  };
}

/** An invite as Discord answers one: the server it leads into, and when it ends where it does. */
const inviteFound = z.object({
  guild: z.object({ id: snowflake }).optional(),
  expires_at: z.string().max(40).nullish(),
});
/** An invite's address as Discord writes one, with its scheme or without: the code is what is kept. */
const INVITE = /^(?:https:\/\/)?(?:discord\.gg|discord\.com\/invite)\/([A-Za-z0-9-]{2,64})\/?$/;
const UNKNOWN_INVITE = 10006;

/**
 * The invite a flag names, as the address a member opens, or `none` to name none any more:
 * refused where it is no invite of Discord's, leads into another server, or ends, since every
 * member is shown it for as long as it is kept.
 */
async function inviteOrNone(
  ctx: PluginContext,
  guildId: string,
  value: string | undefined,
): Promise<string | null | undefined> {
  if (value === undefined) {
    return undefined;
  }
  const words = discordWords(ctx.language).refused;
  const word = value.trim();
  if (word.toLowerCase() === "none") {
    return null;
  }
  const code = INVITE.exec(word)?.[1];
  if (code === undefined) {
    throw new PluginError("invalid_invite", words.invalidInvite);
  }
  let found: z.infer<typeof inviteFound> | null = null;
  try {
    const parsed = inviteFound.safeParse(
      await discord(ctx, "GET", `/invites/${code}`, { query: { with_expiration: "true" } }),
    );
    found = parsed.success ? parsed.data : null;
  } catch (error) {
    if (
      !(error instanceof DiscordError) ||
      (error.code !== UNKNOWN_INVITE && error.status !== 404)
    ) {
      throw error;
    }
  }
  if (found === null || found.guild === undefined) {
    throw new PluginError("unknown_invite", words.unknownInvite);
  }
  if (found.guild.id !== guildId) {
    throw new PluginError("invite_elsewhere", words.inviteElsewhere);
  }
  if (typeof found.expires_at === "string") {
    throw new PluginError("invite_expires", words.inviteExpires);
  }
  return `https://discord.gg/${code}`;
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

/**
 * Lets an accepted server wait again: nothing is said of its accounts any more, and the roles
 * given there are taken back. The bot is still in it, as in any other that waits.
 */
async function disconnected(ctx: PluginContext, server: DiscordServerRecord) {
  const words = discordWords(ctx.language);
  const { guildId, state } = server.data;
  const name = server.data.name ?? guildId;
  if (state !== "connected") {
    throw new PluginError("not_accepted", words.refused.waitsAlready(name));
  }
  await sayAccountsOfServer(ctx, await saveServer(ctx, server, { ...WAITING, brokenAt: null }));
  const pass = await rolesPass(ctx, ROLE_CALLS_A_COMMAND);
  return {
    text: [
      words.said.disconnected(name),
      ...(pass.left > 0 ? [words.said.rolesLeft(String(pass.left))] : []),
    ].join("\n"),
    data: { server: guildId, state: "pending" },
  };
}

/**
 * Takes the bot out of a server that waits, which would otherwise be listed again every hour; of
 * one that is connected it is refused, so that the roles given there are taken back while the bot
 * can.
 */
async function left(ctx: PluginContext, server: DiscordServerRecord) {
  const words = discordWords(ctx.language);
  const { guildId, state } = server.data;
  const name = server.data.name ?? guildId;
  if (state === "connected") {
    throw new PluginError("still_connected", words.refused.stillConnected(name));
  }
  if (state === "removed") {
    // The bot is out of it already: it is only listed as broken no more, and keeps what it named.
    await saveServer(ctx, server, { brokenAt: null });
    return { text: words.said.forgotten(name), data: { server: guildId, state: "removed" } };
  }
  try {
    await discord(ctx, "DELETE", route`/users/@me/guilds/${guildId}`);
  } catch (error) {
    if (!isGone(error)) {
      throw error;
    }
  }
  await ctx.records(discordServers).archive(server.id);
  return { text: words.said.left(name), data: { server: guildId, state: "left" } };
}

const idArg = (about: string) => arg.text({ about, optional: true, max: 20 });

export const discordServer = defineCommand({
  about: "Accepts a Discord server, or says its roles, its entrance and its agents' channel.",
  args: {
    server: arg.text({
      about: "the server's id at Discord, as discord-status lists them",
      max: 20,
      positional: true,
    }),
    accept: arg.boolean({
      about: "accept the server, as an administrator of the console",
      optional: true,
    }),
    disconnect: arg.boolean({
      about: "let the server wait again, its roles taken back",
      optional: true,
    }),
    leave: arg.boolean({ about: "take the bot out of a server that waits", optional: true }),
    "member-role": idArg("the id of the role a linked person is given; none to give none"),
    "agent-role": idArg(
      "the id of the role a linked agent account's bot is given; none to give none",
    ),
    entrance: idArg("the id of the text channel a bot proves itself in; none to name none"),
    invite: arg.text({
      about: "the invite link a member joins the server by, one that never expires; none for none",
      optional: true,
      max: 100,
    }),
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
      if (args.disconnect === true || args.leave === true) {
        const listed =
          server !== null &&
          (server.data.state !== "removed" ||
            (args.leave === true && brokenSince(server.data) !== null));
        if (server === null || !listed) {
          throw new PluginError("unknown_server", words.refused.unknownServer(guildId));
        }
        const gone =
          args.disconnect === true ? await disconnected(ctx, server) : await left(ctx, server);
        // The last server that waits again leaves nobody anything to link for.
        await keepLinkNotices(ctx);
        await keepDisconnected(ctx, [itemOfServer(guildId)]);
        return gone;
      }

      // Everything asked is held against who asks and against Discord before any of it is written.
      const accepting = args.accept === true;
      if (accepting && !administers(ctx)) {
        // Accepting is what makes a server's accounts trusted: an administrator's alone.
        throw new PluginError("forbidden", words.refused.acceptAdmin);
      }
      if (!accepting && (server === null || server.data.state === "removed")) {
        throw new PluginError("unknown_server", words.refused.unknownServer(guildId));
      }
      const changes =
        memberRole !== undefined ||
        agentRole !== undefined ||
        entrance !== undefined ||
        args.invite !== undefined;
      const makes = args["agents-channel"] === true;
      if (!accepting && (changes || makes) && server?.data.state !== "connected") {
        throw new PluginError(
          "not_accepted",
          words.refused.notAccepted(server?.data.name ?? guildId),
        );
      }
      const memberAfter = memberRole === undefined ? server?.data.memberRoleId : memberRole;
      const agentAfter = agentRole === undefined ? server?.data.agentRoleId : agentRole;
      if (makes && typeof agentAfter !== "string") {
        throw new PluginError("no_agent_role", words.refused.noAgentRole);
      }
      if (
        (makes || typeof server?.data.agentsChannelId === "string") &&
        typeof agentAfter === "string" &&
        agentAfter === memberAfter
      ) {
        // One role for both would show everyone linked the channel the agent accounts alone see.
        throw new PluginError("roles_alike", words.refused.rolesAlike);
      }
      const guild = accepting ? await guildOf(ctx, guildId) : null;
      if (accepting && guild === null) {
        throw new PluginError("unknown_server", words.refused.unknownServer(guildId));
      }
      await requireNameable(ctx, guildId, app.data.botUserId, { memberRole, agentRole, entrance });
      const invite = await inviteOrNone(ctx, guildId, args.invite);

      if (guild !== null) {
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
          brokenAt: null,
          commandsAt: null,
          problem: null,
          problemDetail: null,
          problemAt: null,
        });
        server = await withCommands(ctx, app, server, await leaveWanted(ctx));
        await sayAccountsOfServer(ctx, server);
        said.push(words.said.accepted(name ?? guildId));
      }
      if (server === null) {
        throw new PluginError("unknown_server", words.refused.unknownServer(guildId));
      }
      if (changes) {
        const { agentsChannelId, agentRoleId } = server.data;
        if (agentsChannelId !== null && agentRole !== undefined && agentRole !== agentRoleId) {
          await openAgentsChannelTo(ctx, agentsChannelId, { from: agentRoleId, to: agentRole });
        }
        server = await saveServer(ctx, server, {
          ...(memberRole === undefined ? {} : { memberRoleId: memberRole }),
          ...(agentRole === undefined ? {} : { agentRoleId: agentRole }),
          ...(entrance === undefined ? {} : { entranceChannelId: entrance }),
          ...(invite === undefined ? {} : { inviteUrl: invite }),
          // Another role answers what was wrong with the last; what is wrong with it is said anew.
          ...(hasRoleProblem(server) && (memberRole !== undefined || agentRole !== undefined)
            ? { problem: null, problemDetail: null, problemAt: null }
            : {}),
        });
        said.push(words.said.serverSaved(server.data.name ?? guildId));
      }
      const role = server.data.agentRoleId;
      if (makes && role !== null) {
        const kept = server.data.agentsChannelId;
        if (kept !== null && (await channelStands(ctx, kept))) {
          said.push(words.said.agentsChannelStands(kept));
        } else {
          const made = await makeAgentsChannel(ctx, app, server, role);
          server = await saveServer(ctx, server, { agentsChannelId: made });
          said.push(words.said.agentsChannelMade(made));
        }
      }
      if (accepting || memberRole !== undefined || agentRole !== undefined) {
        const { left } = await rolesPass(ctx, ROLE_CALLS_A_COMMAND);
        if (left > 0) {
          said.push(words.said.rolesLeft(String(left)));
        }
        // The pass may have found what is wrong with the role named: the answer says it.
        server = (await serverOfGuild(ctx, guildId)) ?? server;
      }
      // A server accepted, or given a place for agent accounts, is what a link is asked for.
      if (accepting || changes || makes) {
        await keepLinkNotices(ctx);
      }
      if (accepting) {
        await keepDisconnected(ctx);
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
