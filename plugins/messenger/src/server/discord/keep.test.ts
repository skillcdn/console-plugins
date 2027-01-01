// What the hour brings to the Discord side, with the job `keep`: the application read again, the
// servers brought to those the bot is in, the roles owed tried again within their bound, what
// the console keeps of each server's accounts brought to the links, and a person's token a
// sign-in left behind forgotten. Where Discord refuses, the status says why; where the console
// ended the call or Discord asked to wait, the next hour tries again and nothing is said.
import { PluginRefusal } from "@skillcdn/console/plugin";
import type { TestContext } from "@skillcdn/console/plugin/testing";
import { describe, expect, it } from "vitest";
import { keep } from "../index.js";
import {
  applicationWith,
  BOSS,
  CONSOLE,
  DISCORD_AGENT_BOT,
  DISCORD_MINSU,
  DISCORD_ON,
  type DiscordReply,
  discordLinked,
  discordMade,
  discordRefusal,
  discordServerOf,
  ENTRANCE,
  type FakePerson,
  fakeDiscord,
  GUILD,
  HANA,
  JIHYE,
  live,
  MEMBER_ROLE,
  MINSU,
  NOW,
  NURI,
  OTHER_GUILD,
  setup as plain,
  type SetupOptions,
} from "../test-fakes.js";
import { route } from "./api.js";
import { discordStatusOf } from "./app.js";
import { keepDiscord, ROLE_CALLS_AN_HOUR } from "./keep.js";

const setup = (options: SetupOptions = {}) =>
  plain({
    capabilities: DISCORD_ON,
    people: [MINSU, BOSS, HANA, NURI],
    caller: CONSOLE,
    ...options,
  });
const GIVE = "PUT /guilds/:id/members/:id/roles/:id";
const HELD = "GET /guilds/:id/members/:id";
const APPLICATION = "GET /applications/@me";
const said = (personId: string, workspace: string, account: string) => ({
  personId,
  messenger: "discord",
  workspace,
  account,
});
const appOf = (ctx: TestContext) => live(ctx, "discord-apps")[0]?.data;

const someone = (index: number): FakePerson => ({
  id: `0199a000-0000-7000-8000-0000000003${String(index).padStart(2, "0")}`,
  login: `someone-${index}`,
  name: `Someone ${index}`,
  email: null,
  language: null,
});

describe("what the hour brings to Discord", () => {
  it("is nothing where Discord is off, or its application was never read", async () => {
    const off = plain({ caller: CONSOLE });
    await discordServerOf(off.ctx);
    await keepDiscord(off.ctx);
    const unread = setup();
    await keepDiscord(unread.ctx);
    expect(off.discord.calls).toHaveLength(0);
    expect(unread.discord.calls).toHaveLength(0);
    expect(off.accounts.calls).toEqual([]);
  });

  it("comes with the job keep, after Slack's part", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    await keep.run?.(ctx);
    expect(discord.of(APPLICATION)).toHaveLength(1);
    expect(discord.of("GET /users/@me/guilds")).toHaveLength(1);
  });

  it("reads the application again, lists the servers, tries the roles and brings the accounts to the links", async () => {
    let now = NOW;
    const { ctx, discord, accounts } = setup({ now: () => now });
    await discordServerOf(ctx);
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    // Someone the console still keeps who has no link any more, and an account that changed.
    accounts.kept.push(said(HANA.id, GUILD, "600000000000000009"));
    accounts.kept.push(said(MINSU.id, GUILD, "600000000000000008"));
    now = new Date(NOW.getTime() + 60 * 60 * 1000);
    await keepDiscord(ctx);

    expect(appOf(ctx)).toMatchObject({ checkedAt: now.toISOString(), problem: null });
    // Whoever connected it stays who connected it: the hour is nobody.
    expect(appOf(ctx)).toMatchObject({ connectedBy: JIHYE.id });
    expect(discord.of(GIVE).map((call) => call.ids)).toEqual([[GUILD, DISCORD_MINSU, MEMBER_ROLE]]);
    expect(accounts.kept).toEqual([said(MINSU.id, GUILD, DISCORD_MINSU)]);
    // Brought already, the next hour says nothing to the console again.
    const calls = accounts.calls.length;
    await keepDiscord(ctx);
    expect(accounts.calls.slice(calls)).toEqual([`list ${GUILD}`]);
  });

  it("says the address is to be set where another workspace took it, and takes it back from nobody", async () => {
    const elsewhere = "https://other.example/api/v1/plugins/messenger/x/discord";
    const { ctx, discord } = setup({
      discord: fakeDiscord(applicationWith({ interactions_endpoint_url: elsewhere })),
    });
    await discordMade(ctx);
    expect(appOf(ctx)).toMatchObject({ endpointSet: true });
    await keepDiscord(ctx);
    expect(appOf(ctx)).toMatchObject({ endpointSet: false });
    expect((await discordStatusOf(ctx)).next).toBe("endpoint");
    expect(discord.of("PATCH /applications/@me")).toHaveLength(0);
  });

  it("says a server's accounts within the hour of the capability being turned on", async () => {
    const without = DISCORD_ON.filter((one) => one !== "people:accounts");
    const before = setup({ capabilities: without });
    await discordServerOf(before.ctx);
    await discordLinked(before.ctx, MINSU, DISCORD_MINSU);
    await keepDiscord(before.ctx);
    expect(before.accounts.calls).toEqual([]);

    const { ctx, accounts } = setup();
    await discordServerOf(ctx);
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    await discordLinked(ctx, NURI, DISCORD_AGENT_BOT);
    await keepDiscord(ctx);
    expect(accounts.kept).toEqual([
      said(MINSU.id, GUILD, DISCORD_MINSU),
      said(NURI.id, GUILD, DISCORD_AGENT_BOT),
    ]);
  });

  it("takes back everything said of a server whose accepter administers the console no longer", async () => {
    const { ctx, accounts } = setup({ people: [MINSU, JIHYE, HANA] });
    await discordServerOf(ctx);
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    accounts.kept.push(said(MINSU.id, GUILD, DISCORD_MINSU));
    await keepDiscord(ctx);
    expect(accounts.kept).toEqual([]);
  });

  it("takes back what was said of a server that waits, or that went", async () => {
    const { ctx, accounts } = setup({
      discord: fakeDiscord({
        "GET /users/@me/guilds": () => ({ body: [{ id: GUILD }, { id: OTHER_GUILD }] }),
      }),
    });
    await discordServerOf(ctx, { state: "pending", acceptedBy: null });
    await discordServerOf(ctx, { guildId: OTHER_GUILD, state: "removed", acceptedBy: null });
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    accounts.kept.push(said(MINSU.id, GUILD, DISCORD_MINSU));
    accounts.kept.push(said(MINSU.id, OTHER_GUILD, DISCORD_MINSU));
    await keepDiscord(ctx);
    expect(accounts.kept).toEqual([]);
  });

  it("reads everything the console keeps of a server, a page at a time", async () => {
    const { ctx, accounts } = setup({ accountsPage: 2 });
    await discordServerOf(ctx);
    for (let index = 0; index < 5; index += 1) {
      accounts.kept.push(said(someone(index).id, GUILD, `6300000000000000${index}0`));
    }
    await keepDiscord(ctx);
    expect(accounts.kept).toEqual([]);
    expect(accounts.calls.filter((call) => call.startsWith("list"))).toEqual([
      `list ${GUILD}`,
      `list ${GUILD} after 2`,
      `list ${GUILD} after 4`,
    ]);
  });

  it("goes on where the console refuses one account, and logs it by its code", async () => {
    const { ctx, accounts } = setup();
    await discordServerOf(ctx);
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    await discordLinked(ctx, NURI, DISCORD_AGENT_BOT);
    accounts.refuse = { account: DISCORD_MINSU, code: "plugin.conflict" };
    await keepDiscord(ctx);
    expect(accounts.kept).toEqual([said(NURI.id, GUILD, DISCORD_AGENT_BOT)]);
    expect(ctx.logged).toContainEqual({
      level: "warn",
      message: "an account at Discord was not said to the console",
      fields: { code: "plugin.conflict", said: true },
    });
  });

  it("makes forty role calls an hour at the most", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    for (let index = 0; index < ROLE_CALLS_AN_HOUR + 5; index += 1) {
      await discordLinked(ctx, someone(index), `6400000000000000${String(index).padStart(2, "0")}`);
    }
    await keepDiscord(ctx);
    expect(ROLE_CALLS_AN_HOUR).toBe(40);
    // Each is read before it is given, and both count.
    expect(discord.of(GIVE).length + discord.of(HELD).length).toBe(40);
    await keepDiscord(ctx);
    await keepDiscord(ctx);
    expect(discord.of(GIVE)).toHaveLength(45);
  });

  it("drops the link of a member who is in the console no more, whose event was missed", async () => {
    const people = [{ ...MINSU, status: "deactivated" as const }, BOSS, HANA];
    const { ctx, discord, accounts } = setup({ people });
    await discordServerOf(ctx);
    await discordLinked(ctx, MINSU, DISCORD_MINSU, {
      given: [{ guildId: GUILD, roleId: MEMBER_ROLE }],
    });
    await discordLinked(ctx, HANA, "600000000000000009");
    // Someone the console does not say anything of is left as they are.
    await discordLinked(ctx, someone(1), "600000000000000010");
    accounts.kept.push(said(MINSU.id, GUILD, DISCORD_MINSU));
    await keepDiscord(ctx);
    expect(live(ctx, "discord-links").map((link) => link.data.personId)).toEqual([
      HANA.id,
      someone(1).id,
    ]);
    expect(discord.of("DELETE /guilds/:id/members/:id/roles/:id").map((call) => call.ids)).toEqual([
      [GUILD, DISCORD_MINSU, MEMBER_ROLE],
    ]);
    expect(accounts.kept.map((one) => one.personId)).not.toContain(MINSU.id);
  });

  it("takes down the message of a proof nobody confirmed in its time, and no other", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    const proof = (messageId: string, minutes: number) => ({
      personId: NURI.id,
      botId: DISCORD_AGENT_BOT,
      guildId: GUILD,
      channelId: ENTRANCE,
      messageId,
      until: new Date(NOW.getTime() + minutes * 60_000).toISOString(),
    });
    await ctx.records("discord-proofs").create(proof("700000000000000001", -1));
    await ctx.records("discord-proofs").create(proof("700000000000000002", 5));
    await keepDiscord(ctx);
    expect(discord.of("DELETE /channels/:id/messages/:id").map((call) => call.ids)).toEqual([
      [ENTRANCE, "700000000000000001"],
    ]);
    expect(live(ctx, "discord-proofs").map((one) => one.data.messageId)).toEqual([
      "700000000000000002",
    ]);
  });

  it("registers a server's command that was not registered as it was accepted", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx, {
      commandsAt: null,
      problem: "commands",
      problemDetail: "50001",
      problemAt: NOW.toISOString(),
    });
    await keepDiscord(ctx);
    expect(discord.of("PUT /applications/:id/guilds/:id/commands")).toHaveLength(1);
    expect(live(ctx, "discord-servers")[0]?.data).toMatchObject({
      commandsAt: NOW.toISOString(),
      problem: null,
      problemAt: null,
    });
    await keepDiscord(ctx);
    expect(discord.of("PUT /applications/:id/guilds/:id/commands")).toHaveLength(1);
  });

  it.each([
    [
      "Discord takes the token no longer",
      (): DiscordReply => discordRefusal(401, 0),
      { problem: "token_refused", problemDetail: null },
    ],
    [
      "Discord fails",
      (): DiscordReply => discordRefusal(500, 0),
      { problem: "failed", problemDetail: "0" },
    ],
    [
      "no token is set",
      (): DiscordReply => {
        throw new PluginRefusal("plugin.secret_unset", "discordBotToken holds no value to use");
      },
      { problem: "no_token", problemDetail: null },
    ],
  ])(
    "says on the status that %s, and still brings the accounts to the links",
    async (_what, reply, problem) => {
      const { ctx, accounts } = setup({ discord: fakeDiscord({ [APPLICATION]: reply }) });
      await discordServerOf(ctx);
      await discordLinked(ctx, MINSU, DISCORD_MINSU);
      await keepDiscord(ctx);
      expect(appOf(ctx)).toMatchObject({ ...problem, problemAt: NOW.toISOString() });
      expect(accounts.kept).toEqual([said(MINSU.id, GUILD, DISCORD_MINSU)]);
    },
  );

  it.each([
    [
      "the console ended the call before Discord answered",
      (): DiscordReply => {
        throw new PluginRefusal("plugin.timeout", "the call took over ten seconds");
      },
    ],
    ["Discord asked to wait", (): DiscordReply => ({ status: 429, body: { retry_after: 30 } })],
  ])("says nothing on the status where %s: the next hour tries again", async (_what, reply) => {
    const { ctx } = setup({ discord: fakeDiscord({ [APPLICATION]: reply }) });
    await discordServerOf(ctx);
    await keepDiscord(ctx);
    expect(appOf(ctx)).toMatchObject({ problem: null, problemAt: null });
    expect(ctx.logged.map((line) => line.message)).toContain(
      "the hourly check of Discord did not complete",
    );
  });

  it("takes the word off the status once an hour passes clean", async () => {
    let refuse = true;
    const discord = fakeDiscord({
      "GET /users/@me/guilds": () => (refuse ? discordRefusal(500, 0) : { body: [{ id: GUILD }] }),
    });
    const { ctx } = setup({ discord });
    await discordServerOf(ctx);
    await keepDiscord(ctx);
    expect(appOf(ctx)?.problem).not.toBeNull();
    refuse = false;
    await keepDiscord(ctx);
    expect(appOf(ctx)).toMatchObject({ problem: null, problemAt: null });
  });

  it("forgets a person's token a sign-in left behind for over ten minutes, and no fresher one", async () => {
    const { ctx } = setup();
    await discordMade(ctx);
    const forgotten: string[] = [];
    const at = (minutes: number) => new Date(NOW.getTime() - minutes * 60 * 1000).toISOString();
    const status = (key: string, setAt: string | null) => ({
      key,
      set: true,
      setAt,
      expiresAt: null,
      source: "plugin" as const,
    });
    await keepDiscord({
      ...ctx,
      secrets: {
        ...ctx.secrets,
        keys: async (name) =>
          name === "discordUserToken"
            ? [status(MINSU.id, at(11)), status(HANA.id, at(9)), status(NURI.id, null)]
            : [],
        forget: async (name, key) => {
          forgotten.push(`${name} ${key}`);
          return true;
        },
      },
    });
    expect(forgotten).toEqual([`discordUserToken ${MINSU.id}`, `discordUserToken ${NURI.id}`]);
  });
});

describe("an address at Discord", () => {
  it("takes an id only as the digits it is", () => {
    expect(route`/guilds/${GUILD}/members/${DISCORD_MINSU}`).toBe(
      `/guilds/${GUILD}/members/${DISCORD_MINSU}`,
    );
    for (const id of [
      "",
      "@me",
      "1/../2",
      `${GUILD}?x=1`,
      `${GUILD}/roles`,
      "１２３４５６７８９０１２３４５６７",
    ]) {
      expect(() => route`/guilds/${id}`).toThrow();
    }
  });
});
