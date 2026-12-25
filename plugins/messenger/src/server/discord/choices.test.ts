// What a server may be told to use, by name: its roles and its text channels as Discord lists them
// now, with why one cannot be named where it cannot, by the rules the command itself refuses with,
// so that everything offered is taken; and nothing said of a channel the bot does not see.
import type { TestContext } from "@skillcdn/console/plugin/testing";
import { describe, expect, it } from "vitest";
import type { DiscordChoices } from "../../shared/contracts.js";
import { discordChoices, discordServer } from "../index.js";
import {
  ADMIN_ROLE,
  AGENT_ROLE,
  AGENTS_CHANNEL,
  BOSS,
  BOT_ROLE,
  CATEGORY,
  DISCORD_BOT,
  DISCORD_ON,
  discordMade,
  discordRefusal,
  discordServerOf,
  ENTRANCE,
  fakeDiscord,
  GUILD,
  HIGH_ROLE,
  KEEPER,
  KEEPER_KO,
  live,
  MEMBER_ROLE,
  MINSU,
  NEWS_CHANNEL,
  setup as plain,
  type SetupOptions,
} from "../test-fakes.js";

const setup = (options: SetupOptions = {}) =>
  plain({ capabilities: DISCORD_ON, people: [MINSU, BOSS], caller: KEEPER, ...options });
const choices = async (ctx: TestContext): Promise<DiscordChoices> =>
  (await discordChoices.run(ctx, { server: GUILD })) as DiscordChoices;
const ROLES = "GET /guilds/:id/roles";
const CHANNELS = "GET /guilds/:id/channels";
const VIEW = 1n << 10n;
const SEND = 1n << 11n;

/** A server of one text channel, with what everyone and the bot's role may, and the channel's own. */
const oneChannel = (
  everyone: bigint,
  bot: bigint,
  overwrites: readonly object[],
  holds: readonly string[] = [BOT_ROLE],
) =>
  fakeDiscord({
    [ROLES]: () => ({
      body: [
        { id: GUILD, name: "@everyone", permissions: String(everyone), position: 0 },
        { id: BOT_ROLE, name: "Console", permissions: String(bot), position: 1, managed: true },
      ],
    }),
    [CHANNELS]: () => ({
      body: [
        { id: ENTRANCE, type: 0, name: "general", position: 0, permission_overwrites: overwrites },
      ],
    }),
    "GET /guilds/:id/members/:id": () => ({ body: { roles: holds } }),
  });

describe("discord-choices", () => {
  it("lists the roles and the channels by name, as Discord orders them, with why one is not to be named", async () => {
    const { ctx } = setup();
    await discordServerOf(ctx);
    expect(await choices(ctx)).toEqual({
      guildId: GUILD,
      givesRoles: true,
      // The highest first; everyone's and those apps hold are nobody's to name.
      roles: [
        { id: HIGH_ROLE, name: "founders", refused: "above" },
        { id: ADMIN_ROLE, name: "admin", refused: "manages" },
        { id: AGENT_ROLE, name: "agent", refused: null },
        { id: MEMBER_ROLE, name: "member", refused: null },
      ],
      // Those of no category first; no word of the one the bot does not see, nor of a voice one.
      channels: [
        { id: ENTRANCE, name: "general", category: null, refused: null },
        { id: NEWS_CHANNEL, name: "news", category: "Work", refused: "silent" },
      ],
      agentsChannel: null,
    });
  });

  it("offers nothing the command refuses, and refuses nothing it offers", async () => {
    const { ctx } = setup();
    await discordServerOf(ctx, { memberRoleId: null, entranceChannelId: null });
    const { roles, channels } = await choices(ctx);
    const named = async (args: object): Promise<boolean> =>
      discordServer.run(ctx, { server: GUILD, ...args }).then(
        () => true,
        () => false,
      );
    for (const role of roles) {
      expect(await named({ "member-role": role.id })).toBe(role.refused === null);
    }
    for (const channel of channels) {
      expect(await named({ entrance: channel.id })).toBe(channel.refused === null);
    }
  });

  it("says the agents' channel by its name, apart from the entrances, and none where it is gone", async () => {
    const agents = {
      id: AGENTS_CHANNEL,
      type: 0,
      name: "bots-only",
      position: 1,
      parent_id: CATEGORY,
    };
    let body: object[] = [agents];
    const { ctx } = setup({ discord: fakeDiscord({ [CHANNELS]: () => ({ body }) }) });
    await discordServerOf(ctx, { agentsChannelId: AGENTS_CHANNEL });
    expect(await choices(ctx)).toMatchObject({
      channels: [],
      agentsChannel: { id: AGENTS_CHANNEL, name: "bots-only" },
    });
    body = [];
    expect(await choices(ctx)).toMatchObject({ agentsChannel: null });
  });

  it.each([
    ["its role lets it, whatever everyone may not", 0n, VIEW | SEND, [], null],
    ["everyone is let, and the channel says nothing", VIEW | SEND, 0n, [], null],
    [
      "the channel closes to everyone and opens to its role",
      VIEW | SEND,
      0n,
      [
        { id: GUILD, type: 0, deny: String(VIEW | SEND) },
        { id: BOT_ROLE, type: 0, allow: String(VIEW | SEND) },
      ],
      null,
    ],
    [
      "the bot itself is kept from writing over what its role is let",
      0n,
      VIEW | SEND,
      [{ id: DISCORD_BOT, type: 1, deny: String(SEND) }],
      "silent",
    ],
    [
      "another role alone is let write",
      VIEW,
      0n,
      [{ id: MEMBER_ROLE, type: 0, allow: String(SEND) }],
      "silent",
    ],
    [
      "it administers, whatever the channel says",
      0n,
      1n << 3n,
      [{ id: GUILD, type: 0, deny: String(VIEW | SEND) }],
      null,
    ],
  ])(
    "reads what the bot may in a channel as Discord does: %s",
    async (_what, everyone, bot, overwrites, refused) => {
      const { ctx } = setup({ discord: oneChannel(everyone, bot, overwrites) });
      await discordServerOf(ctx);
      const { channels } = await choices(ctx);
      expect(channels.map((one) => one.refused)).toEqual([refused]);
    },
  );

  it("says nothing of a channel closed to the bot", async () => {
    const closed = [{ id: GUILD, type: 0, deny: String(VIEW) }];
    const { ctx } = setup({ discord: oneChannel(VIEW | SEND, 0n, closed) });
    await discordServerOf(ctx);
    expect((await choices(ctx)).channels).toEqual([]);
  });

  it("says that the bot may give no role where none of its own lets it", async () => {
    const { ctx } = setup({ discord: oneChannel(VIEW | SEND, 0n, []) });
    await discordServerOf(ctx);
    expect(await choices(ctx)).toMatchObject({ givesRoles: false });
  });

  it("passes over what is no role and no channel, and keeps a name as words", async () => {
    const name = `<img src=x>${"n".repeat(300)}`;
    const discord = fakeDiscord({
      [ROLES]: () => ({
        body: ["words", null, { id: "../x" }, { id: MEMBER_ROLE, name, permissions: "0" }],
      }),
      [CHANNELS]: () => ({ body: [{ id: 7 }, { id: ENTRANCE, type: "text" }] }),
    });
    const { ctx } = setup({ discord });
    await discordServerOf(ctx);
    expect(await choices(ctx)).toMatchObject({
      roles: [{ id: MEMBER_ROLE, name: name.slice(0, 200) }],
      channels: [],
    });
  });

  it.each([
    ["words for an id", { server: "acme" }, "invalid_id"],
    ["a server it knows nothing of", { server: "300000000000000009" }, "unknown_server"],
    ["a server that waits", { server: GUILD }, "not_accepted"],
  ])("is refused for %s, and asks Discord nothing", async (_what, args, code) => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx, { state: "pending", acceptedBy: null });
    await expect(discordChoices.run(ctx, args)).rejects.toMatchObject({ code });
    expect(discord.calls).toHaveLength(0);
  });

  it("is refused before the application is read, where Discord is off, and in Discord's own words after", async () => {
    const { ctx } = setup();
    await expect(discordChoices.run(ctx, { server: GUILD })).rejects.toMatchObject({
      code: "not_connected",
    });
    await expect(
      discordChoices.run(plain({ caller: KEEPER }).ctx, { server: GUILD }),
    ).rejects.toMatchObject({ code: "discord_off" });
    const refusing = setup({
      discord: fakeDiscord({ [ROLES]: () => discordRefusal(403, 50001) }),
      caller: KEEPER_KO,
    });
    await discordMade(refusing.ctx);
    await discordServerOf(refusing.ctx);
    await expect(discordChoices.run(refusing.ctx, { server: GUILD })).rejects.toMatchObject({
      code: "discord_forbidden",
      message: expect.stringContaining("50001"),
    });
    // A reading writes nothing.
    expect(live(refusing.ctx, "discord-servers")[0]?.version).toBe(1);
  });
});
