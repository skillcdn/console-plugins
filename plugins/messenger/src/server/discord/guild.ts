// What a server at Discord holds that the plugin names: its roles, its text channels, and what the
// plugin's bot may do among them. One reading for every use, what a role or a channel is refused
// for when someone names it (servers.ts, channels.ts) and what a page offers to choose from
// (choices.ts), so that a choice offered is one the command takes. A role is given only where it
// manages nothing and stands below the bot's own, as Discord asks of whoever gives one; a channel
// is named only where the bot sees it and writes in it. Nothing here writes at Discord.
import { type PluginContext, z } from "@skillcdn/console/plugin";
import { discord, isGone, isSnowflake, route } from "./api.js";
import { snowflake } from "./records.js";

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
  muteMembers: 1n << 22n,
  deafenMembers: 1n << 23n,
  moveMembers: 1n << 24n,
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

/**
 * What a role the plugin gives may not carry: anything that manages the server or its people, or
 * that mentions everyone, where not everyone there may.
 */
const MANAGES =
  BIT.kickMembers |
  BIT.banMembers |
  BIT.administrator |
  BIT.manageChannels |
  BIT.manageGuild |
  BIT.viewAuditLog |
  BIT.manageMessages |
  BIT.mentionEveryone |
  BIT.muteMembers |
  BIT.deafenMembers |
  BIT.moveMembers |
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

/** Discord's kinds of a channel, and of whom a channel's own permissions are for. */
export const TEXT_CHANNEL = 0;
const CATEGORY = 4;
const FOR_ROLE = 0;
const FOR_MEMBER = 1;

const bits = z.string().regex(/^\d{1,40}$/);
const role = z.object({
  id: snowflake,
  name: z.string().optional(),
  permissions: bits,
  managed: z.boolean().optional(),
  position: z.number().int().optional(),
});
export type GuildRole = z.infer<typeof role>;

const overwrite = z.object({
  id: snowflake,
  type: z.number().int(),
  allow: bits.optional(),
  deny: bits.optional(),
});
const channel = z.object({
  id: snowflake,
  type: z.number().int(),
  guild_id: snowflake.optional(),
  name: z.string().optional(),
  position: z.number().int().optional(),
  parent_id: z.string().nullish(),
  permission_overwrites: z.array(z.unknown()).optional(),
});
export type GuildChannel = z.infer<typeof channel>;

/** The entries of a list Discord answered that are what they should be; the rest is passed over. */
function entries<T>(schema: z.ZodType<T>, listed: unknown): T[] {
  return z
    .array(z.unknown())
    .max(1000)
    .parse(listed)
    .flatMap((raw) => {
      const parsed = schema.safeParse(raw);
      return parsed.success ? [parsed.data] : [];
    });
}

export async function rolesOfGuild(ctx: PluginContext, guildId: string): Promise<GuildRole[]> {
  return entries(role, await discord(ctx, "GET", route`/guilds/${guildId}/roles`));
}

export async function channelsOfGuild(
  ctx: PluginContext,
  guildId: string,
): Promise<GuildChannel[]> {
  return entries(channel, await discord(ctx, "GET", route`/guilds/${guildId}/channels`));
}

/** One channel, with the server it is in; none where the bot does not see it, or it is no server's. */
export async function channelOf(
  ctx: PluginContext,
  channelId: string,
): Promise<(GuildChannel & { readonly guild_id: string }) | null> {
  try {
    const read = channel.safeParse(await discord(ctx, "GET", route`/channels/${channelId}`));
    return read.success && read.data.guild_id !== undefined
      ? { ...read.data, guild_id: read.data.guild_id }
      : null;
  } catch (error) {
    if (isGone(error)) {
      return null;
    }
    throw error;
  }
}

/** The roles an account holds in a server, by their ids; none at all where it has not joined it. */
export async function rolesHeld(
  ctx: PluginContext,
  guildId: string,
  userId: string,
): Promise<ReadonlySet<string> | null> {
  try {
    const read = z
      .object({ roles: z.array(z.unknown()).max(1000) })
      .parse(await discord(ctx, "GET", route`/guilds/${guildId}/members/${userId}`));
    return new Set(read.roles.filter(isSnowflake));
  } catch (error) {
    if (isGone(error)) {
      return null;
    }
    throw error;
  }
}

/** The plugin's bot in a server: what its roles let it do, and how high the highest of them stands. */
export interface BotInGuild {
  readonly userId: string;
  readonly guildId: string;
  readonly holds: ReadonlySet<string>;
  readonly may: bigint;
  /** What everyone's role lets each member do there. */
  readonly everyone: bigint;
  readonly top: { readonly id: string; readonly position: number };
}

export function botInGuild(
  guildId: string,
  userId: string,
  holds: ReadonlySet<string>,
  roles: readonly GuildRole[],
): BotInGuild {
  // Everyone's role, whose id is the server's, is each member's without being listed as theirs.
  const own = roles.filter((one) => one.id === guildId || holds.has(one.id));
  const top = own.reduce(
    (highest, one) => ((one.position ?? 0) > highest.position ? positioned(one) : highest),
    { id: guildId, position: 0 },
  );
  return {
    userId,
    guildId,
    holds,
    may: own.reduce((sum, one) => sum | BigInt(one.permissions), 0n),
    everyone: BigInt(roles.find((one) => one.id === guildId)?.permissions ?? "0"),
    top,
  };
}

const positioned = (one: GuildRole) => ({ id: one.id, position: one.position ?? 0 });

/** Whether the bot may give a role there at all. */
export const givesRoles = (bot: BotInGuild): boolean =>
  (bot.may & (BIT.administrator | BIT.manageRoles)) !== 0n;

/**
 * Why the plugin does not give a role: everyone's, an app's own, one that manages the server or
 * its people, or one that does not stand below the bot's own, which Discord refuses it; else none.
 * A role made at Discord starts as a copy of everyone's, which mentions everyone until someone
 * unticks it: there it adds nothing, and is no reason. What manages is one all the same, since it
 * would stay with whoever linked once it is taken from everyone.
 */
export function roleRefused(
  one: GuildRole,
  bot: BotInGuild | null,
  guildId: string,
): "everyone" | "managed" | "manages" | "above" | null {
  if (one.id === guildId) {
    return "everyone";
  }
  if (one.managed === true) {
    return "managed";
  }
  const copied = (bot?.everyone ?? 0n) & BIT.mentionEveryone;
  if ((BigInt(one.permissions) & MANAGES & ~copied) !== 0n) {
    return "manages";
  }
  const above = bot !== null && (one.id === bot.top.id || (one.position ?? 0) > bot.top.position);
  return above ? "above" : null;
}

/** What the bot may do in a channel: its roles', then what the channel allows and denies over them. */
function mayIn(one: GuildChannel, bot: BotInGuild): bigint {
  if ((bot.may & BIT.administrator) !== 0n) {
    return ~0n;
  }
  const said = entries(overwrite, one.permission_overwrites ?? []);
  const sum = (key: "allow" | "deny", of: typeof said): bigint =>
    of.reduce((total, each) => total | BigInt(each[key] ?? "0"), 0n);
  // In Discord's order, each over the last: everyone's, the roles' together, then the bot's own.
  return [
    said.filter((each) => each.id === bot.guildId),
    said.filter(
      (each) => each.type === FOR_ROLE && each.id !== bot.guildId && bot.holds.has(each.id),
    ),
    said.filter((each) => each.type === FOR_MEMBER && each.id === bot.userId),
  ].reduce((may, of) => (may & ~sum("deny", of)) | sum("allow", of), bot.may);
}

/**
 * Why a channel is not one the plugin names: no text channel or none the bot sees, which are said
 * alike, or one it sees and may not write in; else none.
 */
export function channelRefused(one: GuildChannel, bot: BotInGuild): "unseen" | "silent" | null {
  const may = mayIn(one, bot);
  if (one.type !== TEXT_CHANNEL || (may & BIT.viewChannel) === 0n) {
    return "unseen";
  }
  return (may & BIT.sendMessages) === 0n ? "silent" : null;
}

/** Whether everyone in a server reads a channel: whoever joins it, with no role but everyone's. */
export function readByEveryone(
  one: GuildChannel,
  roles: readonly GuildRole[],
  guildId: string,
): boolean {
  const anyone = botInGuild(guildId, "", new Set(), roles);
  return (mayIn(one, anyone) & BIT.viewChannel) !== 0n;
}

/** The channels as Discord shows them: those in no category first, then each category's, in order. */
export function inOrder(
  channels: readonly GuildChannel[],
): { readonly channel: GuildChannel; readonly category: string | null }[] {
  const categories = new Map(
    channels.filter((one) => one.type === CATEGORY).map((one) => [one.id, one]),
  );
  const parent = (one: GuildChannel) => categories.get(one.parent_id ?? "");
  const place = (one: GuildChannel | undefined): number =>
    one === undefined ? -1 : (one.position ?? 0);
  return [...channels]
    .filter((one) => one.type !== CATEGORY)
    .sort(
      (a, b) =>
        place(parent(a)) - place(parent(b)) ||
        (a.parent_id ?? "").localeCompare(b.parent_id ?? "") ||
        place(a) - place(b),
    )
    .map((one) => ({ channel: one, category: parent(one)?.name ?? null }));
}

/** The permissions of the agents' channel: seen by the agents' role and the plugin's bot alone. */
export function agentsChannelPermissions(guildId: string, agentRoleId: string, botUserId: string) {
  return [
    { id: guildId, type: FOR_ROLE, deny: BIT.viewChannel.toString() },
    { id: agentRoleId, ...agentsMay },
    { id: botUserId, type: FOR_MEMBER, allow: (AGENTS_MAY | BIT.sendMessages).toString() },
  ];
}

/** What the agents' role is allowed in the agents' channel. */
export const agentsMay = { type: FOR_ROLE, allow: AGENTS_MAY.toString() } as const;
