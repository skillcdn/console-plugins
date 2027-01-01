// A member erased (`console:person.erased`): what is kept of them goes for good, first what asks
// nothing of Discord, so that a Discord that does not answer keeps none of it, then the roles their
// link gave, and the link only once they are back. Nobody else's is touched. And every hour, with
// the job `keep`, the same for whoever the console no longer has, for an event that failed or never
// came: only on the console's own word that nobody is there.
import { type PluginContext, PluginRefusal } from "@skillcdn/console/plugin";
import type { TestContext } from "@skillcdn/console/plugin/testing";
import { describe, expect, it } from "vitest";
import { forgetGone } from "./erased.js";
import { hooks, keep } from "./index.js";
import {
  BOSS,
  CONSOLE,
  connected,
  consoleEvent,
  DISCORD_MINSU,
  DISCORD_ON,
  discordLinked,
  discordRefusal,
  discordServerOf,
  ENTRANCE,
  type FakePerson,
  fakeDiscord,
  GUILD,
  HANA,
  linked,
  live,
  MEMBER_ROLE,
  MINSU,
  NOW,
  NURI,
  setup as plain,
  type SetupOptions,
  TEAM,
  threaded,
} from "./test-fakes.js";

const erased = hooks["console:person.erased"];
const ROLE_TAKEN = "DELETE /guilds/:id/members/:id/roles/:id";
const MESSAGE_DOWN = "DELETE /channels/:id/messages/:id";
const DISCORD_HANA = "600000000000000009";
const SLACK_MINSU = "U0MINSU01";
const SLACK_HANA = "U0HANA001";
const DAY_MS = 24 * 60 * 60 * 1000;
/** Ids the console answers nobody for, of members something is still kept of. */
const GONE = "0199a000-0000-7000-8000-000000000991";
const GONE_TOO = "0199a000-0000-7000-8000-000000000992";

/** The console after the erasure: Minsu is found by no read. */
const AFTER = [BOSS, HANA, NURI];
const setup = (options: SetupOptions = {}) =>
  plain({ capabilities: DISCORD_ON, people: AFTER, caller: CONSOLE, ...options });

const event = (person: FakePerson = MINSU) =>
  consoleEvent("person.erased", { personId: person.id });

/** Everything the messenger keeps of one person, in Slack and at Discord. */
async function keptOf(ctx: TestContext, person: FakePerson, slack: string, discord: string) {
  const own = { personId: person.id };
  await linked(ctx, person, slack);
  await ctx
    .records("preferences")
    .create({ ...own, off: [], cadence: "daily", at: "09:00", sentOn: null });
  await ctx.records("waiting").create({
    ...own,
    kind: "assigned",
    text: "A task is yours.",
    url: null,
    at: NOW.toISOString(),
  });
  await ctx.records("asked").create({
    ...own,
    decisionId: `decision-of-${person.login}`,
    teamId: TEAM,
    channelId: "D0DIRECT1",
    ts: "1794186000.000100",
    shown: [],
  });
  await ctx.records("discord-asked").create({
    ...own,
    decisionId: `decision-of-${person.login}`,
    userId: discord,
    channelId: "700000000000000001",
    messageId: "700000000000000002",
    shown: [],
  });
  await ctx.records("discord-states").create({
    ...own,
    digest: "a".repeat(64),
    verifier: "v".repeat(43),
    until: NOW.toISOString(),
  });
  await ctx.records("discord-posts").create({
    plugin: "hr",
    thing: `request-of-${person.login}`,
    routeId: "route-1",
    channelId: "700000000000000003",
    messageId: "700000000000000004",
    userId: discord,
    language: "en",
  });
  return discordLinked(ctx, person, discord, { given: [{ guildId: GUILD, roleId: MEMBER_ROLE }] });
}

/** The collections that hold something under a person's id or their account's. */
const THEIRS = [
  "links",
  "preferences",
  "waiting",
  "asked",
  "discord-asked",
  "discord-states",
  "discord-posts",
  "discord-links",
] as const;

/** Whether anything kept still names a person, by their id or an account of theirs. */
const names = (ctx: TestContext, ...ids: readonly string[]): string[] =>
  [...THEIRS, "threads", "discord-proofs"].filter((collection) =>
    ids.some((id) => JSON.stringify(ctx.all(collection)).includes(id)),
  );

/** A console that answers the reads of people as given, and everything else as it does. */
function reading(ctx: TestContext, people: Partial<PluginContext["console"]["people"]>) {
  return Object.create(ctx, {
    console: { value: { ...ctx.console, people: { ...ctx.console.people, ...people } } },
  }) as TestContext;
}

describe("a member who was erased", () => {
  it("has everything kept of them removed for good, in Slack and at Discord, and nobody else's", async () => {
    const { ctx, discord, accounts, notices } = setup();
    await connected(ctx);
    await discordServerOf(ctx);
    await keptOf(ctx, MINSU, SLACK_MINSU, DISCORD_MINSU);
    await keptOf(ctx, HANA, SLACK_HANA, DISCORD_HANA);
    await erased?.(ctx, event());
    expect(names(ctx, MINSU.id, SLACK_MINSU, DISCORD_MINSU)).toEqual([]);
    for (const collection of THEIRS) {
      expect(ctx.all(collection), collection).toHaveLength(1);
    }
    expect(names(ctx, HANA.id)).toHaveLength(THEIRS.length - 1);
    // The role their link gave is taken back, and nothing is said to a console that has them no more.
    expect(discord.of(ROLE_TAKEN).map((call) => call.path)).toEqual([
      `/guilds/${GUILD}/members/${DISCORD_MINSU}/roles/${MEMBER_ROLE}`,
    ]);
    expect(accounts.calls).toEqual([]);
    expect(notices.calls).toEqual([]);
  });

  it("removes what was put away too: a link dropped when they left, its role asked of once more", async () => {
    const { ctx, discord } = setup();
    await connected(ctx);
    await discordServerOf(ctx);
    await linked(ctx, MINSU, SLACK_MINSU);
    // Linked, dropped, and linked and dropped again: two links put away that gave the same role.
    for (const linkedAt of ["2026-10-01T00:00:00.000Z", "2026-10-02T00:00:00.000Z"]) {
      const link = await discordLinked(ctx, MINSU, DISCORD_MINSU, {
        given: [{ guildId: GUILD, roleId: MEMBER_ROLE }],
        linkedAt,
      });
      await ctx.records("discord-links").archive(link.id);
    }
    await ctx.records("links").archive(ctx.all("links")[0]?.id ?? "");
    await erased?.(ctx, event());
    expect(ctx.all("links")).toEqual([]);
    expect(ctx.all("discord-links")).toEqual([]);
    // A link is put away whatever Discord answered for its roles, so each is asked of again, once.
    expect(discord.of(ROLE_TAKEN).map((call) => call.path)).toEqual([
      `/guilds/${GUILD}/members/${DISCORD_MINSU}/roles/${MEMBER_ROLE}`,
    ]);
  });

  it("keeps the role of a link put away to take back, where Discord refused it then and refuses it still", async () => {
    const discord = fakeDiscord({ [ROLE_TAKEN]: () => discordRefusal(403, 50013) });
    const { ctx } = setup({ discord });
    await discordServerOf(ctx);
    const link = await discordLinked(ctx, MINSU, DISCORD_MINSU, {
      given: [{ guildId: GUILD, roleId: MEMBER_ROLE }],
    });
    await ctx.records("discord-links").archive(link.id);
    await erased?.(ctx, event());
    // The link itself is gone; what is left of it names nobody and is tried again with the hour.
    expect(ctx.all("discord-links").map((one) => one.id)).not.toContain(link.id);
    expect(ctx.all("discord-links").map((one) => one.data)).toEqual([
      expect.objectContaining({ name: "", given: [{ guildId: GUILD, roleId: MEMBER_ROLE }] }),
    ]);
    expect(JSON.stringify(ctx.all("discord-links"))).not.toContain("Kim Minsu");
  });

  it("takes their Slack account off the conversations it was in, theirs and other people's", async () => {
    const { ctx } = setup();
    await connected(ctx);
    await linked(ctx, MINSU, SLACK_MINSU);
    await linked(ctx, HANA, SLACK_HANA);
    await threaded(ctx, { members: [SLACK_MINSU, SLACK_HANA] });
    await threaded(ctx, {
      thing: "0199a000-0000-7000-8000-0000000000bb",
      personId: HANA.id,
      members: [SLACK_HANA, SLACK_MINSU],
    });
    await threaded(ctx, {
      thing: "0199a000-0000-7000-8000-0000000000cc",
      personId: HANA.id,
      members: [SLACK_HANA],
    });
    await erased?.(ctx, event());
    expect(ctx.all("threads").map((thread) => thread.data.members)).toEqual([
      [SLACK_HANA],
      [SLACK_HANA],
      [SLACK_HANA],
    ]);
    // The one that never held it is not written again.
    expect(ctx.all("threads").map((thread) => thread.version)).toEqual([2, 2, 1]);
  });

  it("takes a bot's proof still open down at Discord, and forgets it", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    await ctx.records("discord-proofs").create({
      personId: NURI.id,
      botId: "600000000000000002",
      guildId: GUILD,
      channelId: ENTRANCE,
      messageId: "700000000000000005",
      until: NOW.toISOString(),
    });
    await erased?.(ctx, event(NURI));
    expect(discord.of(MESSAGE_DOWN).map((call) => call.path)).toEqual([
      `/channels/${ENTRANCE}/messages/700000000000000005`,
    ]);
    expect(ctx.all("discord-proofs")).toEqual([]);
  });

  it("keeps nothing but the roles to take back where Discord does not answer, and ends as failed for another try", async () => {
    const discord = fakeDiscord({
      [ROLE_TAKEN]: () => {
        throw new PluginRefusal("plugin.timeout", "the call took too long");
      },
    });
    const { ctx } = setup({ discord });
    await connected(ctx);
    await discordServerOf(ctx);
    await keptOf(ctx, MINSU, SLACK_MINSU, DISCORD_MINSU);
    await expect(erased?.(ctx, event())).rejects.toMatchObject({ code: "plugin.timeout" });
    // Everything that asks nothing of Discord is gone all the same.
    expect(names(ctx, MINSU.id, SLACK_MINSU)).toEqual(["discord-links"]);
    // What stays is put away and names nobody: their id, the account's and the role.
    expect(live(ctx, "discord-links")).toEqual([]);
    expect(ctx.all("discord-links").map((link) => link.data)).toEqual([
      expect.objectContaining({
        personId: MINSU.id,
        userId: DISCORD_MINSU,
        name: "",
        given: [{ guildId: GUILD, roleId: MEMBER_ROLE }],
      }),
    ]);
    expect(JSON.stringify(ctx.all("discord-links"))).not.toContain("Kim Minsu");
  });

  it("is done on the try that finds Discord answering again, with the role taken once", async () => {
    let answers = false;
    const discord = fakeDiscord({
      [ROLE_TAKEN]: () => {
        if (!answers) {
          throw new PluginRefusal("plugin.timeout", "the call took too long");
        }
        return { status: 204 };
      },
    });
    const { ctx } = setup({ discord });
    await discordServerOf(ctx);
    await keptOf(ctx, MINSU, SLACK_MINSU, DISCORD_MINSU);
    await expect(erased?.(ctx, event())).rejects.toBeDefined();
    answers = true;
    await erased?.(ctx, event());
    expect(names(ctx, MINSU.id, DISCORD_MINSU)).toEqual([]);
    expect(discord.of(ROLE_TAKEN)).toHaveLength(2);
  });

  it("keeps the role to take back where Discord refuses it, says so in the log without naming anyone, and ends as done", async () => {
    const discord = fakeDiscord({ [ROLE_TAKEN]: () => discordRefusal(403, 50013) });
    const { ctx } = setup({ discord });
    await discordServerOf(ctx);
    await keptOf(ctx, MINSU, SLACK_MINSU, DISCORD_MINSU);
    await erased?.(ctx, event());
    expect(names(ctx, MINSU.id, SLACK_MINSU)).toEqual(["discord-links"]);
    expect(live(ctx, "discord-links")).toEqual([]);
    const logged = JSON.stringify(ctx.logged);
    expect(logged).toContain(
      "a role is still to take back at Discord from an account linked no more",
    );
    expect(logged).not.toContain(MINSU.id);
    expect(logged).not.toContain(DISCORD_MINSU);
  });

  it("removes their link with nothing asked where Discord is off, whose roles are the server's to clear", async () => {
    const { ctx, discord } = plain({ people: AFTER, caller: CONSOLE });
    await connected(ctx);
    await discordServerOf(ctx);
    await keptOf(ctx, MINSU, SLACK_MINSU, DISCORD_MINSU);
    await erased?.(ctx, event());
    expect(names(ctx, MINSU.id, SLACK_MINSU, DISCORD_MINSU)).toEqual([]);
    expect(discord.calls).toEqual([]);
    expect(ctx.logged.map((line) => line.message)).toContain(
      "the roles of an account linked no more were not taken back: Discord is off",
    );
  });

  it("leaves the roles, and what was posted, where the account is another member's by now", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    const old = await discordLinked(ctx, MINSU, DISCORD_MINSU, {
      name: "",
      given: [{ guildId: GUILD, roleId: MEMBER_ROLE }],
    });
    await ctx.records("discord-links").archive(old.id);
    await keptOf(ctx, HANA, SLACK_HANA, DISCORD_MINSU);
    await erased?.(ctx, event());
    expect(discord.of(ROLE_TAKEN)).toEqual([]);
    expect(ctx.all("discord-links").map((link) => link.data.personId)).toEqual([HANA.id]);
    expect(ctx.all("discord-posts")).toHaveLength(1);
  });

  it("changes nothing when it is told twice, or of a record gone meanwhile", async () => {
    const { ctx, discord } = setup();
    await connected(ctx);
    await discordServerOf(ctx);
    await keptOf(ctx, MINSU, SLACK_MINSU, DISCORD_MINSU);
    await keptOf(ctx, HANA, SLACK_HANA, DISCORD_HANA);
    const told = event();
    await erased?.(ctx, told);
    await erased?.(ctx, { ...told, attempt: 2 });
    expect(discord.of(ROLE_TAKEN)).toHaveLength(1);
    expect(names(ctx, HANA.id)).toHaveLength(THEIRS.length - 1);
    // A record the hour's retention removed between the read and the removal is none the worse.
    await ctx
      .records("preferences")
      .create({ personId: MINSU.id, off: [], cadence: "daily", at: "09:00", sentOn: null });
    const racing = Object.create(ctx, {
      records: {
        value: (collection: never) => {
          const records = ctx.records(collection);
          return Object.create(records, {
            remove: {
              value: async (id: string) => {
                await records.remove(id);
                throw new PluginRefusal("plugin.not_found", `no record ${id}`);
              },
            },
          });
        },
      },
    }) as TestContext;
    await erased?.(racing, event());
    expect(names(ctx, MINSU.id)).toEqual([]);
  });

  it("fails, for another try, where a removal is refused for any other reason", async () => {
    const { ctx } = setup();
    await keptOf(ctx, MINSU, SLACK_MINSU, DISCORD_MINSU);
    const refusing = Object.create(ctx, {
      records: {
        value: (collection: never) =>
          Object.create(ctx.records(collection), {
            remove: {
              value: async () => {
                throw new PluginRefusal("plugin.failed", "the database did not answer");
              },
            },
          }),
      },
    }) as TestContext;
    await expect(erased?.(refusing, event())).rejects.toMatchObject({ code: "plugin.failed" });
  });

  it.each([
    ["nothing", undefined],
    ["no id", {}],
    ["an id that is no word", { personId: 4 }],
    ["an empty id", { personId: "" }],
    ["an id longer than any of the console's", { personId: "x".repeat(65) }],
  ])("touches nothing for an event of %s", async (_what, data) => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    await keptOf(ctx, HANA, SLACK_HANA, DISCORD_HANA);
    await erased?.(ctx, consoleEvent("person.erased", data as never));
    expect(names(ctx, HANA.id)).toHaveLength(THEIRS.length - 1);
    expect(discord.calls).toEqual([]);
  });
});

describe("whoever the console no longer has, every hour", () => {
  it("is forgotten where their event failed or never came, with the job keep", async () => {
    const { ctx, discord } = setup();
    await connected(ctx);
    await discordServerOf(ctx);
    await keptOf(ctx, MINSU, SLACK_MINSU, DISCORD_MINSU);
    await keptOf(ctx, HANA, SLACK_HANA, DISCORD_HANA);
    await keep.run?.(ctx);
    expect(names(ctx, MINSU.id, SLACK_MINSU, DISCORD_MINSU)).toEqual([]);
    expect(names(ctx, HANA.id)).toHaveLength(THEIRS.length - 1);
    expect(discord.of(ROLE_TAKEN).map((call) => call.path)).toEqual([
      `/guilds/${GUILD}/members/${DISCORD_MINSU}/roles/${MEMBER_ROLE}`,
    ]);
  });

  it("is found by a message that asked them a decision, which a version before left behind", async () => {
    const { ctx } = setup();
    const own = { personId: MINSU.id, decisionId: "decision-1", shown: [] };
    await ctx
      .records("asked")
      .create({ ...own, teamId: TEAM, channelId: "D0DIRECT1", ts: "1794186000.000100" });
    await ctx.records("discord-asked").create({
      ...own,
      userId: DISCORD_MINSU,
      channelId: "700000000000000001",
      messageId: "700000000000000002",
    });
    await forgetGone(ctx);
    expect(ctx.all("asked")).toEqual([]);
    expect(ctx.all("discord-asked")).toEqual([]);
  });

  it("is found by a link put away, by what they chose alone, and by a role still to take back", async () => {
    const { ctx, discord } = setup();
    await connected(ctx);
    await discordServerOf(ctx);
    await linked(ctx, MINSU, SLACK_MINSU);
    await ctx.records("links").archive(ctx.all("links")[0]?.id ?? "");
    await ctx
      .records("preferences")
      .create({ personId: GONE, off: [], cadence: "now", at: "09:00", sentOn: null });
    const role = await discordLinked(ctx, { ...MINSU, id: GONE_TOO }, DISCORD_HANA, {
      name: "",
      given: [{ guildId: GUILD, roleId: MEMBER_ROLE }],
    });
    await ctx.records("discord-links").archive(role.id);
    await forgetGone(ctx);
    expect(ctx.all("links")).toEqual([]);
    expect(ctx.all("preferences")).toEqual([]);
    expect(ctx.all("discord-links")).toEqual([]);
    expect(discord.of(ROLE_TAKEN)).toHaveLength(1);
  });

  it("keeps whoever left and was not erased, whom the console still answers", async () => {
    const { ctx } = setup({ people: [...AFTER, { ...MINSU, status: "deactivated" }] });
    await connected(ctx);
    await linked(ctx, MINSU, SLACK_MINSU);
    await ctx
      .records("preferences")
      .create({ personId: MINSU.id, off: [], cadence: "now", at: "09:00", sentOn: null });
    await forgetGone(ctx);
    expect(ctx.all("links")).toHaveLength(1);
    expect(ctx.all("preferences")).toHaveLength(1);
  });

  it("keeps whoever the list left out and the console answers when asked for alone", async () => {
    const { ctx } = setup({ people: [...AFTER, MINSU] });
    await connected(ctx);
    await linked(ctx, MINSU, SLACK_MINSU);
    // A list that is bounded, and so says nothing of who is not in it.
    await forgetGone(reading(ctx, { list: async () => [] }));
    expect(ctx.all("links")).toHaveLength(1);
  });

  it("removes nothing where the console cannot be read: no answer is not the answer that nobody is there", async () => {
    const { ctx } = setup();
    await connected(ctx);
    await linked(ctx, MINSU, SLACK_MINSU);
    const failing = () => Promise.reject(new PluginRefusal("plugin.failed", "no answer"));
    await expect(forgetGone(reading(ctx, { get: failing }))).rejects.toMatchObject({
      code: "plugin.failed",
    });
    await expect(forgetGone(reading(ctx, { list: failing }))).rejects.toMatchObject({
      code: "plugin.failed",
    });
    expect(ctx.all("links")).toHaveLength(1);
    // The job goes on to the rest of its hour, and says in the log that this was left.
    await keep.run?.(reading(ctx, { get: failing }));
    expect(ctx.all("links")).toHaveLength(1);
    expect(ctx.logged.map((line) => line.message)).toContain(
      "what is kept of members the console no longer has was not all removed",
    );
  });

  it("removes nothing where the console's list names nobody, whatever it answers of each", async () => {
    const { ctx } = setup();
    await connected(ctx);
    await linked(ctx, MINSU, SLACK_MINSU);
    await forgetGone(reading(ctx, { list: async () => [], get: async () => null }));
    expect(ctx.all("links")).toHaveLength(1);
  });

  it("goes on to the others where Discord does not answer for one, and ends as failed", async () => {
    const discord = fakeDiscord({
      [ROLE_TAKEN]: () => {
        throw new PluginRefusal("plugin.timeout", "the call took too long");
      },
    });
    const { ctx } = setup({ discord });
    await connected(ctx);
    await discordServerOf(ctx);
    // Minsu, whose role Discord does not answer for, stands before the other in every hour.
    await keptOf(ctx, MINSU, SLACK_MINSU, DISCORD_MINSU);
    await linked(ctx, { ...MINSU, id: GONE }, SLACK_HANA);
    await ctx
      .records("preferences")
      .create({ personId: GONE, off: [], cadence: "daily", at: "09:00", sentOn: null });
    for (const hour of [0, 1, 2]) {
      const at = new Date(NOW.getTime() + hour * 60 * 60 * 1000);
      await expect(
        forgetGone(Object.create(ctx, { now: { value: () => at } }) as TestContext),
      ).rejects.toMatchObject({ code: "plugin.timeout" });
      expect(names(ctx, GONE)).toEqual([]);
    }
    expect(names(ctx, MINSU.id)).toEqual(["discord-links"]);
  });

  it("asks of a bounded number each hour, and of the others in the hours that follow", async () => {
    const { ctx } = setup();
    await connected(ctx);
    const gone = Array.from({ length: 45 }, (_, index) => ({
      ...MINSU,
      id: `0199a000-0000-7000-8000-0000000009${String(index).padStart(2, "0")}`,
    }));
    for (const [index, person] of gone.entries()) {
      await linked(ctx, person, `U0GONE${String(index).padStart(3, "0")}`);
    }
    const asked: string[] = [];
    const counting = (at: Date) =>
      Object.create(
        reading(ctx, {
          get: async (id) => {
            asked.push(id);
            return null;
          },
        }),
        { now: { value: () => at } },
      ) as TestContext;
    await forgetGone(counting(NOW));
    expect(asked).toHaveLength(20);
    expect(ctx.all("links")).toHaveLength(25);
    await forgetGone(counting(new Date(NOW.getTime() + 60 * 60 * 1000)));
    await forgetGone(counting(new Date(NOW.getTime() + 2 * 60 * 60 * 1000)));
    expect(ctx.all("links")).toEqual([]);
  });

  it("gives a role up that Discord has refused to take back for a month, and forgets the account", async () => {
    const discord = fakeDiscord({ [ROLE_TAKEN]: () => discordRefusal(403, 50013) });
    const { ctx } = setup({ discord });
    await discordServerOf(ctx);
    await keptOf(ctx, MINSU, SLACK_MINSU, DISCORD_MINSU);
    await erased?.(ctx, event());
    const later = (days: number) =>
      Object.create(ctx, {
        now: { value: () => new Date(NOW.getTime() + days * DAY_MS) },
      }) as TestContext;
    await forgetGone(later(29));
    expect(ctx.all("discord-links")).toHaveLength(1);
    await forgetGone(later(31));
    expect(ctx.all("discord-links")).toEqual([]);
    expect(ctx.logged.map((line) => line.message)).toContain(
      "a role stays at Discord with an account linked no more: it was refused for a month",
    );
  });
});
