// The roles a link brings: in each server an administrator accepted, the role it names for a
// person or for an agent account's bot, given by the plugin and taken back by it, and only one it
// gave itself, never one held before; read again where its holder asks. An account that has not joined a server waits; a role the bot may not give is said
// on the server, for whoever keeps it; and the pass over every link stays within its calls, the
// longest untried first.
import { describe, expect, it } from "vitest";
import {
  AGENT_ROLE,
  BOSS,
  DISCORD_AGENT_BOT,
  DISCORD_MINSU,
  DISCORD_ON,
  discordLinked,
  discordRefusal,
  discordServerOf,
  type FakePerson,
  fakeDiscord,
  GUILD,
  KEEPER,
  live,
  MEMBER_ROLE,
  MINSU,
  NOW,
  NURI,
  OTHER_GUILD,
  setup as plain,
  type SetupOptions,
} from "../test-fakes.js";
import { bringRoles, owed, rolesPass, standingOf, takeRoles } from "./roles.js";
import { serversOf } from "./store.js";

const setup = (options: SetupOptions = {}) =>
  plain({ capabilities: DISCORD_ON, people: [MINSU, BOSS, NURI], caller: KEEPER, ...options });
const GIVE = "PUT /guilds/:id/members/:id/roles/:id";
const TAKE = "DELETE /guilds/:id/members/:id/roles/:id";
const HELD = "GET /guilds/:id/members/:id";
const HERE = { guildId: GUILD, roleId: MEMBER_ROLE };
const OTHER_ROLE = "500000000000000007";

const someone = (index: number): FakePerson => ({
  id: `0199a000-0000-7000-8000-0000000002${String(index).padStart(2, "0")}`,
  login: `someone-${index}`,
  name: `Someone ${index}`,
  email: null,
  language: null,
});
const accountOf = (index: number): string => `6200000000000000${String(index).padStart(2, "0")}`;

describe("the roles of a link", () => {
  it("gives the role each accepted server names for its kind, and none in a server that waits or went", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    await discordServerOf(ctx, { guildId: OTHER_GUILD, state: "pending" });
    await discordServerOf(ctx, { guildId: "300000000000000003", state: "removed" });
    const person = await discordLinked(ctx, MINSU, DISCORD_MINSU);
    const agent = await discordLinked(ctx, NURI, DISCORD_AGENT_BOT);
    const servers = await serversOf(ctx);
    expect(owed(person, servers)).toEqual({ any: true, calls: 2 });

    const after = await bringRoles(ctx, person, servers);
    await bringRoles(ctx, agent, servers);
    expect(discord.of(GIVE).map((call) => call.ids)).toEqual([
      [GUILD, DISCORD_MINSU, MEMBER_ROLE],
      [GUILD, DISCORD_AGENT_BOT, AGENT_ROLE],
    ]);
    // What the account holds is read first, then the role given.
    expect(after).toMatchObject({ calls: 2, link: { data: { given: [HERE] } } });
    expect(after.link.data.triedAt).toBe(NOW.toISOString());
    expect(owed(after.link, servers)).toEqual({ any: false, calls: 0 });
    expect(servers.map((server) => standingOf(after.link, server))).toEqual([
      "given",
      "none",
      "none",
    ]);
    // Brought already: nothing is asked, and nothing written.
    expect(await bringRoles(ctx, after.link, servers)).toMatchObject({ calls: 0 });
    expect(discord.of(GIVE)).toHaveLength(2);
  });

  it("takes back what it gave in a server that went, and where the server names another role", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx, { memberRoleId: OTHER_ROLE });
    await discordServerOf(ctx, { guildId: OTHER_GUILD, state: "removed" });
    const link = await discordLinked(ctx, MINSU, DISCORD_MINSU, {
      given: [HERE, { guildId: OTHER_GUILD, roleId: MEMBER_ROLE }],
    });
    const after = await bringRoles(ctx, link, await serversOf(ctx));
    expect(discord.of(TAKE).map((call) => call.ids)).toEqual([
      [GUILD, DISCORD_MINSU, MEMBER_ROLE],
      [OTHER_GUILD, DISCORD_MINSU, MEMBER_ROLE],
    ]);
    expect(discord.of(GIVE).map((call) => call.ids)).toEqual([[GUILD, DISCORD_MINSU, OTHER_ROLE]]);
    expect(after.link.data.given).toEqual([{ guildId: GUILD, roleId: OTHER_ROLE }]);
  });

  it("never takes a role the account held before: it is someone's own giving, by hand", async () => {
    const { ctx, discord } = setup();
    discord.holding(DISCORD_MINSU).add(MEMBER_ROLE);
    const server = await discordServerOf(ctx);
    const link = await discordLinked(ctx, MINSU, DISCORD_MINSU);
    const first = await bringRoles(ctx, link, await serversOf(ctx));
    expect(first.link.data.given).toEqual([{ ...HERE, byHand: true }]);
    expect(standingOf(first.link, server)).toBe("given");

    // Neither as the link is dropped nor as the server names another role.
    expect(await takeRoles(ctx, first.link)).toEqual([]);
    await ctx.records("discord-servers").update(server.id, { memberRoleId: null });
    const second = await bringRoles(ctx, first.link, await serversOf(ctx));
    expect(second.link.data.given).toEqual([]);
    expect(discord.of(GIVE)).toHaveLength(0);
    expect(discord.of(TAKE)).toHaveLength(0);
    expect(discord.holding(DISCORD_MINSU).has(MEMBER_ROLE)).toBe(true);
  });

  it("gives the role again to who left the server and came back, once they ask", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    const link = await discordLinked(ctx, MINSU, DISCORD_MINSU, { given: [HERE] });
    const servers = await serversOf(ctx);
    // The hour reads nothing of who has their role by the link; whoever asks has it read.
    expect(await bringRoles(ctx, link, servers)).toMatchObject({ calls: 0 });
    const after = await bringRoles(ctx, link, servers, { afresh: true });
    expect(discord.of(GIVE).map((call) => call.ids)).toEqual([[GUILD, DISCORD_MINSU, MEMBER_ROLE]]);
    expect(after.link.data.given).toEqual([HERE]);
    // Theirs still, the asking writes nothing.
    const again = await bringRoles(ctx, after.link, servers, { afresh: true });
    expect(again.link.version).toBe(after.link.version);
    expect(discord.of(GIVE)).toHaveLength(1);
  });

  it("says of who left the server and is not back that the role waits", async () => {
    const { ctx } = setup({ discord: fakeDiscord({ [HELD]: () => discordRefusal(404, 10007) }) });
    const server = await discordServerOf(ctx);
    const link = await discordLinked(ctx, MINSU, DISCORD_MINSU, { given: [HERE] });
    const after = await bringRoles(ctx, link, await serversOf(ctx), { afresh: true });
    expect(after.link.data.given).toEqual([]);
    expect(standingOf(after.link, server)).toBe("waiting");
  });

  it("brings one server alone where one is asked for, and leaves what is owed in the others", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    await discordServerOf(ctx, { guildId: OTHER_GUILD, state: "removed" });
    const elsewhere = { guildId: OTHER_GUILD, roleId: MEMBER_ROLE };
    const link = await discordLinked(ctx, MINSU, DISCORD_MINSU, { given: [elsewhere] });
    const after = await bringRoles(ctx, link, await serversOf(ctx), { guildId: GUILD });
    expect(after.link.data.given).toEqual([elsewhere, HERE]);
    expect(discord.of(TAKE)).toHaveLength(0);
  });

  it("keeps what it gave before Discord asked to wait, so that no role is given and forgotten", async () => {
    const discord = fakeDiscord({
      [HELD]: (call) =>
        call.ids[0] === GUILD
          ? { body: { roles: [] } }
          : { status: 429, body: { retry_after: 3 }, headers: {} },
    });
    const { ctx } = setup({ discord });
    await discordServerOf(ctx);
    await discordServerOf(ctx, { guildId: OTHER_GUILD });
    const link = await discordLinked(ctx, MINSU, DISCORD_MINSU);
    await expect(bringRoles(ctx, link, await serversOf(ctx))).rejects.toMatchObject({
      code: "rate_limited",
    });
    expect(live(ctx, "discord-links")[0]?.data.given).toEqual([HERE]);
  });

  it("asks nothing more of Discord once it takes the token no longer, and blames no server", async () => {
    const { ctx, discord } = setup({
      discord: fakeDiscord({ [HELD]: () => discordRefusal(401, 0) }),
    });
    await discordServerOf(ctx);
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    await discordLinked(ctx, BOSS, "600000000000000009");
    await expect(rolesPass(ctx, 40)).rejects.toMatchObject({ status: 401 });
    expect(discord.calls).toHaveLength(1);
    expect(live(ctx, "discord-servers")[0]?.data.problem).toBeNull();
  });

  it("leaves an account that has not joined the server waiting, and says nothing wrong of the server", async () => {
    const discord = fakeDiscord({ [HELD]: () => discordRefusal(404, 10007) });
    const { ctx } = setup({ discord });
    await discordServerOf(ctx);
    const link = await discordLinked(ctx, MINSU, DISCORD_MINSU);
    const servers = await serversOf(ctx);
    const after = await bringRoles(ctx, link, servers);
    expect(after.link.data).toMatchObject({ given: [], triedAt: NOW.toISOString() });
    expect(servers.map((server) => standingOf(after.link, server))[0]).toBe("waiting");
    expect(live(ctx, "discord-servers")[0]?.data.problem).toBeNull();
  });

  it.each([
    ["the bot's role stands below it", discordRefusal(403, 50013), "role_order", null],
    ["the role is gone", discordRefusal(404, 10011), "role_gone", null],
    ["Discord refuses otherwise", discordRefusal(500, 0), "role_refused", "0"],
  ])(
    "says on the server that a role was not given, where %s",
    async (_what, reply, problem, problemDetail) => {
      const { ctx } = setup({ discord: fakeDiscord({ [GIVE]: () => reply }) });
      await discordServerOf(ctx);
      const link = await discordLinked(ctx, MINSU, DISCORD_MINSU);
      const servers = await serversOf(ctx);
      const after = await bringRoles(ctx, link, servers);
      expect(after.link.data.given).toEqual([]);
      expect(live(ctx, "discord-servers")[0]?.data).toMatchObject({ problem, problemDetail });
      // The servers handed in stand as they are after, so that one pass writes a problem once.
      expect(servers[0]?.data).toMatchObject({ problem, problemDetail });
      // Whoever waits is not told to join a server they are in.
      expect(servers.map((server) => standingOf(after.link, server))).toEqual(["blocked"]);
    },
  );

  it("takes the word off the server once the bot gives the role again", async () => {
    let refuse = true;
    const discord = fakeDiscord({
      [GIVE]: () => (refuse ? discordRefusal(403, 50013) : { status: 204 }),
    });
    const { ctx } = setup({ discord });
    await discordServerOf(ctx);
    const link = await discordLinked(ctx, MINSU, DISCORD_MINSU);
    const servers = await serversOf(ctx);
    const first = await bringRoles(ctx, link, servers);
    expect(servers[0]?.data.problem).not.toBeNull();
    refuse = false;
    const second = await bringRoles(ctx, first.link, servers);
    expect(second.link.data.given).toEqual([HERE]);
    expect(live(ctx, "discord-servers")[0]?.data).toMatchObject({ problem: null, problemAt: null });
  });

  it("takes the word off the server once nobody waits for a role there", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx, { problem: "role_gone", problemAt: NOW.toISOString() });
    await discordLinked(ctx, MINSU, DISCORD_MINSU, { given: [HERE] });
    await rolesPass(ctx, 40);
    expect(live(ctx, "discord-servers")[0]?.data).toMatchObject({ problem: null, problemAt: null });
    expect(discord.calls).toHaveLength(0);
  });

  it.each([
    ["the member left the server", discordRefusal(404, 10007), []],
    ["the role is gone", discordRefusal(404, 10011), []],
    ["the server is gone", discordRefusal(404, 10004), []],
    // One the bot may no longer take stays kept, and is tried again.
    ["the bot may not", discordRefusal(403, 50013), [HERE]],
  ])("takes back what it can: where %s", async (_what, reply, kept) => {
    const { ctx } = setup({ discord: fakeDiscord({ [TAKE]: () => reply }) });
    await discordServerOf(ctx, { memberRoleId: null });
    const link = await discordLinked(ctx, MINSU, DISCORD_MINSU, { given: [HERE] });
    const after = await bringRoles(ctx, link, await serversOf(ctx));
    expect(after.link.data.given).toEqual(kept);
  });

  it("says where Discord refused taking a role back as a link is dropped, and drops nothing unanswered", async () => {
    let reply = discordRefusal(403, 50013);
    const { ctx } = setup({ discord: fakeDiscord({ [TAKE]: () => reply }) });
    await discordServerOf(ctx);
    const link = await discordLinked(ctx, MINSU, DISCORD_MINSU, { given: [HERE] });
    expect(await takeRoles(ctx, link)).toEqual([GUILD]);
    reply = discordRefusal(404, 10007);
    expect(await takeRoles(ctx, link)).toEqual([]);
    reply = { status: 429, body: { code: 0, message: "wait" } };
    await expect(takeRoles(ctx, link)).rejects.toMatchObject({ code: "rate_limited" });
  });
});

describe("the pass over every link", () => {
  it("stays within its calls, the longest untried first, and says how many it did not reach", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    for (let index = 0; index < 12; index += 1) {
      await discordLinked(ctx, someone(index), accountOf(index), {
        // The later written were tried longer ago; the last two never.
        triedAt: index >= 10 ? null : new Date(NOW.getTime() - index * 60_000).toISOString(),
      });
    }
    // Two calls a role, the reading and the giving: the eleventh would begin a sixth.
    expect(await rolesPass(ctx, 11)).toEqual({ calls: 10, left: 7 });
    expect(discord.of(GIVE).map((call) => call.ids[1])).toEqual(
      [10, 11, 9, 8, 7].map((index) => accountOf(index)),
    );
    // What it reached is owed nothing; the next pass goes on with the rest.
    expect(await rolesPass(ctx, 100)).toEqual({ calls: 14, left: 0 });
    expect(await rolesPass(ctx, 100)).toEqual({ calls: 0, left: 0 });
  });

  it("puts an account still waiting behind the others, so that none is starved by it", async () => {
    const discord = fakeDiscord({
      [HELD]: (call) =>
        call.ids[1] === accountOf(0) ? discordRefusal(404, 10007) : { body: { roles: [] } },
    });
    let now = NOW;
    const { ctx } = setup({ discord, now: () => now });
    await discordServerOf(ctx);
    await discordLinked(ctx, someone(0), accountOf(0));
    await rolesPass(ctx, 1);
    now = new Date(NOW.getTime() + 60_000);
    await discordLinked(ctx, someone(1), accountOf(1));
    await rolesPass(ctx, 1);
    expect(discord.of(HELD).map((call) => call.ids[1])).toEqual([accountOf(0), accountOf(1)]);
    expect(discord.of(GIVE).map((call) => call.ids[1])).toEqual([accountOf(1)]);
  });

  it("begins one link whatever it costs, so that it never stands before the others for good", async () => {
    const { ctx } = setup();
    await discordServerOf(ctx);
    await discordServerOf(ctx, { guildId: OTHER_GUILD });
    await discordLinked(ctx, someone(0), accountOf(0));
    await discordLinked(ctx, someone(1), accountOf(1));
    expect(await rolesPass(ctx, 1)).toEqual({ calls: 4, left: 1 });
  });

  it("ends where Discord asks to wait, and says how many it did not reach", async () => {
    const discord = fakeDiscord({
      [GIVE]: (call) =>
        call.ids[1] === accountOf(1)
          ? { status: 429, body: { retry_after: 3 }, headers: {} }
          : { status: 204 },
    });
    const { ctx } = setup({ discord });
    await discordServerOf(ctx);
    for (let index = 0; index < 3; index += 1) {
      await discordLinked(ctx, someone(index), accountOf(index));
    }
    expect(await rolesPass(ctx, 40)).toMatchObject({ left: 2 });
    expect(discord.of(GIVE)).toHaveLength(2);
  });
});
