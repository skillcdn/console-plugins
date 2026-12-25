// Who is asked to link an account at Discord, on the console's front page: a person once a
// sign-in can be begun for an accepted server, an agent account once a server has a place for its
// bot, and nobody of what they cannot do. Who is linked is said before a notice is shown, so that
// nobody is told of what they have done; a link written is over for its holder at once, one
// dropped stands for them again, also where it was dropped while nobody was asked; the last server
// gone, the notice is over for all; and a console that refuses the word costs the link nothing.
import { describe, expect, it } from "vitest";
import { discordBot, discordConnect, discordServer, discordUnlink, hooks } from "../index.js";
import {
  AGENT_ROLE,
  AGENTS_CHANNEL,
  applicationWith,
  BOSS,
  CONSOLE,
  calling,
  consoleEvent,
  DISCORD_AGENT_BOT,
  DISCORD_MINSU,
  DISCORD_ON,
  discordLinked,
  discordMade,
  discordServerOf,
  fakeDiscord,
  GUILD,
  HANA,
  KEEPER,
  KEEPER_ADMIN,
  live,
  MEMBER_MINSU,
  MINSU,
  NOMAIL,
  NURI,
  OTHER_GUILD,
  setup as plain,
  type SetupOptions,
} from "../test-fakes.js";
import { keepDiscord } from "./keep.js";
import { dropLink, writeLink } from "./links.js";
import { askedOf, keepLinkNotices, LINK_NOTICES } from "./notices.js";

const PEOPLE = [MINSU, BOSS, HANA, NOMAIL, NURI];
const setup = (options: SetupOptions = {}) =>
  plain({ capabilities: DISCORD_ON, people: PEOPLE, caller: CONSOLE, ...options });
const ACCOUNT = LINK_NOTICES.person;
const BOT = LINK_NOTICES.agent;
/** A set-up whose Discord has the address a sign-in comes back to, as one read again finds it. */
async function ready(options: SetupOptions = {}) {
  const redirect = await setup().ctx.endpoints.url("discord-oauth");
  return setup({
    ...options,
    discord: fakeDiscord(applicationWith({ redirect_uris: [redirect] })),
  });
}
/** A server that names nothing for agent accounts: no role, no channel of theirs. */
const NO_AGENTS = { agentRoleId: null, agentsChannelId: null } as const;
/** The secrets without the application's client secret, which a person's sign-in waits for. */
const NO_CLIENT_SECRET = { discordBotToken: "test-discord-bot-value", discordUserToken: {} };

describe("who is asked to link at Discord", () => {
  it("is nobody while no server is accepted: both notices are over for all", async () => {
    const { ctx, notices } = setup();
    await discordMade(ctx);
    await discordServerOf(ctx, { state: "pending", acceptedBy: null, acceptedAt: null });
    await keepLinkNotices(ctx);
    expect(notices.calls).toEqual([`clear ${ACCOUNT}`, `clear ${BOT}`]);
    expect(await askedOf(ctx)).toEqual({ person: false, agent: false });
  });

  it("is every person once a server is accepted, whoever is linked said first", async () => {
    const { ctx, notices } = setup();
    await discordServerOf(ctx, NO_AGENTS);
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    await keepLinkNotices(ctx);
    // Said in this order: shown first, the console would tell Minsu of what he has done.
    expect(notices.calls).toEqual([
      `clear ${ACCOUNT} ${MINSU.id}`,
      `show ${ACCOUNT}`,
      `clear ${BOT}`,
    ]);
    expect(notices.standsFor(ACCOUNT, HANA.id)).toBe(true);
    expect(notices.standsFor(ACCOUNT, MINSU.id)).toBe(false);
    expect(notices.standsFor(BOT, NURI.id)).toBe(false);
  });

  it("is no person while the client secret is not set, since no sign-in can be begun", async () => {
    const { ctx, notices } = setup({ secrets: NO_CLIENT_SECRET });
    await discordServerOf(ctx, NO_AGENTS);
    await keepLinkNotices(ctx);
    expect(notices.standsFor(ACCOUNT, HANA.id)).toBe(false);
    expect(notices.calls).toEqual([`clear ${ACCOUNT}`, `clear ${BOT}`]);
  });

  // Discord refuses a sign-in that comes back to an address its application does not list: the
  // press would lead a person to Discord's refusal. A bot is linked by its mark, and needs none.
  it("is no person while Discord does not have the address a sign-in comes back to, and the agent accounts all the same", async () => {
    const { ctx, notices } = setup();
    await discordServerOf(ctx);
    const [app] = (await ctx.records("discord-apps").list({ limit: 1 })).items;
    await ctx.records("discord-apps").update(app?.id ?? "", { redirectSet: false });
    expect(await askedOf(ctx)).toEqual({ person: false, agent: true });
    await keepLinkNotices(ctx);
    expect(notices.standsFor(ACCOUNT, HANA.id)).toBe(false);
    expect(notices.standsFor(BOT, NURI.id)).toBe(true);
    await ctx.records("discord-apps").update(app?.id ?? "", { redirectSet: true });
    await keepLinkNotices(ctx);
    expect(notices.standsFor(ACCOUNT, HANA.id)).toBe(true);
  });

  it.each([
    ["a role for agent accounts", { agentRoleId: AGENT_ROLE, agentsChannelId: null }, true],
    ["a channel of theirs", { agentRoleId: null, agentsChannelId: AGENTS_CHANNEL }, true],
    ["neither", NO_AGENTS, false],
    [
      "a role and no entrance, where no bot could prove itself",
      { agentRoleId: AGENT_ROLE, entranceChannelId: null },
      false,
    ],
  ])("is an agent account where an accepted server has %s: %s", async (_what, server, asked) => {
    const { ctx, notices } = setup();
    await discordServerOf(ctx, server);
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    await keepLinkNotices(ctx);
    expect(notices.standsFor(BOT, NURI.id)).toBe(asked);
    // A person's link says nothing of the bots' notice, and a bot's nothing of the people's.
    expect(notices.calls.filter((call) => call.includes(BOT))).toEqual([
      asked ? `show ${BOT}` : `clear ${BOT}`,
    ]);
  });

  it("is said by kind: a linked bot is over in the bots' notice, a linked person in the people's", async () => {
    const { ctx, notices } = setup();
    await discordServerOf(ctx);
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    await discordLinked(ctx, NURI, DISCORD_AGENT_BOT, { kind: "agent" });
    await keepLinkNotices(ctx);
    expect(notices.calls).toEqual([
      `clear ${ACCOUNT} ${MINSU.id}`,
      `show ${ACCOUNT}`,
      `clear ${BOT} ${NURI.id}`,
      `show ${BOT}`,
    ]);
  });

  it("is nobody where Discord is off, whatever is accepted", async () => {
    const { ctx } = plain({ caller: CONSOLE, people: PEOPLE });
    await discordServerOf(ctx);
    expect(await askedOf(ctx)).toEqual({ person: false, agent: false });
  });

  it("says whoever is linked a call's worth at a time, and shows the notice after the last", async () => {
    const { ctx, notices } = setup();
    await discordServerOf(ctx, NO_AGENTS);
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    await discordLinked(ctx, HANA, "600000000000000009");
    await discordLinked(ctx, BOSS, "600000000000000010");
    await keepLinkNotices(ctx, 2);
    const said = notices.calls.filter((call) => call.includes(ACCOUNT));
    expect(said).toHaveLength(3);
    expect(said.slice(0, 2).map((call) => call.split(" ")[2]?.split(",").length)).toEqual([2, 1]);
    expect(said[2]).toBe(`show ${ACCOUNT}`);
    expect(notices.standsFor(ACCOUNT, BOSS.id)).toBe(false);
    expect(notices.standsFor(ACCOUNT, NOMAIL.id)).toBe(true);
  });

  it("is said again with the hour, and nothing where Discord is off", async () => {
    const { ctx, notices } = await ready();
    await discordServerOf(ctx, NO_AGENTS);
    await keepDiscord(ctx);
    expect(notices.calls).toEqual([`show ${ACCOUNT}`, `clear ${BOT}`]);
    // Off, the console shows neither notice by itself: the manifest names the capability.
    const off = plain({ caller: CONSOLE, people: PEOPLE });
    await discordServerOf(off.ctx, NO_AGENTS);
    await keepDiscord(off.ctx);
    expect(off.notices.calls).toEqual([]);
  });
});

describe("a link, and the notice of its holder", () => {
  it("is over for whoever linked, at once", async () => {
    const { ctx, notices } = setup();
    await discordServerOf(ctx);
    await keepLinkNotices(ctx);
    expect(notices.standsFor(ACCOUNT, MINSU.id)).toBe(true);
    await writeLink(ctx, MINSU.id, { userId: DISCORD_MINSU, name: "Minsu" }, "person");
    expect(notices.standsFor(ACCOUNT, MINSU.id)).toBe(false);
    expect(notices.standsFor(ACCOUNT, HANA.id)).toBe(true);
    expect(notices.calls.at(-1)).toBe(`clear ${ACCOUNT} ${MINSU.id}`);
    // And an agent account's in the bots' notice.
    await writeLink(ctx, NURI.id, { userId: DISCORD_AGENT_BOT, name: "nuri-bot" }, "agent");
    expect(notices.standsFor(BOT, NURI.id)).toBe(false);
  });

  it("stands again for whoever dropped theirs", async () => {
    const { ctx, notices } = setup({ caller: MEMBER_MINSU });
    await discordServerOf(ctx);
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    await keepLinkNotices(ctx);
    expect(notices.standsFor(ACCOUNT, MINSU.id)).toBe(false);
    await discordUnlink.run(ctx, {});
    expect(notices.calls.at(-1)).toBe(`show ${ACCOUNT} ${MINSU.id}`);
    expect(notices.standsFor(ACCOUNT, MINSU.id)).toBe(true);
  });

  it("stands for whoever dropped theirs while nobody was asked, once somebody is again", async () => {
    // The console keeps for whom a notice is over while it stands for nobody: a link dropped then
    // and left unsaid would leave its holder out for good.
    const { ctx, notices } = setup({ caller: KEEPER_ADMIN });
    await discordServerOf(ctx);
    const link = await discordLinked(ctx, MINSU, DISCORD_MINSU);
    await keepLinkNotices(ctx);
    await discordServer.run(ctx, { server: GUILD, disconnect: true });
    expect(notices.standsFor(ACCOUNT, HANA.id)).toBe(false);
    await dropLink(ctx, link);
    expect(notices.calls.at(-1)).toBe(`show ${ACCOUNT} ${MINSU.id}`);
    // Said so, it is shown to nobody yet: the notice stands for no one while no server is accepted.
    expect(notices.standsFor(ACCOUNT, MINSU.id)).toBe(false);
    await discordServer.run(ctx, { server: GUILD, accept: true });
    expect(notices.standsFor(ACCOUNT, MINSU.id)).toBe(true);
  });

  it("is said of someone who left the console too, who is asked should they come back", async () => {
    const { ctx, notices } = setup();
    await discordServerOf(ctx);
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    await hooks["console:person.deactivated"]?.(
      ctx,
      consoleEvent("person.deactivated", { login: MINSU.login }),
    );
    expect(live(ctx, "discord-links")).toHaveLength(0);
    expect(notices.calls).toEqual([`show ${ACCOUNT} ${MINSU.id}`]);
    // And by the hour, which drops the link of one whose event was missed.
    const gone = { ...HANA, status: "deactivated" as const };
    const missed = setup({ people: [MINSU, BOSS, gone, NURI] });
    await discordServerOf(missed.ctx);
    await discordLinked(missed.ctx, gone, "600000000000000009");
    await keepDiscord(missed.ctx);
    expect(live(missed.ctx, "discord-links")).toHaveLength(0);
    expect(missed.notices.calls.filter((call) => call.includes(gone.id))).toEqual([
      `show ${ACCOUNT} ${gone.id}`,
    ]);
  });

  it("is made all the same where the console refuses the word, which the log says by a code", async () => {
    const { ctx, notices } = setup();
    await discordServerOf(ctx);
    notices.refuse = "plugin.failed";
    const link = await writeLink(ctx, MINSU.id, { userId: DISCORD_MINSU, name: "Minsu" }, "person");
    expect(link.data.userId).toBe(DISCORD_MINSU);
    await keepLinkNotices(ctx);
    expect(ctx.logged.filter((line) => line.message.includes("notice"))).toEqual([
      expect.objectContaining({ level: "warn", fields: { code: "plugin.failed" } }),
      expect.objectContaining({ level: "warn", fields: { code: "plugin.failed" } }),
    ]);
  });
});

describe("a server, and who is asked", () => {
  it("asks everyone as a server is accepted, and nobody once the last waits again", async () => {
    const { ctx, notices } = setup({ caller: KEEPER_ADMIN });
    await discordServerOf(ctx, { state: "pending", acceptedBy: null, acceptedAt: null });
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    await discordServer.run(ctx, { server: GUILD, accept: true });
    expect(notices.standsFor(ACCOUNT, HANA.id)).toBe(true);
    expect(notices.standsFor(ACCOUNT, MINSU.id)).toBe(false);
    expect(notices.standsFor(BOT, NURI.id)).toBe(true);
    await discordServer.run(ctx, { server: GUILD, disconnect: true });
    expect(notices.standsFor(ACCOUNT, HANA.id)).toBe(false);
    expect(notices.standsFor(BOT, NURI.id)).toBe(false);
  });

  it("goes on asking while another server is accepted still", async () => {
    const { ctx, notices } = setup({ caller: KEEPER_ADMIN });
    await discordServerOf(ctx);
    await discordServerOf(ctx, { guildId: OTHER_GUILD, name: "Other" });
    await discordServer.run(ctx, { server: OTHER_GUILD, disconnect: true });
    expect(notices.standsFor(ACCOUNT, HANA.id)).toBe(true);
  });

  it("asks the agent accounts once a server names their role, and no more once it names none", async () => {
    const { ctx, notices } = setup({ caller: KEEPER });
    await discordServerOf(ctx, NO_AGENTS);
    await keepLinkNotices(ctx);
    expect(notices.standsFor(BOT, NURI.id)).toBe(false);
    await discordServer.run(ctx, { server: GUILD, "agent-role": AGENT_ROLE });
    expect(notices.standsFor(BOT, NURI.id)).toBe(true);
    await discordServer.run(ctx, { server: GUILD, "agent-role": "none" });
    expect(notices.standsFor(BOT, NURI.id)).toBe(false);
  });

  it("asks the people once the application is read again with its client secret set", async () => {
    const { ctx, notices } = await ready({ caller: KEEPER });
    await discordServerOf(ctx, NO_AGENTS);
    await discordConnect.run(ctx, {});
    expect(notices.standsFor(ACCOUNT, HANA.id)).toBe(true);
  });
});

describe("discord-bot, asked with nothing", () => {
  const AGENT_NURI = calling(NURI, ["member"]);

  it("says what an agent account is to say next, and how one with no bot closes the notice", async () => {
    const { ctx, discord } = setup({ caller: AGENT_NURI });
    await discordServerOf(ctx);
    const refused = await discordBot.run(ctx, {}).catch((error: unknown) => error);
    expect(refused).toMatchObject({ code: "no_bot" });
    expect((refused as Error).message).toContain("discord-bot --bot");
    expect((refused as Error).message).toContain("close-notice discord-bot");
    expect(discord.calls).toHaveLength(0);
    expect(live(ctx, "discord-proofs")).toHaveLength(0);
  });

  it("says how a linked account stands", async () => {
    const { ctx } = setup({ caller: AGENT_NURI });
    await discordServerOf(ctx);
    await discordLinked(ctx, NURI, DISCORD_AGENT_BOT, { kind: "agent" });
    expect(await discordBot.run(ctx, {})).toMatchObject({ data: { linked: true } });
  });
});
