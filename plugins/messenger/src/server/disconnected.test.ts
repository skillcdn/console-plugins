// A connection that broke, said to the console's administrators: what counts as broken and what
// passes by itself, one item a connection with the moment it broke for its occasion, what ends it,
// and the two queries that list it for whoever keeps the messenger.
import { PluginRefusal } from "@skillcdn/console/plugin";
import type { TestContext } from "@skillcdn/console/plugin/testing";
import { describe, expect, it } from "vitest";
import type { DiscordStatus, StatusReport } from "../shared/contracts.js";
import {
  disconnect,
  discordConnect,
  discordServer,
  discordStatus,
  install,
  keep,
  status,
  workspace,
} from "./index.js";
import { slackOauthEndpoint } from "./oauth.js";
import {
  BOSS,
  CONSOLE,
  connected,
  DISCORD_ON,
  discordMade,
  discordRefusal,
  discordServerOf,
  type FakeNotices,
  fakeDiscord,
  fakeSlack,
  GUILD,
  HANA,
  KEEPER_ADMIN,
  KEEPER_KO,
  live,
  MINSU,
  NOW,
  OTHER,
  setup as plain,
  type SetupOptions,
  type SlackReply,
  TEAM,
} from "./test-fakes.js";

const NOTICE = "disconnected";
const SLACK_ITEM = `slack-${TEAM}`;
const SERVER_ITEM = `discord-${GUILD}`;
const later = (hours: number) => new Date(NOW.getTime() + hours * 60 * 60 * 1000);
const at = (hours: number) => later(hours).toISOString();
const itemsOf = (notices: FakeNotices) => notices.items(NOTICE);
const hour = async (ctx: TestContext) => keep.run?.(ctx.as(CONSOLE));
const connection = (ctx: TestContext, team: string = TEAM) =>
  live(ctx, "connections").find((record) => record.data.teamId === team)?.data;
const slackOf = async (ctx: TestContext) => (await status.run(ctx, {})) as StatusReport;
const discordOf = async (ctx: TestContext) => (await discordStatus.run(ctx, {})) as DiscordStatus;
const UNANSWERED = (): never => {
  throw new PluginRefusal("plugin.timeout", "the host did not answer in time");
};

/** A console whose clock a test moves, with a Slack whose answer to `auth.test` it changes. */
function moving(options: SetupOptions = {}) {
  const clock = { now: NOW };
  const said: { check: () => SlackReply } = { check: () => ({ ok: true }) };
  const slack = fakeSlack({
    "auth.test": () => said.check(),
    "oauth.v2.access": () => ({
      ok: true,
      access_token: "issued-bot-value",
      bot_user_id: "U0BOT0001",
      app_id: "A0TESTAPP",
      team: { id: TEAM, name: "Acme" },
      authed_user: { id: "U0INSTALL1" },
    }),
  });
  return { clock, said, ...plain({ slack, now: () => clock.now, ...options }) };
}
const GONE = (): SlackReply => ({ ok: false, error: "account_inactive" });

/** Slack sending a browser back with the newest link's state. */
async function installedAgain(ctx: TestContext): Promise<void> {
  await install.run(ctx, {});
  const installs = (live(ctx, "apps")[0]?.data.installs ?? []) as { state: string }[];
  await slackOauthEndpoint.run(ctx.as(CONSOLE), {
    method: "GET",
    path: "",
    query: { state: installs.at(-1)?.state ?? "", code: "code-1" },
    headers: {},
    body: "",
  });
}

describe("a Slack workspace that broke", () => {
  it("stands once for the administrators, by its name and the moment it broke, however many hours it lasts", async () => {
    const { ctx, clock, said, notices } = moving();
    await connected(ctx);
    await hour(ctx);
    expect(itemsOf(notices)).toEqual([]);
    said.check = GONE;
    for (const hours of [1, 2, 3]) {
      clock.now = later(hours);
      await hour(ctx);
      expect(itemsOf(notices)).toEqual([
        { item: SLACK_ITEM, occasion: at(1), values: { place: "Slack · Acme" } },
      ]);
    }
    // Each hour says it again, and ends nothing of it meanwhile.
    expect(notices.calls).not.toContain(`clear ${NOTICE}`);
    expect(notices.calls).not.toContain(`clear ${NOTICE}/${SLACK_ITEM}`);
    expect(connection(ctx)).toMatchObject({ state: "removed", brokenAt: at(1) });
  });

  it("is one the console holds no bot token for, which stays connected, until it holds one again", async () => {
    const { ctx, clock, said, notices } = moving();
    await connected(ctx);
    said.check = () => {
      throw new PluginRefusal("plugin.secret_unset", "slackBotToken is not set");
    };
    clock.now = later(1);
    await hour(ctx);
    clock.now = later(2);
    await hour(ctx);
    expect(connection(ctx)).toMatchObject({ state: "connected", brokenAt: at(1), problem: null });
    expect(itemsOf(notices)).toMatchObject([{ item: SLACK_ITEM, occasion: at(1) }]);
    expect((await slackOf(ctx)).broken).toMatchObject([{ why: "token", since: at(1) }]);
    said.check = () => ({ ok: true });
    await hour(ctx);
    expect(itemsOf(notices)).toEqual([]);
    expect((await slackOf(ctx)).broken).toEqual([]);
  });

  it.each<[string, () => SlackReply]>([
    ["asks to wait", () => ({ status: 429, headers: { "retry-after": "5" }, body: {} })],
    ["did not answer in time", UNANSWERED],
    ["fails for a reason that is not the token", () => ({ ok: false, error: "fatal_error" })],
  ])("is none that Slack %s", async (_why, check) => {
    const { ctx, said, notices } = moving();
    await connected(ctx);
    said.check = check;
    await hour(ctx);
    expect(itemsOf(notices)).toEqual([]);
    expect((await slackOf(ctx)).broken).toEqual([]);
  });

  it("stands over its waiting to be accepted, ends once it is, and is another occasion the next time", async () => {
    const { ctx, clock, said, notices } = moving();
    await connected(ctx);
    said.check = GONE;
    await hour(ctx);
    said.check = () => ({ ok: true });
    clock.now = later(1);
    await installedAgain(ctx);
    // Nothing is sent there until an administrator accepts it: the warning would lie by ending.
    expect(itemsOf(notices)).toMatchObject([{ item: SLACK_ITEM, occasion: at(0) }]);
    expect((await slackOf(ctx)).broken).toMatchObject([{ why: "waiting" }]);
    await workspace.run(ctx.as(KEEPER_ADMIN), { team: TEAM, accept: true });
    expect(itemsOf(notices)).toEqual([]);
    said.check = GONE;
    clock.now = later(5);
    await hour(ctx);
    expect(itemsOf(notices)).toMatchObject([{ item: SLACK_ITEM, occasion: at(5) }]);
  });

  it("ends at once where the app is installed again in a workspace that only lacked its token", async () => {
    const { ctx, said, notices } = moving();
    await connected(ctx);
    said.check = () => {
      throw new PluginRefusal("plugin.secret_unset", "slackBotToken is not set");
    };
    await hour(ctx);
    expect(itemsOf(notices)).toHaveLength(1);
    await installedAgain(ctx);
    expect(connection(ctx)).toMatchObject({ state: "connected", brokenAt: null });
    expect(itemsOf(notices)).toEqual([]);
  });

  it("is none that whoever keeps the messenger took away", async () => {
    const { ctx, notices } = moving();
    await connected(ctx);
    await disconnect.run(ctx, { workspace: TEAM });
    await hour(ctx);
    expect(itemsOf(notices)).toEqual([]);
    expect((await slackOf(ctx)).broken).toEqual([]);
  });

  it("is taken off by whoever keeps the messenger, nothing asked of Slack, and only that one", async () => {
    const { ctx, said, notices, slack } = moving({
      secrets: {
        slackClientSecret: "test-client-value",
        slackBotToken: { [TEAM]: "bot-a", [OTHER.id]: "bot-b" },
      },
    });
    await connected(ctx);
    await connected(ctx, "ko", OTHER);
    said.check = GONE;
    await hour(ctx);
    expect(itemsOf(notices).map((one) => one.item)).toEqual([SLACK_ITEM, `slack-${OTHER.id}`]);
    const answer = await disconnect.run(ctx, { workspace: TEAM.toLowerCase() });
    expect(answer.text).toContain("Acme is listed as broken no more");
    expect(itemsOf(notices).map((one) => one.item)).toEqual([`slack-${OTHER.id}`]);
    expect(slack.of("apps.uninstall")).toHaveLength(0);
    // Off the list, it is as any other the app is not in.
    await expect(disconnect.run(ctx, { workspace: TEAM })).rejects.toMatchObject({
      code: "unknown_workspace",
    });
    await disconnect.run(ctx, {});
    expect(itemsOf(notices)).toEqual([]);
  });

  it("says what happened and what brings it back in the reader's language", async () => {
    const { ctx, said } = moving();
    await connected(ctx);
    said.check = GONE;
    await hour(ctx);
    expect((await slackOf(ctx)).broken).toEqual([
      {
        item: SLACK_ITEM,
        id: TEAM,
        name: "Acme",
        since: at(0),
        why: "removed",
        text: expect.stringContaining("Install the app there again"),
      },
    ]);
    expect((await slackOf(ctx.as(KEEPER_KO))).broken[0]?.text).toContain("앱을 다시 설치하면");
  });

  it("costs the hour nothing where the console refuses the word, and is said the next", async () => {
    const { ctx, said, notices } = moving();
    await connected(ctx);
    said.check = GONE;
    notices.refuse = "plugin.failed";
    await hour(ctx);
    expect(JSON.stringify(ctx.logged)).toContain("a broken connection was not said");
    expect(connection(ctx)).toMatchObject({ state: "removed" });
    notices.refuse = null;
    await hour(ctx);
    expect(itemsOf(notices)).toHaveLength(1);
  });
});

describe("Discord where it broke", () => {
  const APPLICATION = "GET /applications/@me";
  /** A Discord whose answers a test changes: the application, and the servers the bot is in. */
  function discordly(options: SetupOptions = {}) {
    const answers: { app: (() => never) | null | ReturnType<typeof discordRefusal>; in: boolean } =
      { app: null, in: true };
    const discord = fakeDiscord({
      "GET /users/@me/guilds": () => ({
        body: answers.in ? [{ id: GUILD, name: "Acme" }] : [],
      }),
      "GET /guilds/:id": () =>
        answers.in ? { body: { id: GUILD, name: "Acme" } } : discordRefusal(404, 10004),
    });
    const fetch: typeof discord.fetch = async (url, init) => {
      if (answers.app !== null && url.includes("/applications/@me")) {
        if (typeof answers.app === "function") {
          return answers.app();
        }
        const refusal = answers.app;
        return fakeDiscord({ [APPLICATION]: () => refusal }).fetch(url, init);
      }
      return discord.fetch(url, init);
    };
    return {
      answers,
      ...moving({
        capabilities: DISCORD_ON,
        people: [MINSU, BOSS, HANA],
        caller: KEEPER_ADMIN,
        discord: { ...discord, fetch },
        ...options,
      }),
    };
  }
  const REFUSED = discordRefusal(401, 0);

  it("stands for the application whose token is refused, and ends once Discord takes one", async () => {
    const { ctx, clock, answers, notices } = discordly();
    await discordServerOf(ctx);
    await hour(ctx);
    expect(itemsOf(notices)).toEqual([]);
    answers.app = REFUSED;
    clock.now = later(1);
    await hour(ctx);
    expect(itemsOf(notices)).toEqual([
      { item: "discord", occasion: at(1), values: { place: "Discord" } },
    ]);
    // An hour Discord itself fails says nothing of the token, which is refused still.
    answers.app = discordRefusal(500, 0);
    clock.now = later(2);
    await hour(ctx);
    answers.app = REFUSED;
    clock.now = later(3);
    await hour(ctx);
    expect(itemsOf(notices)).toMatchObject([{ item: "discord", occasion: at(1) }]);
    expect((await discordOf(ctx)).broken).toMatchObject([
      { item: "discord", id: null, why: "token", since: at(1) },
    ]);
    answers.app = null;
    await discordConnect.run(ctx, {});
    expect(itemsOf(notices)).toEqual([]);
    expect((await discordOf(ctx)).broken).toEqual([]);
  });

  it.each<[string, ReturnType<typeof discordRefusal> | (() => never)]>([
    ["fails", discordRefusal(500, 0)],
    ["asks to wait", { status: 429, headers: { "retry-after": "5" }, body: { retry_after: 5 } }],
    ["did not answer in time", UNANSWERED],
  ])("is nothing where Discord %s", async (_why, app) => {
    const { ctx, answers, notices } = discordly();
    await discordServerOf(ctx);
    answers.app = app;
    await hour(ctx);
    expect(itemsOf(notices)).toEqual([]);
  });

  it("is nothing while Discord is still being set up, with no server accepted", async () => {
    const { ctx, answers, notices } = discordly();
    await discordMade(ctx);
    answers.app = REFUSED;
    await hour(ctx);
    expect(itemsOf(notices)).toEqual([]);
    expect((await discordOf(ctx)).broken).toEqual([]);
  });

  it("stands for an accepted server the bot was put out of, until it is accepted again", async () => {
    const { ctx, clock, answers, notices } = discordly();
    await discordServerOf(ctx);
    answers.in = false;
    clock.now = later(1);
    await hour(ctx);
    expect(itemsOf(notices)).toEqual([
      { item: SERVER_ITEM, occasion: at(1), values: { place: "Discord · Acme" } },
    ]);
    // It is broken and no server of the bot's: listed as the one and not as the other.
    const gone = await discordOf(ctx);
    expect(gone.broken).toMatchObject([{ item: SERVER_ITEM, id: GUILD, why: "removed" }]);
    expect(gone.servers).toEqual([]);
    answers.in = true;
    clock.now = later(2);
    await hour(ctx);
    expect((await discordOf(ctx)).broken).toMatchObject([{ why: "waiting", since: at(1) }]);
    expect(itemsOf(notices)).toMatchObject([{ item: SERVER_ITEM, occasion: at(1) }]);
    await discordServer.run(ctx, { server: GUILD, accept: true });
    expect(itemsOf(notices)).toEqual([]);
  });

  it("is none whoever keeps the messenger disconnected, or left while it was broken", async () => {
    const { ctx, answers, notices, discord } = discordly();
    await discordServerOf(ctx);
    await discordServer.run(ctx, { server: GUILD, disconnect: true });
    await hour(ctx);
    expect(itemsOf(notices)).toEqual([]);
    await discordServer.run(ctx, { server: GUILD, accept: true });
    answers.in = false;
    await hour(ctx);
    expect(itemsOf(notices)).toHaveLength(1);
    const answer = await discordServer.run(ctx, { server: GUILD, leave: true });
    expect(answer.text).toContain("listed as broken no more");
    expect(discord.of("DELETE /users/@me/guilds/:id")).toHaveLength(0);
    expect(itemsOf(notices)).toEqual([]);
    // What it named waits for the bot to be back; the server itself is unknown again.
    expect(live(ctx, "discord-servers")).toHaveLength(1);
    await expect(discordServer.run(ctx, { server: GUILD, leave: true })).rejects.toMatchObject({
      code: "unknown_server",
    });
  });

  it("ends for a server that came back, waited and was left, of which no record is kept", async () => {
    const { ctx, answers, notices } = discordly();
    await connected(ctx);
    await discordServerOf(ctx);
    answers.in = false;
    await hour(ctx);
    answers.in = true;
    await hour(ctx);
    // Another connection is broken beside it, so that the notice does not end as a whole.
    const team = ctx.all("connections")[0];
    await ctx.records("connections").update(team?.id ?? "", { state: "removed", brokenAt: at(0) });
    await hour(ctx);
    expect(itemsOf(notices)).toHaveLength(2);
    await discordServer.run(ctx, { server: GUILD, leave: true });
    expect(live(ctx, "discord-servers")).toHaveLength(0);
    expect(itemsOf(notices).map((one) => one.item)).toEqual([SLACK_ITEM]);
  });

  it("ends where an administrator turns Discord off", async () => {
    const { ctx, answers, notices } = discordly();
    await discordServerOf(ctx);
    answers.in = false;
    await hour(ctx);
    expect(itemsOf(notices)).toHaveLength(1);
    const off = plain({ caller: CONSOLE });
    await discordServerOf(off.ctx, { state: "removed", brokenAt: at(0) });
    await off.ctx.console.notices.show(NOTICE, { item: SERVER_ITEM, values: { place: "Discord" } });
    await keep.run?.(off.ctx);
    expect(itemsOf(off.notices)).toEqual([]);
  });
});
