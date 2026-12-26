// The channels of a Discord server: a route written against the channel as Discord has it, where a
// channel that everyone in the server reads is refused until whoever writes the route says they
// may; the lists a page chooses from; and approved leave told there from HR's events, once each,
// its person mentioned and rung alone, by HR's own settings of what colleagues read, and struck
// through once it is cancelled. Every way it could reach someone who may not read it is tried.
import { type PluginHookEvent, PluginRefusal } from "@skillcdn/console/plugin";
import type { TestContext } from "@skillcdn/console/plugin/testing";
import { describe, expect, it } from "vitest";
import type { ChannelView, RouteView, StatusReport } from "../../shared/contracts.js";
import { channels, onLeaveEvent, route, routesQuery, status, unroute } from "../index.js";
import {
  brief,
  CONSOLE,
  connected,
  DISCORD_BOT,
  DISCORD_MINSU,
  DISCORD_ON,
  type DiscordCall,
  type DiscordReply,
  discordLinked,
  discordMade,
  discordRefusal,
  discordServerOf,
  ENTRANCE,
  type FakeDiscord,
  fakeDiscord,
  fakeHr,
  fakeSlack,
  GUILD,
  JIHYE,
  KEEPER,
  KEEPER_KO,
  linked,
  live,
  MINSU,
  NEWS_CHANNEL,
  NOW,
  OTHER_GUILD,
  setup as plain,
  routed,
  SECRET_CHANNEL,
  type SetupOptions,
  STRANGER,
  TEAM,
  TEAM_CHANNEL,
  VOICE_CHANNEL,
} from "../test-fakes.js";

const POSTED = "POST /channels/:id/messages";
const EDITED = "PATCH /channels/:id/messages/:id";
const CHANNEL = "GET /channels/:id";
const MEMBER_OF = "GET /guilds/:id/members/:id";
const REQUEST = "0199c000-0000-7000-8000-0000000000a1";
const WITH_HR = [...DISCORD_ON, "plugins:hr"];

type Given = Readonly<Record<string, (call: DiscordCall) => DiscordReply>>;
const withTeam = (given: Given = {}) => fakeDiscord(given, { team: true });
const setup = (options: SetupOptions = {}) =>
  plain({ capabilities: WITH_HR, caller: KEEPER, discord: withTeam(), ...options });

describe("a route to a channel at Discord", () => {
  it("is kept with its server, under the app's name, in the caller's language unless said", async () => {
    const { ctx } = setup({ caller: KEEPER_KO });
    await discordServerOf(ctx);
    const saved = await route.run(ctx, { channel: TEAM_CHANNEL });
    expect(saved.text).toContain("#team");
    expect(saved.data).toMatchObject({
      messenger: "discord",
      teamId: GUILD,
      teamName: "Acme",
      connected: true,
      channelName: "team",
      as: "app",
      open: false,
    });
    expect(ctx.all("discord-routes").map((record) => record.data)).toEqual([
      {
        kind: "hr:leave-approved",
        guildId: GUILD,
        channelId: TEAM_CHANNEL,
        channelName: "team",
        language: "ko",
        open: false,
      },
    ]);
    expect(ctx.all("routes")).toHaveLength(0);
  });

  it("to a channel everyone in the server reads is written only once it is said they may", async () => {
    const { ctx } = setup();
    await discordServerOf(ctx);
    await expect(route.run(ctx, { channel: ENTRANCE })).rejects.toMatchObject({
      code: "open_channel",
      message: expect.stringContaining("--open"),
    });
    expect(ctx.all("discord-routes")).toHaveLength(0);
    const saved = await route.run(ctx, { channel: ENTRANCE, open: true, language: "en" });
    expect(saved.data).toMatchObject({ channelName: "general", open: true });
    // Said again without it, it is refused and stands as it was.
    await expect(route.run(ctx, { channel: ENTRANCE })).rejects.toMatchObject({
      code: "open_channel",
    });
    expect(live(ctx, "discord-routes")).toHaveLength(1);
  });

  it("is one for a kind and a channel, changed in place", async () => {
    const { ctx } = setup();
    await discordServerOf(ctx);
    await route.run(ctx, { channel: TEAM_CHANNEL, language: "ko" });
    await route.run(ctx, { channel: TEAM_CHANNEL, language: "en", as: "app" });
    expect(ctx.all("discord-routes").map((record) => record.data.language)).toEqual(["en"]);
  });

  it("is refused of a channel the bot does not see or write in, one of another kind, and one gone", async () => {
    // The bot's role writes nowhere everyone may not: `news` lets nobody.
    const { ctx } = setup({
      discord: withTeam({
        [CHANNEL]: ({ ids: [id] }) =>
          id === TEAM_CHANNEL
            ? discordRefusal(404, 10003)
            : id === SECRET_CHANNEL
              ? discordRefusal(403, 50001)
              : {
                  body: {
                    id,
                    type: id === VOICE_CHANNEL ? 2 : 0,
                    name: "news",
                    guild_id: GUILD,
                    permission_overwrites: [{ id: GUILD, type: 0, allow: "0", deny: "2048" }],
                  },
                },
      }),
    });
    await discordServerOf(ctx);
    for (const channel of [TEAM_CHANNEL, SECRET_CHANNEL, VOICE_CHANNEL]) {
      await expect(route.run(ctx, { channel, open: true })).rejects.toMatchObject({
        code: "unknown_channel",
      });
    }
    await expect(route.run(ctx, { channel: NEWS_CHANNEL, open: true })).rejects.toMatchObject({
      code: "channel_silent",
    });
    expect(ctx.all("discord-routes")).toHaveLength(0);
  });

  it("is refused of a direct message and of a server nobody accepted, or another than the one named", async () => {
    const dm = setup({
      discord: withTeam({ [CHANNEL]: ({ ids: [id] }) => ({ body: { id, type: 1 } }) }),
    });
    await discordServerOf(dm.ctx);
    await expect(route.run(dm.ctx, { channel: TEAM_CHANNEL })).rejects.toMatchObject({
      code: "unknown_channel",
    });
    const { ctx } = setup();
    const server = await discordServerOf(ctx, { state: "pending" });
    await expect(route.run(ctx, { channel: TEAM_CHANNEL })).rejects.toMatchObject({
      code: "not_accepted",
    });
    await ctx.records("discord-servers").update(server.id, { state: "removed" });
    await expect(route.run(ctx, { channel: TEAM_CHANNEL })).rejects.toMatchObject({
      code: "unknown_server",
    });
    await ctx.records("discord-servers").update(server.id, { state: "connected" });
    await expect(
      route.run(ctx, { channel: TEAM_CHANNEL, workspace: OTHER_GUILD }),
    ).rejects.toMatchObject({ code: "unknown_channel" });
    expect(ctx.all("discord-routes")).toHaveLength(0);
  });

  it("is refused in the person's name, with Discord off, and to whoever does not hold the role", async () => {
    const { ctx } = setup();
    await discordServerOf(ctx);
    await expect(route.run(ctx, { channel: TEAM_CHANNEL, as: "person" })).rejects.toMatchObject({
      code: "app_only",
    });
    const off = setup({ capabilities: WITH_HR.filter((one) => one !== "outbound:discord.com") });
    await discordServerOf(off.ctx);
    await expect(route.run(off.ctx, { channel: TEAM_CHANNEL })).rejects.toMatchObject({
      code: "discord_off",
    });
    expect(off.discord.calls).toHaveLength(0);
    const other = setup({ caller: STRANGER });
    await discordServerOf(other.ctx);
    await expect(route.run(other.ctx, { channel: TEAM_CHANNEL })).rejects.toMatchObject({
      code: "forbidden",
    });
    await expect(channels.run(other.ctx, { workspace: GUILD })).rejects.toMatchObject({
      code: "forbidden",
    });
  });

  it("is listed beside Slack's, said not connected once its server is not, and taken away by its id", async () => {
    const { ctx } = setup();
    await connected(ctx);
    await routed(ctx);
    const server = await discordServerOf(ctx);
    const saved = (await route.run(ctx, { channel: TEAM_CHANNEL })).data as RouteView;
    expect(((await routesQuery.run(ctx, {})) as RouteView[]).map((one) => one.messenger)).toEqual([
      "slack",
      "discord",
    ]);
    expect(((await status.run(ctx, {})) as StatusReport).routes).toBe(2);
    await ctx.records("discord-servers").update(server.id, { state: "pending" });
    const views = (await routesQuery.run(ctx, {})) as RouteView[];
    expect(views[1]).toMatchObject({ connected: false, teamId: GUILD, teamName: null });
    await unroute.run(ctx, { id: saved.id });
    expect(live(ctx, "discord-routes")).toHaveLength(0);
    expect(live(ctx, "routes")).toHaveLength(1);
    await expect(unroute.run(ctx, { id: saved.id })).rejects.toMatchObject({
      code: "unknown_route",
    });
  });
});

describe("the channels of a server", () => {
  it("are those the bot writes in, each by its category and whether everyone reads it", async () => {
    const { ctx } = setup();
    await discordServerOf(ctx);
    const found = (await channels.run(ctx, { workspace: GUILD })) as ChannelView[];
    expect(found).toEqual([
      { id: ENTRANCE, name: "general", private: false, member: true, category: null },
      { id: TEAM_CHANNEL, name: "team", private: true, member: true, category: "Work" },
    ]);
    expect(await channels.run(ctx, { workspace: GUILD, search: "TEA" })).toHaveLength(1);
  });

  it("are the one server's where Slack is connected nowhere, and never the agents' own", async () => {
    const { ctx } = setup();
    await discordServerOf(ctx, { agentsChannelId: TEAM_CHANNEL });
    const only = (await channels.run(ctx, {})) as ChannelView[];
    expect(only.map((one) => one.name)).toEqual(["general"]);
    // What no list offers, the command does not take by its id either.
    await expect(route.run(ctx, { channel: TEAM_CHANNEL })).rejects.toMatchObject({
      code: "agents_channel",
    });
    expect(ctx.all("discord-routes")).toHaveLength(0);
    // With two, the server is to be named; with Slack connected, a workspace is meant.
    await discordServerOf(ctx, { guildId: OTHER_GUILD });
    await expect(channels.run(ctx, {})).rejects.toMatchObject({ code: "not_connected" });
  });

  it("are refused of a server that waits, and of one the bot is not in", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx, { state: "pending" });
    await expect(channels.run(ctx, { workspace: GUILD })).rejects.toMatchObject({
      code: "not_accepted",
    });
    await expect(channels.run(ctx, { workspace: OTHER_GUILD })).rejects.toMatchObject({
      code: "unknown_server",
    });
    expect(discord.calls).toHaveLength(0);
  });
});

/** Minsu's leave as HR answers it, approved unless said. */
const view = (more: Record<string, unknown> = {}, request: Record<string, unknown> = {}) => ({
  id: REQUEST,
  person: brief(MINSU),
  request: {
    type: "annual",
    from: "2026-11-20",
    to: "2026-11-21",
    part: "none",
    days: 2,
    reason: "Family trip",
    state: "approved",
    late: false,
    note: null,
    // Recorded as approved: its person is told nothing, so that the channels are all there is.
    decisionId: null,
    cancelDecisionId: null,
    ...request,
  },
  recordedBy: brief(JIHYE),
  decidedBy: null,
  line: [],
  asked: [],
  shownToAll: true,
  ...more,
});

let sequence = 0;
const event = (kind: string): PluginHookEvent => {
  sequence += 1;
  return {
    source: "plugin",
    id: `plugin:there:${sequence}`,
    attempt: 1,
    kind: `plugin:hr:${kind}`,
    at: NOW.toISOString(),
    plugin: "hr",
    project: null,
    data: { requestId: REQUEST },
  };
};
const APPROVED = () => event("leave-approved");

/** A server with a route to its people's channel, and Minsu linked there. */
async function ready(
  options: {
    readonly view?: Record<string, unknown>;
    readonly given?: Given;
    readonly route?: Record<string, unknown> | null;
    readonly link?: boolean;
  } = {},
) {
  const views: Record<string, unknown> = { [REQUEST]: options.view ?? view() };
  const made = setup({ hr: fakeHr({ views }), discord: withTeam(options.given) });
  await discordServerOf(made.ctx);
  if (options.link !== false) {
    await discordLinked(made.ctx, MINSU, DISCORD_MINSU);
  }
  if (options.route !== null) {
    await toChannel(made.ctx, options.route);
  }
  return { ...made, views, hook: made.ctx.as(CONSOLE) };
}

const toChannel = (ctx: TestContext, more: Record<string, unknown> = {}) =>
  ctx.records("discord-routes").create({
    kind: "hr:leave-approved",
    guildId: GUILD,
    channelId: TEAM_CHANNEL,
    channelName: "team",
    language: "en",
    open: false,
    ...more,
  });

const notesOf = (ctx: TestContext) =>
  ctx.all("deliveries").map((line) => `${line.data.outcome} ${line.data.note}`);
const saidIn = (discord: FakeDiscord, how = POSTED) => discord.of(how).map((call) => call.body);

describe("approved leave in a channel at Discord", () => {
  it("says who and when, the person mentioned and rung alone, and nothing else of it", async () => {
    const { hook, ctx, discord } = await ready();
    await onLeaveEvent(hook, APPROVED());
    expect(discord.of(POSTED)[0]?.ids).toEqual([TEAM_CHANNEL]);
    expect(saidIn(discord)).toEqual([
      {
        content: `<@${DISCORD_MINSU}> is on leave Fri, Nov 20 – Sat, Nov 21`,
        allowed_mentions: { parse: [], users: [DISCORD_MINSU] },
      },
    ]);
    const said = JSON.stringify(saidIn(discord));
    expect(said).not.toContain("Family trip");
    expect(said).not.toContain("Jihye");
    expect(notesOf(ctx)).toEqual(["sent approved:1"]);
    // Heard again, it is told no more.
    await onLeaveEvent(hook, { ...APPROVED(), id: String(ctx.all("deliveries")[0]?.data.eventId) });
    expect(discord.of(POSTED)).toHaveLength(1);
  });

  it("says the kind where HR shows it to colleagues, in the route's language, never as markup", async () => {
    const { hook, discord } = await ready({
      view: view({ typeShown: true }, { type: "@everyone **now** [x](https://evil.test)" }),
      route: { language: "ko" },
    });
    await onLeaveEvent(hook, APPROVED());
    const [body] = saidIn(discord) as { content: string; allowed_mentions: unknown }[];
    expect(body?.content).toContain(`<@${DISCORD_MINSU}> 님 휴가`);
    expect(body?.content).toContain("\\@everyone");
    expect(body?.content).toContain("\\*\\*now\\*\\*");
    expect(body?.content).not.toContain("[x](https");
    expect(body?.allowed_mentions).toEqual({ parse: [], users: [DISCORD_MINSU] });
  });

  it("is told only where HR's calendar shows it to everyone", async () => {
    for (const shownToAll of [false, undefined]) {
      const { hook, ctx, discord } = await ready({ view: view({ shownToAll }) });
      await onLeaveEvent(hook, APPROVED());
      expect(discord.of(POSTED)).toHaveLength(0);
      expect(notesOf(ctx)).toEqual(["skipped unshown"]);
    }
  });

  it("is told of nobody without an account of their own there, or who is not in that server", async () => {
    const unlinked = await ready({ link: false });
    await onLeaveEvent(unlinked.hook, APPROVED());
    const outside = await ready({
      given: {
        [MEMBER_OF]: ({ ids }) =>
          ids[1] === DISCORD_BOT ? { body: { roles: [] } } : discordRefusal(404, 10007),
      },
    });
    await onLeaveEvent(outside.hook, APPROVED());
    for (const { ctx, discord } of [unlinked, outside]) {
      expect(discord.of(POSTED)).toHaveLength(0);
      expect(notesOf(ctx)).toEqual(["skipped nothing_there"]);
    }
  });

  it("is told in no server that waits, and nowhere once the bot's token is refused", async () => {
    const waits = await ready();
    const [server] = waits.ctx.all("discord-servers");
    await waits.ctx.records("discord-servers").update(server?.id ?? "", { state: "pending" });
    await connected(waits.ctx);
    await onLeaveEvent(waits.hook, APPROVED());
    const refused = await ready();
    const [app] = refused.ctx.all("discord-apps");
    await refused.ctx.records("discord-apps").update(app?.id ?? "", { problem: "token_refused" });
    await connected(refused.ctx);
    await onLeaveEvent(refused.hook, APPROVED());
    expect([...waits.discord.of(POSTED), ...refused.discord.of(POSTED)]).toHaveLength(0);
  });

  it("is told where Slack is connected nowhere and what is pressed cannot reach the plugin yet", async () => {
    const { hook, ctx, discord } = await ready();
    const [app] = ctx.all("discord-apps");
    await ctx.records("discord-apps").update(app?.id ?? "", { endpointSet: false });
    await onLeaveEvent(hook, APPROVED());
    expect(discord.of(POSTED)).toHaveLength(1);
    expect(notesOf(ctx)).toEqual(["sent approved:1"]);
  });

  it.each([
    ["the bot's token is refused", { problem: "token_refused" }, WITH_HR, "no_token"],
    ["Discord was turned off", {}, WITH_HR.filter((one) => one !== "outbound:discord.com"), "off"],
  ])(
    "names on its line the channels it could not be told in, or struck through in, where %s",
    async (_what, app, capabilities, word) => {
      const { hook, ctx, discord, views } = await ready();
      await onLeaveEvent(hook, APPROVED());
      const broken = setup({ capabilities, hr: fakeHr({ views }), discord });
      for (const name of ["discord-apps", "discord-servers", "discord-links"]) {
        for (const { data } of live(ctx, name)) {
          await broken.ctx
            .records(name)
            .create({ ...data, ...(name === "discord-apps" ? app : {}) });
        }
      }
      await toChannel(broken.ctx);
      const [post] = live(ctx, "discord-posts");
      const nothing = discord.calls.length;
      await onLeaveEvent(broken.ctx.as(CONSOLE), APPROVED());
      await broken.ctx.records("discord-posts").create({ ...post?.data });
      await onLeaveEvent(broken.ctx.as(CONSOLE), event("leave-cancelled"));
      expect(notesOf(broken.ctx)).toEqual([
        `sent approved_partly:#team: discord:${word}`,
        `sent cancelled_partly:#team: discord:${word}`,
      ]);
      expect(discord.calls).toHaveLength(nothing);
    },
  );

  it("is told no channel everyone in the server came to read since, unless that was said", async () => {
    const opened = {
      [CHANNEL]: ({ ids: [id] }: DiscordCall) => ({
        body: { id, type: 0, name: "team", guild_id: GUILD, permission_overwrites: [] },
      }),
    };
    const { hook, ctx, discord } = await ready({ given: opened });
    await onLeaveEvent(hook, APPROVED());
    expect(discord.of(POSTED)).toHaveLength(0);
    expect(notesOf(ctx)).toEqual(["sent approved_partly:#team: open_channel"]);
    const said = await ready({ given: opened, route: { open: true } });
    await onLeaveEvent(said.hook, APPROVED());
    expect(said.discord.of(POSTED)).toHaveLength(1);
  });

  it("names on its line a channel gone or closed to the bot, and tells the others", async () => {
    const { hook, ctx, discord } = await ready({
      given: {
        [CHANNEL]: ({ ids: [id] }) =>
          id === SECRET_CHANNEL
            ? discordRefusal(404, 10003)
            : { body: { id, type: 0, guild_id: GUILD } },
        [POSTED]: ({ ids: [id] }) =>
          id === NEWS_CHANNEL ? discordRefusal(403, 50013) : { body: { id: "700000000000000009" } },
      },
      route: { open: true },
    });
    await toChannel(ctx, { channelId: NEWS_CHANNEL, channelName: "news", open: true });
    await toChannel(ctx, { channelId: SECRET_CHANNEL, channelName: "secret", open: true });
    await onLeaveEvent(hook, APPROVED());
    expect(notesOf(ctx)).toEqual([
      "sent approved_partly:#news: discord:50013, #secret: discord:unknown_channel",
    ]);
    expect(live(ctx, "discord-posts")).toHaveLength(1);
    expect(discord.of(POSTED)).toHaveLength(2);
  });

  it("put off part way, is told on the next try where it was not, and nowhere twice", async () => {
    let waits = true;
    const { hook, ctx, discord } = await ready({
      given: {
        [CHANNEL]: ({ ids: [id] }) => ({ body: { id, type: 0, guild_id: GUILD } }),
        [POSTED]: ({ ids: [id] }) =>
          id === NEWS_CHANNEL && waits
            ? { status: 429, body: { retry_after: 2 } }
            : { body: { id: "700000000000000009" } },
      },
      route: { open: true },
    });
    await toChannel(ctx, { channelId: NEWS_CHANNEL, channelName: "news", open: true });
    const heard = APPROVED();
    await expect(onLeaveEvent(hook, heard)).rejects.toMatchObject({ code: "rate_limited" });
    waits = false;
    await onLeaveEvent(hook, { ...heard, attempt: 2 });
    expect(discord.of(POSTED).map((call) => call.ids[0])).toEqual([
      TEAM_CHANNEL,
      NEWS_CHANNEL,
      NEWS_CHANNEL,
    ]);
    expect(notesOf(ctx)).toEqual(["sent approved:2"]);
  });

  it("goes to the channels of both messengers, its line counting them together", async () => {
    const { hook, ctx, discord, slack } = await ready();
    await connected(ctx);
    await linked(ctx, MINSU, "U0MINSU01");
    await routed(ctx);
    await onLeaveEvent(hook, APPROVED());
    expect(discord.of(POSTED)).toHaveLength(1);
    expect(slack.of("chat.postMessage")).toHaveLength(1);
    expect(notesOf(ctx)).toEqual(["sent approved:2"]);
  });

  it("with no route there, asks Discord nothing", async () => {
    const { hook, discord } = await ready({ route: null });
    await onLeaveEvent(hook, APPROVED());
    expect(discord.calls).toHaveLength(0);
  });
});

describe("cancelled leave in a channel at Discord", () => {
  it("is struck through where it was told, ringing nobody", async () => {
    const { hook, ctx, discord } = await ready();
    await onLeaveEvent(hook, APPROVED());
    await onLeaveEvent(hook, event("leave-cancelled"));
    expect(discord.of(EDITED)[0]?.ids).toEqual([TEAM_CHANNEL, "700000000000000001"]);
    expect(saidIn(discord, EDITED)).toEqual([
      {
        content: `~~<@${DISCORD_MINSU}> is on leave Fri, Nov 20 – Sat, Nov 21~~\n-# Cancelled`,
        allowed_mentions: { parse: [] },
      },
    ]);
    expect(notesOf(ctx)[1]).toBe("sent cancelled:1");
  });

  it("is struck through though its route was taken away since, and a post deleted is no failure", async () => {
    const { hook, ctx, discord } = await ready({
      given: { [EDITED]: () => discordRefusal(404, 10008) },
    });
    await onLeaveEvent(hook, APPROVED());
    await ctx.records("discord-routes").archive(live(ctx, "discord-routes")[0]?.id ?? "");
    await onLeaveEvent(hook, event("leave-cancelled"));
    expect(discord.of(EDITED)).toHaveLength(1);
    expect(notesOf(ctx)[1]).toBe("sent cancelled:1");
  });

  it("names on its line the channel Discord will not change it in", async () => {
    const { hook, ctx } = await ready({
      given: { [EDITED]: () => discordRefusal(403, 50001) },
    });
    await onLeaveEvent(hook, APPROVED());
    await onLeaveEvent(hook, event("leave-cancelled"));
    expect(notesOf(ctx)[1]).toBe("sent cancelled_partly:#team: discord:50001");
  });

  it("is tried again where the console ended the call before Discord answered", async () => {
    let ends = true;
    const { hook, ctx } = await ready({
      given: {
        [EDITED]: () => {
          if (ends) {
            throw new PluginRefusal("plugin.timeout", "no answer in time");
          }
          return { body: {} };
        },
      },
    });
    await onLeaveEvent(hook, APPROVED());
    const heard = event("leave-cancelled");
    await expect(onLeaveEvent(hook, heard)).rejects.toMatchObject({ code: "plugin.timeout" });
    ends = false;
    await onLeaveEvent(hook, { ...heard, attempt: 2 });
    expect(notesOf(ctx)[1]).toBe("sent cancelled:1");
  });
});

it("a console with Slack alone asks Discord nothing of a leave", async () => {
  const made = plain({
    hr: fakeHr({ views: { [REQUEST]: view() } }),
    slack: fakeSlack(),
  });
  await connected(made.ctx);
  await linked(made.ctx, MINSU, "U0MINSU01", null, TEAM);
  await routed(made.ctx);
  await discordMade(made.ctx);
  await onLeaveEvent(made.ctx.as(CONSOLE), APPROVED());
  expect(made.discord.calls).toHaveLength(0);
  expect(made.slack.of("chat.postMessage")).toHaveLength(1);
});
