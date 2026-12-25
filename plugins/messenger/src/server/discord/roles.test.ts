// The roles a link brings: in each server an administrator accepted, the role it names for a
// person or for an agent account's bot, given by the plugin and taken back by it, and only one it
// gave itself. An account that has not joined a server waits; a role the bot may not give is said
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
    expect(owed(person, servers)).toBe(1);

    const after = await bringRoles(ctx, person, servers);
    await bringRoles(ctx, agent, servers);
    expect(discord.of(GIVE).map((call) => call.ids)).toEqual([
      [GUILD, DISCORD_MINSU, MEMBER_ROLE],
      [GUILD, DISCORD_AGENT_BOT, AGENT_ROLE],
    ]);
    expect(after).toMatchObject({ calls: 1, link: { data: { given: [HERE] } } });
    expect(after.link.data.triedAt).toBe(NOW.toISOString());
    expect(owed(after.link, servers)).toBe(0);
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

  it("never takes a role it did not give: one someone gave by hand is not its own", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx, { memberRoleId: null });
    const link = await discordLinked(ctx, MINSU, DISCORD_MINSU);
    await bringRoles(ctx, link, await serversOf(ctx));
    await takeRoles(ctx, link);
    expect(discord.calls).toHaveLength(0);
  });

  it("leaves an account that has not joined the server waiting, and says nothing wrong of the server", async () => {
    const discord = fakeDiscord({ [GIVE]: () => discordRefusal(404, 10007) });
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
    ["the bot's role stands below it", discordRefusal(403, 50013), "Manage Roles"],
    ["the role is gone", discordRefusal(404, 10011), "is gone at Discord"],
    ["Discord refuses otherwise", discordRefusal(500, 0), "(0)"],
  ])("says on the server that a role was not given, where %s", async (_what, reply, said) => {
    const { ctx } = setup({ discord: fakeDiscord({ [GIVE]: () => reply }) });
    await discordServerOf(ctx);
    const link = await discordLinked(ctx, MINSU, DISCORD_MINSU);
    const servers = await serversOf(ctx);
    const after = await bringRoles(ctx, link, servers);
    expect(after.link.data.given).toEqual([]);
    expect(live(ctx, "discord-servers")[0]?.data.problem).toContain(said);
    // The servers handed in stand as they are after, so that one pass writes a problem once.
    expect(servers[0]?.data.problem).toContain(said);
  });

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
    expect(await rolesPass(ctx, 5)).toEqual({ calls: 5, left: 7 });
    expect(discord.of(GIVE).map((call) => call.ids[1])).toEqual(
      [10, 11, 9, 8, 7].map((index) => accountOf(index)),
    );
    // What it reached is owed nothing; the next pass goes on with the rest.
    expect(await rolesPass(ctx, 100)).toEqual({ calls: 7, left: 0 });
    expect(await rolesPass(ctx, 100)).toEqual({ calls: 0, left: 0 });
  });

  it("puts an account still waiting behind the others, so that none is starved by it", async () => {
    const discord = fakeDiscord({
      [GIVE]: (call) =>
        call.ids[1] === accountOf(0) ? discordRefusal(404, 10007) : { status: 204 },
    });
    let now = NOW;
    const { ctx } = setup({ discord, now: () => now });
    await discordServerOf(ctx);
    await discordLinked(ctx, someone(0), accountOf(0));
    await rolesPass(ctx, 1);
    now = new Date(NOW.getTime() + 60_000);
    await discordLinked(ctx, someone(1), accountOf(1));
    await rolesPass(ctx, 1);
    expect(discord.of(GIVE).map((call) => call.ids[1])).toEqual([accountOf(0), accountOf(1)]);
  });

  it("does not begin a link whose calls would pass the bound", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    await discordServerOf(ctx, { guildId: OTHER_GUILD });
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    expect(await rolesPass(ctx, 1)).toEqual({ calls: 0, left: 1 });
    expect(discord.calls).toHaveLength(0);
  });
});
