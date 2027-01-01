// What an accepted server may be told to use, by name: its roles and its text channels as Discord
// lists them now, so that whoever keeps the messenger chooses from a list where Discord knows only
// ids. Asked of Discord each time and kept nowhere. A channel the plugin's bot does not see is not
// said to be there, and neither are everyone's role and those apps hold, which nobody could name;
// what is there and cannot be named says why, by the rules the command refuses with (guild.ts).
import { arg, defineQuery, type PluginContext, PluginError } from "@skillcdn/console/plugin";
import type { DiscordChoices } from "../../shared/contracts.js";
import { ROLE, requireRole } from "../access.js";
import { isSnowflake, refusalOfDiscord, requireDiscord } from "./api.js";
import {
  botInGuild,
  channelRefused,
  channelsOfGuild,
  givesRoles,
  inOrder,
  roleRefused,
  rolesHeld,
  rolesOfGuild,
} from "./guild.js";
import { type DiscordServerRecord, discordAppOf, serverOfGuild } from "./store.js";
import { discordWords } from "./words.js";

const nameOf = (one: { readonly id: string; readonly name?: string | undefined }): string =>
  (one.name ?? one.id).slice(0, 200);

async function choicesOf(
  ctx: PluginContext,
  server: DiscordServerRecord,
  botUserId: string,
): Promise<DiscordChoices> {
  const { guildId, agentsChannelId } = server.data;
  const [roles, channels, holds] = await Promise.all([
    rolesOfGuild(ctx, guildId),
    channelsOfGuild(ctx, guildId),
    rolesHeld(ctx, guildId, botUserId),
  ]);
  const bot = botInGuild(guildId, botUserId, holds ?? new Set(), roles);
  const agents = channels.find((one) => one.id === agentsChannelId);
  return {
    guildId,
    givesRoles: givesRoles(bot),
    roles: [...roles]
      .sort((a, b) => (b.position ?? 0) - (a.position ?? 0))
      .flatMap((one) => {
        const refused = roleRefused(one, bot, guildId);
        return refused === "everyone" || refused === "managed"
          ? []
          : [{ id: one.id, name: nameOf(one), refused }];
      }),
    channels: inOrder(channels).flatMap(({ channel, category }) => {
      const refused = channelRefused(channel, bot);
      // The agents' channel is no entrance: a bot that has yet to prove itself does not see it.
      return refused === "unseen" || channel.id === agentsChannelId
        ? []
        : [{ id: channel.id, name: nameOf(channel), category, refused }];
    }),
    agentsChannel: agents === undefined ? null : { id: agents.id, name: nameOf(agents) },
  };
}

export const discordChoices = defineQuery({
  about: "An accepted Discord server's roles and text channels by name, to name one by its id.",
  args: {
    server: arg.text({
      about: "the server's id at Discord, as discord-status lists them",
      max: 20,
      positional: true,
    }),
  },
  roles: [ROLE],
  async run(ctx, args): Promise<DiscordChoices> {
    requireRole(ctx);
    requireDiscord(ctx);
    const words = discordWords(ctx.language).refused;
    const guildId = args.server.trim();
    if (!isSnowflake(guildId)) {
      throw new PluginError("invalid_id", words.invalidId(guildId));
    }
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
    try {
      return await choicesOf(ctx, server, botUserId);
    } catch (error) {
      throw refusalOfDiscord(ctx, error);
    }
  },
});
