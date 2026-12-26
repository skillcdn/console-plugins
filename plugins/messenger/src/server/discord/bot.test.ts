// Whose a bot at Discord is, for an agent account: the account says which bot is its own, the
// plugin writes a message for that one attempt in the server's entrance channel, the bot leaves
// its mark on it with its own token, and `discord-bot --confirm` reads the marks for that bot's id
// and no other. A person, another account's mark, a message of another attempt, an account that
// is no bot or is someone's already: none of them links anything.
import type { TestContext } from "@skillcdn/console/plugin/testing";
import { describe, expect, it } from "vitest";
import { discordBot } from "../index.js";
import {
  AGENT_ROLE,
  AGENTS_CHANNEL,
  BOSS,
  calling,
  DISCORD_AGENT_BOT,
  DISCORD_MINSU,
  DISCORD_ON,
  type DiscordCall,
  discordLinked,
  discordMade,
  discordRefusal,
  discordServerOf,
  ENTRANCE,
  fakeDiscord,
  GUILD,
  HANA,
  live,
  MEMBER_MINSU,
  MINSU,
  NOMAIL,
  NOW,
  NURI,
  OTHER_GUILD,
  setup as plain,
  type SetupOptions,
} from "../test-fakes.js";

const AGENT_NURI = calling(NURI, ["member"]);
const setup = (options: SetupOptions = {}) =>
  plain({
    capabilities: DISCORD_ON,
    people: [MINSU, BOSS, HANA, NOMAIL, NURI],
    caller: AGENT_NURI,
    ...options,
  });
const MARKS = "GET /channels/:id/messages/:id/reactions/%E2%9C%85";
const POSTED = "POST /channels/:id/messages";
const TAKEN_DOWN = "DELETE /channels/:id/messages/:id";
const THE_BOT = { id: DISCORD_AGENT_BOT, username: "nuri-bot", bot: true };
const marked = (...users: readonly unknown[]) => ({ [MARKS]: () => ({ body: users }) });
const begin = (ctx: TestContext) => discordBot.run(ctx, { bot: DISCORD_AGENT_BOT });
const confirm = (ctx: TestContext) => discordBot.run(ctx, { confirm: true });

describe("discord-bot", () => {
  it("writes a message for the bot in the entrance channel, which names it and wakes nobody", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    const result = await begin(ctx);

    expect(discord.of("GET /users/:id").map((call) => call.ids)).toEqual([[DISCORD_AGENT_BOT]]);
    const [posted] = discord.of(POSTED);
    expect(posted?.ids).toEqual([ENTRANCE]);
    const body = posted?.body as { content: string; allowed_mentions: unknown };
    // In the workspace's language, the account by its name and the bot by its id.
    expect(body.content).toContain("Nuri");
    expect(body.content).toContain(`<@${DISCORD_AGENT_BOT}>`);
    expect(body.content).toContain("✅");
    expect(body.allowed_mentions).toEqual({ parse: [] });

    const messageId = (result.data as { messageId: string }).messageId;
    expect(live(ctx, "discord-proofs").map((proof) => proof.data)).toEqual([
      {
        personId: NURI.id,
        botId: DISCORD_AGENT_BOT,
        guildId: GUILD,
        channelId: ENTRANCE,
        messageId,
        until: new Date(NOW.getTime() + 15 * 60 * 1000).toISOString(),
      },
    ]);
    // What the agent does next with its bot's own token, which the plugin never sees.
    expect(result.data).toMatchObject({
      linked: false,
      server: GUILD,
      channelId: ENTRANCE,
      mark: "✅",
      reaction: `PUT /channels/${ENTRANCE}/messages/${messageId}/reactions/%E2%9C%85/@me`,
    });
    expect(live(ctx, "discord-links")).toHaveLength(0);
  });

  it("links the bot once its own mark is on the message: said to the console, given the agents' role", async () => {
    const { ctx, discord, accounts } = setup({ discord: fakeDiscord(marked(THE_BOT)) });
    await discordServerOf(ctx, { agentsChannelId: AGENTS_CHANNEL });
    const asked = await begin(ctx);
    const result = await confirm(ctx);

    const [read] = discord.of(MARKS);
    expect(read?.ids).toEqual([ENTRANCE, (asked.data as { messageId: string }).messageId]);
    expect(read?.query).toEqual({ limit: "100" });
    expect(live(ctx, "discord-links").map((link) => link.data)).toMatchObject([
      {
        personId: NURI.id,
        userId: DISCORD_AGENT_BOT,
        name: "nuri-bot",
        kind: "agent",
        given: [{ guildId: GUILD, roleId: AGENT_ROLE }],
      },
    ]);
    expect(accounts.kept).toEqual([
      { personId: NURI.id, messenger: "discord", workspace: GUILD, account: DISCORD_AGENT_BOT },
    ]);
    expect(discord.of("PUT /guilds/:id/members/:id/roles/:id").map((call) => call.ids)).toEqual([
      [GUILD, DISCORD_AGENT_BOT, AGENT_ROLE],
    ]);
    // The proof is put away and its message taken down.
    expect(live(ctx, "discord-proofs")).toHaveLength(0);
    expect(discord.of(TAKEN_DOWN)).toHaveLength(1);
    expect(result.data).toMatchObject({
      linked: true,
      agentAccount: true,
      servers: [{ guildId: GUILD, role: "given", agentsChannelId: AGENTS_CHANNEL }],
    });
    expect(result.text).toContain(`discord:${AGENTS_CHANNEL}`);
  });

  it.each([
    ["nobody's", []],
    ["a person's", [{ id: DISCORD_MINSU, username: "minsu" }]],
    ["another bot's", [{ id: "600000000000000007", username: "other-bot", bot: true }]],
    ["nothing that is an account", ["nuri-bot", { id: "600000000000000002x" }, null]],
  ])("links nothing where the mark on the message is %s", async (_what, users) => {
    const { ctx, accounts } = setup({ discord: fakeDiscord(marked(...users)) });
    await discordServerOf(ctx);
    await begin(ctx);
    await expect(confirm(ctx)).rejects.toMatchObject({ code: "not_marked" });
    expect(live(ctx, "discord-links")).toHaveLength(0);
    expect(accounts.calls).toEqual([]);
    // The proof stays open: the bot marks it, and the account confirms again.
    expect(live(ctx, "discord-proofs")).toHaveLength(1);
  });

  it("reads the marks a page at a time, and five pages at the most", async () => {
    const page = (from: number) =>
      Array.from({ length: 100 }, (_, index) => ({
        id: `61${String(from * 100 + index).padStart(16, "0")}`,
        username: "someone",
      }));
    const pages: DiscordCall[] = [];
    const paged = (found: number | null) =>
      fakeDiscord({
        [MARKS]: (call) => {
          pages.push(call);
          const index = pages.filter((one) => one.ids[1] === call.ids[1]).length - 1;
          return { body: index === found ? [...page(index).slice(0, 99), THE_BOT] : page(index) };
        },
      });
    const third = setup({ discord: paged(2) });
    await discordServerOf(third.ctx);
    await begin(third.ctx);
    await confirm(third.ctx);
    expect(third.discord.of(MARKS).map((call) => call.query.after)).toEqual([
      undefined,
      "610000000000000099",
      "610000000000000199",
    ]);
    expect(live(third.ctx, "discord-links")).toHaveLength(1);

    const never = setup({ discord: paged(null) });
    await discordServerOf(never.ctx);
    await begin(never.ctx);
    await expect(confirm(never.ctx)).rejects.toMatchObject({ code: "not_marked" });
    expect(never.discord.of(MARKS)).toHaveLength(5);
  });

  it("is an agent account's alone: a person signs in at Discord", async () => {
    const { ctx, discord } = setup({ caller: MEMBER_MINSU });
    await discordServerOf(ctx);
    for (const args of [{ bot: DISCORD_AGENT_BOT }, { confirm: true }]) {
      await expect(discordBot.run(ctx, args)).rejects.toMatchObject({ code: "not_agent" });
    }
    expect(discord.calls).toHaveLength(0);
  });

  it.each([
    ["an account that is no bot", () => ({ body: { id: DISCORD_AGENT_BOT, username: "minsu" } })],
    ["an account Discord has none of", () => discordRefusal(404, 10013)],
    ["an answer that is no account", () => ({ body: { name: "nuri-bot", bot: true } })],
  ])("writes no message for %s", async (_what, reply) => {
    const { ctx, discord } = setup({ discord: fakeDiscord({ "GET /users/:id": reply }) });
    await discordServerOf(ctx);
    await expect(begin(ctx)).rejects.toMatchObject({ code: "not_a_bot" });
    expect(discord.of(POSTED)).toHaveLength(0);
    expect(live(ctx, "discord-proofs")).toHaveLength(0);
  });

  it("refuses a bot that is another member's already, before Discord is asked", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    await discordLinked(ctx, HANA, DISCORD_AGENT_BOT);
    await expect(begin(ctx)).rejects.toMatchObject({ code: "taken" });
    expect(discord.calls).toHaveLength(0);
  });

  it("links the earlier of two accounts that prove the same bot, and refuses the other", async () => {
    const other = { ...NURI, id: "0199a000-0000-7000-8000-000000000006", login: "dari" };
    const { ctx } = setup({
      discord: fakeDiscord(marked(THE_BOT)),
      people: [MINSU, BOSS, HANA, NOMAIL, NURI, other],
    });
    await discordServerOf(ctx);
    // Both begin before either confirms, so that neither is refused as taken yet.
    const second = ctx.as(calling(other, ["member"]));
    await begin(ctx);
    await begin(second);
    await confirm(ctx);
    await expect(confirm(second)).rejects.toMatchObject({ code: "taken" });
    expect(live(ctx, "discord-links").map((link) => link.data.personId)).toEqual([NURI.id]);
  });

  it.each([
    ["words", "nuri-bot"],
    ["a path", "../@me"],
    ["nothing", ""],
  ])("refuses %s for the bot's id", async (_what, bot) => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    await expect(discordBot.run(ctx, { bot })).rejects.toMatchObject({ code: "invalid_id" });
    expect(discord.calls).toHaveLength(0);
  });

  it("is refused where no accepted server names an entrance, or the one named is not accepted", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx, { entranceChannelId: null });
    await discordServerOf(ctx, { guildId: OTHER_GUILD, state: "pending" });
    await expect(begin(ctx)).rejects.toMatchObject({ code: "no_entrance" });
    await expect(
      discordBot.run(ctx, { bot: DISCORD_AGENT_BOT, server: OTHER_GUILD }),
    ).rejects.toMatchObject({ code: "no_entrance" });
    expect(discord.of(POSTED)).toHaveLength(0);
  });

  it("proves it in the server named, where there are several", async () => {
    const entrance = "400000000000000007";
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    await discordServerOf(ctx, { guildId: OTHER_GUILD, entranceChannelId: entrance });
    await discordBot.run(ctx, { bot: DISCORD_AGENT_BOT, server: OTHER_GUILD });
    expect(discord.of(POSTED)[0]?.ids).toEqual([entrance]);
  });

  it("keeps one proof open: begun again, the earlier message is taken down", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    const first = await begin(ctx);
    const second = await begin(ctx);
    expect(discord.of(TAKEN_DOWN).map((call) => call.ids)).toEqual([
      [ENTRANCE, (first.data as { messageId: string }).messageId],
    ]);
    expect(live(ctx, "discord-proofs").map((proof) => proof.data.messageId)).toEqual([
      (second.data as { messageId: string }).messageId,
    ]);
  });

  it("confirms nothing where no proof is open, it is past its fifteen minutes, or its message is gone", async () => {
    let now = NOW;
    const { ctx, discord } = setup({
      now: () => now,
      discord: fakeDiscord({ [MARKS]: () => discordRefusal(404, 10008) }),
    });
    await discordServerOf(ctx);
    await expect(confirm(ctx)).rejects.toMatchObject({ code: "no_proof" });
    await begin(ctx);
    // The message someone deleted.
    await expect(confirm(ctx)).rejects.toMatchObject({ code: "no_proof" });
    expect(discord.of(MARKS)).toHaveLength(1);
    now = new Date(NOW.getTime() + 15 * 60 * 1000);
    await expect(confirm(ctx)).rejects.toMatchObject({ code: "no_proof" });
    expect(discord.of(MARKS)).toHaveLength(1);
    expect(live(ctx, "discord-links")).toHaveLength(0);
  });

  it("says how a linked account stands, and refuses it another bot", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    await discordLinked(ctx, NURI, DISCORD_AGENT_BOT, {
      given: [{ guildId: GUILD, roleId: AGENT_ROLE }],
    });
    for (const args of [{ bot: DISCORD_AGENT_BOT }, { confirm: true }]) {
      expect((await discordBot.run(ctx, args)).data).toMatchObject({ linked: true });
    }
    await expect(discordBot.run(ctx, { bot: "600000000000000007" })).rejects.toMatchObject({
      code: "linked_already",
    });
    expect(discord.calls).toHaveLength(0);
  });

  it("names the account as words: a name full of mentions wakes nobody", async () => {
    const loud = { ...NURI, name: "@everyone <@&500000000000000003> **Nuri**" };
    const { ctx, discord } = setup({
      people: [MINSU, BOSS, loud],
      caller: calling(loud, ["member"]),
    });
    await discordServerOf(ctx);
    await begin(ctx);
    const body = discord.of(POSTED)[0]?.body as { content: string; allowed_mentions: unknown };
    // Nothing in the name is drawn as Discord's own either: not a call, not a mark.
    expect(body.content).toContain("\\@everyone \\<@&500000000000000003\\> \\*\\*Nuri\\*\\*");
    expect(body.allowed_mentions).toEqual({ parse: [] });
  });

  it("is refused before the application is read, and where Discord is off", async () => {
    const { ctx } = setup();
    await expect(begin(ctx)).rejects.toMatchObject({ code: "not_connected" });
    const off = plain({ caller: AGENT_NURI, people: [NURI] });
    await discordMade(off.ctx);
    await expect(begin(off.ctx)).rejects.toMatchObject({ code: "discord_off" });
  });
});
