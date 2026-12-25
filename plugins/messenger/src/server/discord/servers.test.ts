// The servers the bot is in: one seen waits until an administrator of the console accepts it, and
// nobody else does; whoever keeps the messenger says the rest of an accepted server, the role a
// linked person is given and the one an agent account's bot is, never a role that manages
// anything, the channel a bot proves itself in, and the one channel the plugin makes, which the
// agent accounts alone see; and the records follow the servers the bot is in, as Discord lists them.
import { defineCollection, z } from "@skillcdn/console/plugin";
import { describe, expect, it } from "vitest";
import type { DiscordServerView } from "../../shared/contracts.js";
import { discordServer, discordServers, toVersion6 } from "../index.js";
import {
  ADMIN_ROLE,
  AGENT_ROLE,
  AGENTS_CHANNEL,
  BOSS,
  CATEGORY,
  DISCORD_AGENT_BOT,
  DISCORD_APP,
  DISCORD_BOT,
  DISCORD_MINSU,
  DISCORD_ON,
  discordLinked,
  discordMade,
  discordRefusal,
  discordServerOf,
  ENTRANCE,
  type FakePerson,
  fakeDiscord,
  GUILD,
  HANA,
  HIGH_ROLE,
  JIHYE,
  KEEPER,
  KEEPER_ADMIN,
  KEEPER_KO,
  live,
  MANAGED_ROLE,
  MEMBER_MINSU,
  MEMBER_ROLE,
  MINSU,
  NEWS_CHANNEL,
  NOMAIL,
  NOW,
  NURI,
  OTHER_GUILD,
  setup as plain,
  SECRET_CHANNEL,
  type SetupOptions,
  VOICE_CHANNEL,
} from "../test-fakes.js";
import { keepDiscord } from "./keep.js";
import { refreshServers } from "./servers.js";

const PEOPLE = [MINSU, BOSS, HANA, NOMAIL, NURI];
const setup = (options: SetupOptions = {}) =>
  plain({ capabilities: DISCORD_ON, people: PEOPLE, caller: KEEPER_ADMIN, ...options });

const WAITING = { state: "pending", acceptedBy: null, acceptedAt: null, commandsAt: null } as const;
const NO_ROLES = { memberRoleId: null, agentRoleId: null, entranceChannelId: null } as const;
const serverOf = (ctx: ReturnType<typeof setup>["ctx"]) => live(ctx, "discord-servers")[0]?.data;
const ROLE_GIVEN = "PUT /guilds/:id/members/:id/roles/:id";
const ROLE_TAKEN = "DELETE /guilds/:id/members/:id/roles/:id";

/** A role as Discord lists one, with the permissions a test gives it. */
const rolesWith = (
  permissions: bigint | string,
  more: Record<string, unknown> = {},
  everyone = 1n << 10n,
) => ({
  "GET /guilds/:id/roles": () => ({
    body: [
      { id: GUILD, name: "@everyone", permissions: String(everyone) },
      { id: MEMBER_ROLE, name: "member", permissions: String(permissions), ...more },
    ],
  }),
});

/** Someone linked, of whom the tests need no more than the link. */
const someone = (index: number): FakePerson => ({
  id: `0199a000-0000-7000-8000-0000000001${String(index).padStart(2, "0")}`,
  login: `someone-${index}`,
  name: `Someone ${index}`,
  email: null,
  language: null,
});

describe("discord-server --accept", () => {
  it("is an administrator's alone: whoever keeps the messenger and administers nothing is refused", async () => {
    const { ctx, discord, accounts } = setup({ caller: KEEPER });
    await discordServerOf(ctx, WAITING);
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    await expect(discordServer.run(ctx, { server: GUILD, accept: true })).rejects.toMatchObject({
      code: "forbidden",
    });
    expect(serverOf(ctx)).toMatchObject({ state: "pending", acceptedBy: null });
    expect(accounts.calls).toEqual([]);
    expect(discord.calls).toHaveLength(0);
  });

  it("connects the server, registers its command, says its accounts and gives the roles it names", async () => {
    const { ctx, discord, accounts } = setup();
    await discordServerOf(ctx, { ...WAITING, entranceChannelId: null });
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    const result = await discordServer.run(ctx, { server: GUILD, accept: true });

    expect(serverOf(ctx)).toMatchObject({
      state: "connected",
      acceptedBy: JIHYE.id,
      acceptedAt: NOW.toISOString(),
      commandsAt: NOW.toISOString(),
      // The channel Discord says the server greets in, until whoever keeps it names another.
      entranceChannelId: ENTRANCE,
      problem: null,
    });
    const [commands] = discord.of("PUT /applications/:id/guilds/:id/commands");
    expect(commands?.ids).toEqual([DISCORD_APP, GUILD]);
    expect(commands?.body).toMatchObject([
      { name: "link", type: 1, name_localizations: { ko: "연결" } },
    ]);
    expect(accounts.kept).toEqual([
      { personId: MINSU.id, messenger: "discord", workspace: GUILD, account: DISCORD_MINSU },
    ]);
    expect(discord.of(ROLE_GIVEN).map((call) => call.ids)).toEqual([
      [GUILD, DISCORD_MINSU, MEMBER_ROLE],
    ]);
    expect((result.data as { server: DiscordServerView }).server).toMatchObject({
      guildId: GUILD,
      state: "connected",
      accounts: "told",
    });
    expect(result.text).toContain("Acme");
  });

  it("accepts a server not listed yet, asked of Discord itself", async () => {
    const { ctx } = setup();
    await discordMade(ctx);
    await discordServer.run(ctx, { server: OTHER_GUILD, accept: true });
    expect(serverOf(ctx)).toMatchObject({ guildId: OTHER_GUILD, state: "connected" });
  });

  it("refuses a server the bot is not in, and keeps nothing of it", async () => {
    const discord = fakeDiscord({ "GET /guilds/:id": () => discordRefusal(404, 10004) });
    const { ctx } = setup({ discord });
    await discordMade(ctx);
    await expect(
      discordServer.run(ctx, { server: OTHER_GUILD, accept: true }),
    ).rejects.toMatchObject({ code: "unknown_server" });
    expect(live(ctx, "discord-servers")).toHaveLength(0);
  });

  it("accepts all the same where the command is not registered, and says so on the server", async () => {
    const discord = fakeDiscord({
      "PUT /applications/:id/guilds/:id/commands": () => discordRefusal(403, 50001),
    });
    const { ctx } = setup({ discord });
    await discordServerOf(ctx, WAITING);
    await discordServer.run(ctx, { server: GUILD, accept: true });
    expect(serverOf(ctx)).toMatchObject({
      state: "connected",
      commandsAt: null,
      problem: "commands",
      problemDetail: "50001",
    });
  });

  it("writes nothing where a role named with it is refused: the server waits still", async () => {
    const { ctx } = setup();
    await discordServerOf(ctx, { ...WAITING, ...NO_ROLES });
    await expect(
      discordServer.run(ctx, { server: GUILD, accept: true, "member-role": ADMIN_ROLE }),
    ).rejects.toMatchObject({ code: "role_manages" });
    expect(serverOf(ctx)).toMatchObject({ state: "pending", memberRoleId: null });
    await discordServer.run(ctx, { server: GUILD, accept: true, "member-role": MEMBER_ROLE });
    expect(serverOf(ctx)).toMatchObject({ state: "connected", memberRoleId: MEMBER_ROLE });
  });

  it("keeps twenty servers at the most", async () => {
    const { ctx } = setup();
    await discordMade(ctx);
    for (let index = 0; index < 20; index += 1) {
      await discordServerOf(ctx, {
        ...WAITING,
        guildId: `3100000000000000${String(index).padStart(2, "0")}`,
      });
    }
    await expect(
      discordServer.run(ctx, { server: OTHER_GUILD, accept: true }),
    ).rejects.toMatchObject({ code: "too_many" });
  });

  it.each([
    ["words", "acme"],
    ["a path", "../../users/@me"],
    ["too few digits", "1234"],
    ["digits and more", "300000000000000001x"],
  ])("refuses %s for a server's id, before Discord is asked", async (_what, server) => {
    const { ctx, discord } = setup();
    await discordMade(ctx);
    await expect(discordServer.run(ctx, { server, accept: true })).rejects.toMatchObject({
      code: "invalid_id",
    });
    expect(discord.calls).toHaveLength(0);
  });

  it("is refused before the application is read, and where Discord is off", async () => {
    const { ctx } = setup();
    await expect(discordServer.run(ctx, { server: GUILD, accept: true })).rejects.toMatchObject({
      code: "not_connected",
    });
    const off = plain({ caller: KEEPER_ADMIN });
    await expect(discordServer.run(off.ctx, { server: GUILD, accept: true })).rejects.toMatchObject(
      { code: "discord_off" },
    );
  });
});

describe("discord-server, the roles", () => {
  it("names the role a linked person is given, as whoever keeps the messenger, and gives it", async () => {
    const { ctx, discord } = setup({ caller: KEEPER });
    await discordServerOf(ctx, NO_ROLES);
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    await discordLinked(ctx, NURI, DISCORD_AGENT_BOT);
    await discordServer.run(ctx, { server: GUILD, "member-role": MEMBER_ROLE });
    expect(serverOf(ctx)).toMatchObject({ memberRoleId: MEMBER_ROLE, agentRoleId: null });
    // The person's, and not the agent account's bot, which the server names no role for yet.
    expect(discord.of(ROLE_GIVEN).map((call) => call.ids)).toEqual([
      [GUILD, DISCORD_MINSU, MEMBER_ROLE],
    ]);
    await discordServer.run(ctx, { server: GUILD, "agent-role": AGENT_ROLE });
    expect(discord.of(ROLE_GIVEN).map((call) => call.ids)[1]).toEqual([
      GUILD,
      DISCORD_AGENT_BOT,
      AGENT_ROLE,
    ]);
    expect(live(ctx, "discord-links").map((link) => link.data.given)).toEqual([
      [{ guildId: GUILD, roleId: MEMBER_ROLE }],
      [{ guildId: GUILD, roleId: AGENT_ROLE }],
    ]);
  });

  it("takes back the role it gave where the server names none any more", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    await discordLinked(ctx, MINSU, DISCORD_MINSU, {
      given: [{ guildId: GUILD, roleId: MEMBER_ROLE }],
    });
    await discordServer.run(ctx, { server: GUILD, "member-role": "none" });
    expect(serverOf(ctx)).toMatchObject({ memberRoleId: null, agentRoleId: AGENT_ROLE });
    expect(discord.of(ROLE_TAKEN).map((call) => call.ids)).toEqual([
      [GUILD, DISCORD_MINSU, MEMBER_ROLE],
    ]);
    expect(live(ctx, "discord-links")[0]?.data.given).toEqual([]);
    // What the server lists of its roles is not asked for a role that is taken away.
    expect(discord.of("GET /guilds/:id/roles")).toHaveLength(0);
  });

  it.each([
    ["the role everyone holds", GUILD, "role_everyone"],
    ["a role the server has none of", "500000000000000099", "unknown_role"],
    ["a role an app holds", MANAGED_ROLE, "role_managed"],
    ["a role that administers", ADMIN_ROLE, "role_manages"],
    ["a role that stands above the bot's own", HIGH_ROLE, "role_above"],
  ])("refuses %s, and names no role", async (_what, role, code) => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx, NO_ROLES);
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    for (const flag of ["member-role", "agent-role"] as const) {
      await expect(discordServer.run(ctx, { server: GUILD, [flag]: role })).rejects.toMatchObject({
        code,
      });
    }
    expect(serverOf(ctx)).toMatchObject({ memberRoleId: null, agentRoleId: null });
    expect(discord.of(ROLE_GIVEN)).toHaveLength(0);
  });

  it.each([
    ["kick members", 1n],
    ["ban members", 2n],
    ["administrator", 3n],
    ["manage channels", 4n],
    ["manage server", 5n],
    ["view audit log", 7n],
    ["manage messages", 13n],
    ["mention everyone", 17n],
    ["mute members", 22n],
    ["deafen members", 23n],
    ["move members", 24n],
    ["manage nicknames", 27n],
    ["manage roles", 28n],
    ["manage webhooks", 29n],
    ["manage expressions", 30n],
    ["manage events", 33n],
    ["manage threads", 34n],
    ["moderate members", 40n],
  ])("refuses a role that may %s, whatever else it may", async (_what, bit) => {
    const view = 1n << 10n;
    const { ctx } = setup({ discord: fakeDiscord(rolesWith(view | (1n << bit))) });
    await discordServerOf(ctx, NO_ROLES);
    await expect(
      discordServer.run(ctx, { server: GUILD, "member-role": MEMBER_ROLE }),
    ).rejects.toMatchObject({ code: "role_manages" });
    expect(serverOf(ctx)).toMatchObject({ memberRoleId: null });
  });

  it("takes a role that mentions everyone where everyone may, as one made at Discord does", async () => {
    // A new role starts as a copy of everyone's, which mentions everyone until someone unticks it.
    const copied = (1n << 10n) | (1n << 11n) | (1n << 17n);
    const { ctx } = setup({ discord: fakeDiscord(rolesWith(copied, {}, copied)) });
    await discordServerOf(ctx, NO_ROLES);
    await discordServer.run(ctx, { server: GUILD, "member-role": MEMBER_ROLE });
    expect(serverOf(ctx)).toMatchObject({ memberRoleId: MEMBER_ROLE });
  });

  it("refuses a role that manages the server where everyone does too", async () => {
    // Taken from everyone one day, it would still be with whoever linked.
    const manages = (1n << 10n) | (1n << 28n);
    const { ctx } = setup({ discord: fakeDiscord(rolesWith(manages, {}, manages)) });
    await discordServerOf(ctx, NO_ROLES);
    await expect(
      discordServer.run(ctx, { server: GUILD, "member-role": MEMBER_ROLE }),
    ).rejects.toMatchObject({ code: "role_manages" });
    expect(serverOf(ctx)).toMatchObject({ memberRoleId: null });
  });

  it("takes a role that only opens channels and lets one write there", async () => {
    // View, send, embed, attach, read back, react, speak in a voice channel, write in threads.
    const opens =
      (1n << 10n) |
      (1n << 11n) |
      (1n << 14n) |
      (1n << 15n) |
      (1n << 16n) |
      (1n << 6n) |
      (1n << 20n);
    const { ctx } = setup({ discord: fakeDiscord(rolesWith(opens | (1n << 38n))) });
    await discordServerOf(ctx, NO_ROLES);
    await discordServer.run(ctx, { server: GUILD, "member-role": MEMBER_ROLE });
    expect(serverOf(ctx)).toMatchObject({ memberRoleId: MEMBER_ROLE });
  });

  it("refuses a role whose permissions Discord says as anything but a number", async () => {
    const { ctx } = setup({ discord: fakeDiscord(rolesWith("all of them")) });
    await discordServerOf(ctx, NO_ROLES);
    await expect(
      discordServer.run(ctx, { server: GUILD, "member-role": MEMBER_ROLE }),
    ).rejects.toMatchObject({ code: "unknown_role" });
  });

  it("names nothing in a server that waits to be accepted", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx, { ...WAITING, ...NO_ROLES });
    for (const args of [
      { "member-role": MEMBER_ROLE },
      { "agent-role": AGENT_ROLE },
      { entrance: ENTRANCE },
      { "agents-channel": true },
    ]) {
      await expect(discordServer.run(ctx, { server: GUILD, ...args })).rejects.toMatchObject({
        code: "not_accepted",
      });
    }
    expect(discord.calls).toHaveLength(0);
  });

  it("leaves to the hour what is past twenty role calls, and says how many accounts wait", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx, NO_ROLES);
    for (let index = 0; index < 25; index += 1) {
      await discordLinked(ctx, someone(index), `6100000000000000${String(index).padStart(2, "0")}`);
    }
    const result = await discordServer.run(ctx, { server: GUILD, "member-role": MEMBER_ROLE });
    // Twenty calls, two a role: what the account holds is read before the role is given.
    expect(discord.of(ROLE_GIVEN)).toHaveLength(10);
    expect(result.text).toContain("15 accounts still wait");
  });

  it("takes the word on the last role off with another, and says of the new one what Discord says", async () => {
    let refuse = false;
    const discord = fakeDiscord({
      [ROLE_GIVEN]: () => (refuse ? discordRefusal(403, 50013) : { status: 204 }),
    });
    const { ctx } = setup({ discord });
    await discordServerOf(ctx, { ...NO_ROLES, problem: "role_gone", problemAt: NOW.toISOString() });
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    await discordServer.run(ctx, { server: GUILD, "member-role": MEMBER_ROLE });
    expect(serverOf(ctx)).toMatchObject({ problem: null, problemAt: null });
    refuse = true;
    const result = await discordServer.run(ctx, { server: GUILD, "member-role": AGENT_ROLE });
    expect((result.data as { server: DiscordServerView }).server.problem).toContain("Manage Roles");
  });

  it("refuses one role for people and bots where the agents' channel stands, or is made", async () => {
    const { ctx } = setup();
    await discordServerOf(ctx);
    for (const args of [
      { "member-role": AGENT_ROLE, "agents-channel": true },
      { "agent-role": MEMBER_ROLE, "agents-channel": true },
    ]) {
      await expect(discordServer.run(ctx, { server: GUILD, ...args })).rejects.toMatchObject({
        code: "roles_alike",
      });
    }
    // With no such channel, one role for everyone linked is the server's to choose.
    await discordServer.run(ctx, { server: GUILD, "agent-role": MEMBER_ROLE });
    expect(serverOf(ctx)).toMatchObject({ agentRoleId: MEMBER_ROLE, memberRoleId: MEMBER_ROLE });
  });

  it("says in the caller's language what Discord refused, by its code", async () => {
    const discord = fakeDiscord({ "GET /guilds/:id/roles": () => discordRefusal(403, 50013) });
    const { ctx } = setup({ discord, caller: KEEPER_KO });
    await discordServerOf(ctx, NO_ROLES);
    await expect(
      discordServer.run(ctx, { server: GUILD, "member-role": MEMBER_ROLE }),
    ).rejects.toMatchObject({
      code: "discord_forbidden",
      message: expect.stringMatching(/^Discord가 거절했습니다\(50013\)/u),
    });
  });
});

describe("discord-server, the entrance", () => {
  it("names a text channel of the server for a bot to prove itself in, or none", async () => {
    const { ctx } = setup({ caller: KEEPER });
    await discordServerOf(ctx, { entranceChannelId: null });
    await discordServer.run(ctx, { server: GUILD, entrance: ENTRANCE });
    expect(serverOf(ctx)).toMatchObject({ entranceChannelId: ENTRANCE });
    await discordServer.run(ctx, { server: GUILD, entrance: "none" });
    expect(serverOf(ctx)).toMatchObject({ entranceChannelId: null });
  });

  it.each([
    ["a channel the server has none of", "400000000000000099", "not_text_channel"],
    ["a voice channel", VOICE_CHANNEL, "not_text_channel"],
    ["a category", CATEGORY, "not_text_channel"],
    ["a channel the bot may not see", SECRET_CHANNEL, "not_text_channel"],
    ["a channel the bot may not write in", NEWS_CHANNEL, "channel_silent"],
  ])("refuses %s", async (_what, entrance, code) => {
    const { ctx } = setup();
    await discordServerOf(ctx, { entranceChannelId: null });
    await expect(discordServer.run(ctx, { server: GUILD, entrance })).rejects.toMatchObject({
      code,
    });
    expect(serverOf(ctx)).toMatchObject({ entranceChannelId: null });
  });

  it("refuses words for an id, in any flag", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    for (const flag of ["member-role", "agent-role", "entrance"] as const) {
      await expect(
        discordServer.run(ctx, { server: GUILD, [flag]: "general" }),
      ).rejects.toMatchObject({ code: "invalid_id" });
    }
    expect(discord.calls).toHaveLength(0);
  });
});

describe("discord-server, the invite", () => {
  const INVITE = "GET /invites/acme";
  /** An invite as Discord answers one: into the tests' server and never ending, unless said. */
  const invites = (answer: Record<string, unknown> = {}) =>
    fakeDiscord({
      [INVITE]: () => ({
        body: { code: "acme", guild: { id: GUILD }, expires_at: null, ...answer },
      }),
    });

  it.each([
    ["as Discord writes it", "https://discord.gg/acme"],
    ["by its longer address", "https://discord.com/invite/acme"],
    ["without its scheme, and a stroke after it", "discord.gg/acme/"],
  ])("keeps an invite of the server that never ends, given %s", async (_what, given) => {
    const discord = invites();
    const { ctx } = setup({ caller: KEEPER, discord });
    await discordServerOf(ctx);
    const result = await discordServer.run(ctx, { server: GUILD, invite: given });
    // One spelling is kept, whatever was typed: what a page opens begins as Discord's own.
    expect(serverOf(ctx)).toMatchObject({ inviteUrl: "https://discord.gg/acme" });
    expect((result.data as { server: DiscordServerView }).server.inviteUrl).toBe(
      "https://discord.gg/acme",
    );
    expect(discord.of(INVITE)).toHaveLength(1);
    await discordServer.run(ctx, { server: GUILD, invite: "none" });
    expect(serverOf(ctx)).toMatchObject({ inviteUrl: null });
  });

  it.each([
    ["an address that is not Discord's", "https://discord.gg.example.test/acme"],
    ["an address of another scheme", "javascript:alert(1)//discord.gg/acme"],
    ["an invite with a path after it", "https://discord.gg/acme/../../users/@me"],
    ["an invite with a query", "https://discord.gg/acme?with_counts=true"],
    ["words", "ask in #general"],
  ])("refuses %s before Discord is asked of it", async (_what, given) => {
    const discord = invites();
    const { ctx } = setup({ caller: KEEPER, discord });
    await discordServerOf(ctx);
    await expect(discordServer.run(ctx, { server: GUILD, invite: given })).rejects.toMatchObject({
      code: "invalid_invite",
    });
    expect(discord.calls).toHaveLength(0);
    expect(serverOf(ctx)).toMatchObject({ inviteUrl: null });
  });

  it.each([
    ["one Discord does not know", () => discordRefusal(404, 10006), "unknown_invite"],
    [
      "one that names no server, a group's say",
      () => ({ body: { code: "acme" } }),
      "unknown_invite",
    ],
    [
      "one into another server",
      () => ({ body: { guild: { id: OTHER_GUILD }, expires_at: null } }),
      "invite_elsewhere",
    ],
    [
      "one that ends",
      () => ({ body: { guild: { id: GUILD }, expires_at: "2027-01-02T00:00:00+00:00" } }),
      "invite_expires",
    ],
  ])("refuses %s, and writes nothing else the command asked", async (_what, answer, code) => {
    const { ctx } = setup({ caller: KEEPER, discord: fakeDiscord({ [INVITE]: answer }) });
    await discordServerOf(ctx, { entranceChannelId: null });
    await expect(
      discordServer.run(ctx, {
        server: GUILD,
        invite: "https://discord.gg/acme",
        entrance: ENTRANCE,
      }),
    ).rejects.toMatchObject({ code });
    expect(serverOf(ctx)).toMatchObject({ inviteUrl: null, entranceChannelId: null });
  });

  it("is named of an accepted server alone, and by whoever keeps the messenger alone", async () => {
    const { ctx } = setup({ caller: KEEPER, discord: invites() });
    await discordServerOf(ctx, WAITING);
    await expect(
      discordServer.run(ctx, { server: GUILD, invite: "https://discord.gg/acme" }),
    ).rejects.toMatchObject({ code: "not_accepted" });
    const member = setup({ caller: MEMBER_MINSU, discord: invites() });
    await discordServerOf(member.ctx);
    await expect(
      discordServer.run(member.ctx, { server: GUILD, invite: "https://discord.gg/acme" }),
    ).rejects.toMatchObject({ code: "forbidden" });
    expect(serverOf(member.ctx)).toMatchObject({ inviteUrl: null });
  });

  it("stands while the server waits again, as what else it named does", async () => {
    const { ctx } = setup({ discord: invites() });
    await discordServerOf(ctx, { inviteUrl: "https://discord.gg/acme" });
    await discordServer.run(ctx, { server: GUILD, disconnect: true });
    expect(serverOf(ctx)).toMatchObject({ state: "pending", inviteUrl: "https://discord.gg/acme" });
  });
});

describe("a server of before data version 6", () => {
  const loose = defineCollection("discord-servers", { schema: z.looseObject({}) });

  it("is brought to the shape of now by the upgrade, once: no invite named, and one named kept", async () => {
    const { ctx } = setup();
    const { inviteUrl: _none, ...before } = (await discordServerOf(ctx)).data;
    await ctx.records(discordServers).archive(live(ctx, "discord-servers")[0]?.id ?? "");
    const old = await ctx.records(loose).create({ ...before, guildId: OTHER_GUILD });
    const kept = await discordServerOf(ctx, { inviteUrl: "https://discord.gg/acme" });
    const after = (id: string) => live(ctx, "discord-servers").find((one) => one.id === id)?.data;
    for (let run = 0; run < 2; run += 1) {
      await toVersion6(ctx);
      expect(after(old.id)).toEqual({ ...before, guildId: OTHER_GUILD, inviteUrl: null });
      expect(after(kept.id)).toMatchObject({ inviteUrl: "https://discord.gg/acme" });
    }
    // The hour runs it too, for a console that did not: Discord off, nothing else is asked.
    const off = plain({ people: PEOPLE });
    const loosely = await off.ctx.records(loose).create({ ...before });
    await keepDiscord(off.ctx);
    expect(
      live(off.ctx, "discord-servers").find((one) => one.id === loosely.id)?.data,
    ).toMatchObject({ inviteUrl: null });
    expect(off.discord.calls).toHaveLength(0);
  });
});

describe("discord-server --agents-channel", () => {
  it("makes a channel nobody sees but the agents' role and the plugin's bot, and keeps it", async () => {
    const { ctx, discord } = setup({ caller: KEEPER });
    await discordServerOf(ctx);
    const result = await discordServer.run(ctx, { server: GUILD, "agents-channel": true });
    const [made] = discord.of("POST /guilds/:id/channels");
    const body = made?.body as {
      name: string;
      type: number;
      permission_overwrites: { id: string; type: number; allow?: string; deny?: string }[];
    };
    expect(body).toMatchObject({ name: "agents", type: 0 });
    const [everyone, agents, bot] = body.permission_overwrites;
    const view = 1n << 10n;
    // Everyone is denied seeing it; the agents' role sees it and opens private threads there.
    expect(everyone).toEqual({ id: GUILD, type: 0, deny: view.toString() });
    expect(agents).toMatchObject({ id: AGENT_ROLE, type: 0 });
    expect(bot).toMatchObject({ id: DISCORD_BOT, type: 1 });
    const may = BigInt(agents?.allow ?? "0");
    expect(may & view).toBe(view);
    expect(may & (1n << 36n)).not.toBe(0n);
    expect(may & (1n << 38n)).not.toBe(0n);
    // It writes in threads and never in the channel itself, and manages nothing there.
    expect(may & (1n << 11n)).toBe(0n);
    for (const bit of [4n, 13n, 17n, 28n, 29n, 34n]) {
      expect(may & (1n << bit)).toBe(0n);
      expect(BigInt(bot?.allow ?? "0") & (1n << bit)).toBe(0n);
    }
    expect(serverOf(ctx)).toMatchObject({ agentsChannelId: AGENTS_CHANNEL });
    expect(result.text).toContain(AGENTS_CHANNEL);
  });

  it("makes it once: asked again, the channel that stands is said", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx, { agentsChannelId: AGENTS_CHANNEL });
    const result = await discordServer.run(ctx, { server: GUILD, "agents-channel": true });
    expect(discord.of("POST /guilds/:id/channels")).toHaveLength(0);
    expect(result.text).toContain("stands already");
  });

  it("makes it again where someone deleted it at Discord", async () => {
    const discord = fakeDiscord({ "GET /channels/:id": () => discordRefusal(404, 10003) });
    const { ctx } = setup({ discord });
    await discordServerOf(ctx, { agentsChannelId: "400000000000000008" });
    await discordServer.run(ctx, { server: GUILD, "agents-channel": true });
    expect(discord.of("POST /guilds/:id/channels")).toHaveLength(1);
    expect(serverOf(ctx)).toMatchObject({ agentsChannelId: AGENTS_CHANNEL });
  });

  it("is refused until the server names a role for agent accounts", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx, { agentRoleId: null });
    await expect(
      discordServer.run(ctx, { server: GUILD, "agents-channel": true }),
    ).rejects.toMatchObject({ code: "no_agent_role" });
    expect(discord.of("POST /guilds/:id/channels")).toHaveLength(0);
  });

  it("follows the role: opened to the one named now before the last is closed out of it", async () => {
    const other = "500000000000000007";
    const { ctx, discord } = setup({
      discord: fakeDiscord(rolesWith(1n << 10n, { id: other })),
    });
    await discordServerOf(ctx, { agentsChannelId: AGENTS_CHANNEL });
    await discordServer.run(ctx, { server: GUILD, "agent-role": other });
    const told = discord.calls.filter((call) => call.route.includes("/permissions/"));
    expect(told.map((call) => [call.method, call.ids])).toEqual([
      ["PUT", [AGENTS_CHANNEL, other]],
      ["DELETE", [AGENTS_CHANNEL, AGENT_ROLE]],
    ]);
    const { allow } = (told[0]?.body ?? { allow: "0" }) as { allow: string };
    const allowed = BigInt(allow);
    expect(allowed & (1n << 10n)).not.toBe(0n);
    expect(told[0]?.body).toMatchObject({ type: 0 });
    // Named none, the role is closed out and nobody is let in.
    await discordServer.run(ctx, { server: GUILD, "agent-role": "none" });
    expect(discord.of("PUT /channels/:id/permissions/:id")).toHaveLength(1);
    expect(discord.of("DELETE /channels/:id/permissions/:id")).toHaveLength(2);
  });

  it("names the role all the same where the channel is gone, and nothing where Discord refuses", async () => {
    let reply = discordRefusal(404, 10003);
    const discord = fakeDiscord({ "DELETE /channels/:id/permissions/:id": () => reply });
    const { ctx } = setup({ discord });
    await discordServerOf(ctx, { agentsChannelId: AGENTS_CHANNEL });
    await discordServer.run(ctx, { server: GUILD, "agent-role": "none" });
    expect(serverOf(ctx)).toMatchObject({ agentRoleId: null });
    await ctx
      .records("discord-servers")
      .update(live(ctx, "discord-servers")[0]?.id ?? "", { agentRoleId: AGENT_ROLE });
    reply = discordRefusal(403, 50013);
    await expect(
      discordServer.run(ctx, { server: GUILD, "agent-role": "none" }),
    ).rejects.toMatchObject({ code: "discord_forbidden" });
    expect(serverOf(ctx)).toMatchObject({ agentRoleId: AGENT_ROLE });
  });

  it("says that the bot may not, where Discord refuses the making", async () => {
    const discord = fakeDiscord({ "POST /guilds/:id/channels": () => discordRefusal(403, 50013) });
    const { ctx } = setup({ discord });
    await discordServerOf(ctx);
    await expect(
      discordServer.run(ctx, { server: GUILD, "agents-channel": true }),
    ).rejects.toMatchObject({ code: "discord_forbidden" });
    expect(serverOf(ctx)).toMatchObject({ agentsChannelId: null });
  });
});

describe("discord-server --disconnect", () => {
  it("lets the server wait again: nothing said of its accounts, and the roles given there taken back", async () => {
    const { ctx, discord, accounts } = setup({ caller: KEEPER });
    await discordServerOf(ctx);
    await discordLinked(ctx, MINSU, DISCORD_MINSU, {
      given: [{ guildId: GUILD, roleId: MEMBER_ROLE }],
    });
    accounts.kept.push({
      personId: MINSU.id,
      messenger: "discord",
      workspace: GUILD,
      account: DISCORD_MINSU,
    });
    const result = await discordServer.run(ctx, { server: GUILD, disconnect: true });
    // The bot is in it still, as the hour would find: it waits, and is not gone from the page.
    expect(serverOf(ctx)).toMatchObject({ state: "pending", acceptedBy: null, acceptedAt: null });
    expect(accounts.kept).toEqual([]);
    expect(discord.of(ROLE_TAKEN).map((call) => call.ids)).toEqual([
      [GUILD, DISCORD_MINSU, MEMBER_ROLE],
    ]);
    // The link stands: the account is the person's still, in a server accepted later.
    expect(live(ctx, "discord-links")[0]?.data).toMatchObject({ userId: DISCORD_MINSU, given: [] });
    expect(result.data).toEqual({ server: GUILD, state: "pending" });
    await expect(discordServer.run(ctx, { server: GUILD, disconnect: true })).rejects.toMatchObject(
      { code: "not_accepted" },
    );
  });

  it("refuses a server it keeps none of, or one taken away already", async () => {
    const { ctx } = setup();
    await discordMade(ctx);
    await expect(discordServer.run(ctx, { server: GUILD, disconnect: true })).rejects.toMatchObject(
      { code: "unknown_server" },
    );
    await discordServerOf(ctx, { state: "removed" });
    await expect(discordServer.run(ctx, { server: GUILD, disconnect: true })).rejects.toMatchObject(
      { code: "unknown_server" },
    );
  });

  it("--leave takes the bot out of a server that waits, which is listed no more", async () => {
    const { ctx, discord } = setup({ caller: KEEPER });
    await discordServerOf(ctx, WAITING);
    const result = await discordServer.run(ctx, { server: GUILD, leave: true });
    expect(discord.of("DELETE /users/@me/guilds/:id").map((call) => call.ids)).toEqual([[GUILD]]);
    expect(live(ctx, "discord-servers")).toHaveLength(0);
    expect(result.data).toEqual({ server: GUILD, state: "left" });
    await expect(discordServer.run(ctx, { server: GUILD, leave: true })).rejects.toMatchObject({
      code: "unknown_server",
    });
  });

  it("--leave is refused of a connected server, and forgets one the bot is out of already", async () => {
    const discord = fakeDiscord({
      "DELETE /users/@me/guilds/:id": () => discordRefusal(404, 10004),
    });
    const { ctx } = setup({ discord });
    const server = await discordServerOf(ctx);
    await expect(discordServer.run(ctx, { server: GUILD, leave: true })).rejects.toMatchObject({
      code: "still_connected",
    });
    expect(discord.calls).toHaveLength(0);
    await ctx.records("discord-servers").update(server.id, { state: "pending" });
    await discordServer.run(ctx, { server: GUILD, leave: true });
    expect(live(ctx, "discord-servers")).toHaveLength(0);
  });

  it("says how a server stands where nothing is asked of it", async () => {
    const { ctx, discord } = setup({ caller: KEEPER });
    await discordServerOf(ctx);
    const result = await discordServer.run(ctx, { server: GUILD });
    expect(result.text).toBe("Acme is connected.");
    expect(discord.calls).toHaveLength(0);
  });
});

describe("the servers the bot is in, as Discord lists them", () => {
  const listed = (guilds: readonly unknown[], more = {}) =>
    fakeDiscord({ "GET /users/@me/guilds": () => ({ body: guilds }), ...more });

  it("lets a server seen for the first time wait, by its name as words", async () => {
    const name = `<img src=x>${"n".repeat(300)}`;
    const { ctx } = setup({ discord: listed([{ id: GUILD, name }]) });
    await discordMade(ctx);
    await refreshServers(ctx);
    expect(serverOf(ctx)).toMatchObject({
      guildId: GUILD,
      name: name.slice(0, 200),
      state: "pending",
      acceptedBy: null,
    });
  });

  it("keeps nothing of an entry that is no server, and twenty servers at the most", async () => {
    const many = Array.from({ length: 25 }, (_, index) => ({
      id: `3200000000000000${String(index).padStart(2, "0")}`,
      name: `Server ${index}`,
    }));
    const { ctx } = setup({
      discord: listed([{ id: "../x", name: "Path" }, { name: "No id" }, "words", null, ...many]),
    });
    await discordMade(ctx);
    await refreshServers(ctx);
    const kept = live(ctx, "discord-servers");
    expect(kept).toHaveLength(20);
    expect(kept.every((server) => /^\d{18}$/.test(String(server.data.guildId)))).toBe(true);
  });

  it("takes away a server the bot left, asked of the server itself first, with what was said of it", async () => {
    const discord = listed([], { "GET /guilds/:id": () => discordRefusal(404, 10004) });
    const { ctx, accounts } = setup({ discord });
    await discordServerOf(ctx);
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    accounts.kept.push({
      personId: MINSU.id,
      messenger: "discord",
      workspace: GUILD,
      account: DISCORD_MINSU,
    });
    await refreshServers(ctx);
    expect(discord.of("GET /guilds/:id")).toHaveLength(1);
    expect(serverOf(ctx)).toMatchObject({ state: "removed", acceptedBy: null });
    expect(accounts.kept).toEqual([]);
  });

  it("keeps a server the list leaves out while the server itself still answers", async () => {
    const { ctx } = setup({ discord: listed([]) });
    await discordServerOf(ctx);
    await refreshServers(ctx);
    expect(serverOf(ctx)).toMatchObject({ state: "connected", acceptedBy: JIHYE.id });
  });

  it("forgets a server that waited and went", async () => {
    const discord = listed([], { "GET /guilds/:id": () => discordRefusal(403, 50001) });
    const { ctx } = setup({ discord });
    await discordServerOf(ctx, WAITING);
    await refreshServers(ctx);
    expect(live(ctx, "discord-servers")).toHaveLength(0);
  });

  it("lets a server taken away wait again once the bot is back in it, with what it named", async () => {
    const { ctx } = setup({ discord: listed([{ id: GUILD, name: "Acme again" }]) });
    await discordServerOf(ctx, { state: "removed", acceptedBy: null, problem: "role_gone" });
    await refreshServers(ctx);
    expect(serverOf(ctx)).toMatchObject({
      state: "pending",
      name: "Acme again",
      acceptedBy: null,
      acceptedAt: null,
      memberRoleId: MEMBER_ROLE,
      problem: null,
    });
  });

  it("follows a server's new name, and writes nothing where nothing changed", async () => {
    const { ctx } = setup({ discord: listed([{ id: GUILD, name: "Acme Kitchen" }]) });
    const before = await discordServerOf(ctx);
    await refreshServers(ctx);
    const [renamed] = live(ctx, "discord-servers");
    expect(renamed?.data).toMatchObject({ name: "Acme Kitchen", state: "connected" });
    await refreshServers(ctx);
    expect(live(ctx, "discord-servers")[0]?.version).toBe(renamed?.version);
    expect(renamed?.version).not.toBe(before.version);
  });
});
