// A member told at Discord of what the console told them: where they have an account there and
// none in Slack, or chose it over Slack, and in one of the two alone; in Slack where their account
// at Discord takes no message; as one message a day; with a decision's options and its pictures,
// drawn again once the decision is answered; and HR's decisions, which its own thread asks in
// Slack. What a person wrote is words there, and whom the message mentions is rung by nothing.
import { PluginRefusal } from "@skillcdn/console/plugin";
import type { TestContext } from "@skillcdn/console/plugin/testing";
import { describe, expect, it } from "vitest";
import type { NoticesView } from "../../shared/contracts.js";
import { day, notices, notify, onOwnWork } from "../index.js";
import {
  AGENT_ROLE,
  answeredBy,
  brief,
  CONSOLE,
  connected,
  consoleEvent,
  DISCORD_AGENT_BOT,
  DISCORD_MINSU,
  DISCORD_ON,
  type DiscordCall,
  type DiscordReply,
  discordLinked,
  discordRefusal,
  discordServerOf,
  dmOf,
  type FakePerson,
  fakeDiscord,
  fakeSlack,
  GUILD,
  HANA,
  JIHYE,
  linked,
  live,
  MEMBER_MINSU,
  MEMBER_ROLE,
  MINSU,
  NOW,
  NURI,
  OTHER_GUILD,
  type SentWithFiles,
  type SetupOptions,
  setup,
} from "../test-fakes.js";

const PROJECT = { id: "0199d000-0000-7000-8000-0000000000p1", key: "WEB" };
const DECISION = "0199b000-0000-7000-8000-00000000d009";
const ASKED_AT = `https://console.example.test/decisions/${DECISION}`;
const OPENED = "POST /users/@me/channels";
const POSTED = "POST /channels/:id/messages";
const REDRAWN = "PATCH /channels/:id/messages/:id";
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
/** Discord's own code for an account that takes no direct message. */
const CLOSED = () => discordRefusal(403, 50007);

const told = (person: { readonly id: string }, kind: string) => ({
  personId: person.id,
  kind,
  woken: false,
  followed: false,
});
const event = (kind: string, data: Record<string, unknown>, whom: ReturnType<typeof told>[]) =>
  consoleEvent(
    kind,
    { actor: brief(HANA), agent: null, told: whom, ...data },
    { project: PROJECT },
  );
const comment = (whom = [told(MINSU, "commented")]) =>
  event("task.commented", { number: 12, excerpt: "Look at [this](https://evil.example)" }, whom);
const raised = (whom = [told(MINSU, "decision")]) =>
  event("decision.raised", { decisionId: DECISION, question: "Ship?" }, whom);

const WAITS = {
  question: "Ship [now](https://evil.example)?",
  body: "Why **now** @everyone",
  answer: null,
  options: [
    { id: "1", label: "Yes", key: "yes" },
    { id: "2", label: "No" },
  ],
};

/** Minsu linked at Discord, in Slack too where `slack` says so; a server accepted. */
async function ready(
  options: Omit<SetupOptions, "board"> & {
    readonly inSlack?: boolean;
    readonly noSlack?: boolean;
    readonly atDiscord?: boolean;
    readonly decision?: Record<string, unknown>;
    readonly file?: (decisionId: string, fileId: string) => unknown;
    readonly tasks?: (number: number) => Record<string, unknown>;
    readonly comments?: Record<string, unknown>;
  } = {},
) {
  const { inSlack = false, noSlack, atDiscord = true, decision, file, tasks, ...rest } = options;
  const { comments, ...around } = rest;
  const made = setup({
    capabilities: DISCORD_ON,
    caller: MEMBER_MINSU,
    ...around,
    board: {
      ...(comments === undefined ? {} : { comments: { get: async () => comments } }),
      tasks: {
        get: async (_project, number) => ({
          id: "0199e000-0000-7000-8000-000000000012",
          number,
          title: "Ship *the* page",
          body: "",
          state: "in_progress",
          owner: brief(JIHYE),
          workers: [brief(MINSU)],
          ...tasks?.(number),
        }),
      },
      decisions: {
        get: async () => ({ id: DECISION, plugin: null, ...WAITS, ...decision }),
        file: async (decisionId, fileId) => file?.(decisionId, fileId) ?? null,
      },
    },
  });
  if (noSlack !== true) {
    await connected(made.ctx);
  }
  if (inSlack) {
    await linked(made.ctx, MINSU, "U0MINSU01");
  }
  await discordServerOf(made.ctx);
  if (atDiscord) {
    await discordLinked(made.ctx, MINSU, DISCORD_MINSU);
  }
  return { ...made, hook: made.ctx.as(CONSOLE) };
}

interface Row {
  readonly components: readonly {
    readonly custom_id?: string;
    readonly label: string;
    readonly url?: string;
  }[];
}
const messageIn = (call: DiscordCall | undefined) => {
  const body = call?.body as { payload?: unknown } | undefined;
  return (body?.payload ?? body) as {
    readonly content: string;
    readonly embeds: readonly { readonly description?: string; readonly image?: unknown }[];
    readonly components: readonly Row[];
    readonly allowed_mentions: unknown;
    readonly attachments?: unknown;
  };
};
const textsOf = (call: DiscordCall | undefined) => [
  messageIn(call).content,
  ...messageIn(call).embeds.map((card) => card.description ?? ""),
];
const buttonsOf = (call: DiscordCall | undefined) =>
  messageIn(call).components.flatMap((row) => row.components);
/** What is pressed, but for the buttons that open an address. */
const pressesOf = (call: DiscordCall | undefined) =>
  buttonsOf(call).filter((one) => one.url === undefined);
const notesOf = (ctx: TestContext) =>
  ctx.all("deliveries").map((record) => `${record.data.outcome} ${record.data.note}`);

describe("a member told at Discord", () => {
  it("is sent a direct message where they have no account in Slack, no workspace connected at all, what a person wrote as words", async () => {
    for (const noSlack of [false, true]) {
      const { hook, discord, slack, ctx } = await ready({ noSlack });
      await onOwnWork(hook, comment());
      expect(discord.of(OPENED).map((call) => call.body)).toEqual([
        { recipient_id: DISCORD_MINSU },
      ]);
      const sent = discord.of(POSTED);
      expect(sent.map((call) => call.ids[0])).toEqual([dmOf(DISCORD_MINSU)]);
      expect(sent[0]?.secrets).toEqual([{ name: "discordBotToken", as: "authorization:Bot" }]);
      expect(messageIn(sent[0])).not.toHaveProperty("flags");
      expect(messageIn(sent[0]).allowed_mentions).toEqual({ parse: [] });
      expect(textsOf(sent[0])).toEqual([
        "새 댓글 · Park Hana\nWEB-12 Ship *\u200Athe* page\n> Look at [this]\u200B(https:\u200B//evil.example)",
      ]);
      expect(buttonsOf(sent[0])).toEqual([
        {
          type: 2,
          style: 5,
          label: "콘솔에서 열기",
          url: "https://console.example.test/projects/WEB/tasks/12",
        },
        {
          type: 2,
          style: 5,
          label: "여기로 받을 알림 정하기",
          url: "https://console.example.test/plugins/messenger/notifications",
        },
        { type: 2, style: 2, label: "댓글 알림 비활성화", custom_id: "notice-off commented" },
      ]);
      expect(slack.of("chat.postMessage")).toHaveLength(0);
      expect(notesOf(ctx)).toEqual(["sent told:1"]);
    }
  });

  it("mentions its reader and whoever is in a server of theirs where a comment names them, an agent's bot too, and says anyone else by name", async () => {
    const body = "@minsu and @jihye, look. @hana too, and @nuri";
    const at = (as: string, id: string) => ({ id, as, at: [body.indexOf(`@${as}`)] });
    const id = "0199c000-0000-7000-8000-0000000000c1";
    const { hook, discord, ctx } = await ready({
      comments: {
        id,
        body,
        mentions: [
          at("minsu", MINSU.id),
          at("jihye", JIHYE.id),
          at("hana", HANA.id),
          at("nuri", NURI.id),
        ],
      },
    });
    const here = { given: [{ guildId: GUILD, roleId: MEMBER_ROLE }] };
    const elsewhere = { given: [{ guildId: OTHER_GUILD, roleId: MEMBER_ROLE }] };
    const [reader] = ctx.all("discord-links");
    await ctx.records("discord-links").update(reader?.id ?? "", here);
    await discordLinked(ctx, HANA, "600000000000000003", here);
    await discordLinked(ctx, { ...NURI, kind: "agent" }, "600000000000000004", {
      given: [{ guildId: GUILD, roleId: AGENT_ROLE, byHand: true }],
    });
    await discordLinked(ctx, JIHYE, "600000000000000005", elsewhere);
    const said = () =>
      event("task.commented", { number: 12, commentId: id, excerpt: body }, [
        told(MINSU, "mentioned"),
      ]);
    await onOwnWork(hook, said());
    const [sent] = discord.of(POSTED);
    // Discord's app writes the mention of an account it has not met as a number, and a phone's
    // notification, which shows the first line, that of anyone.
    expect(textsOf(sent)).toEqual([
      "나를 부른 댓글 · Park Hana\nWEB-12 Ship *\u200Athe* page",
      `<@${DISCORD_MINSU}> and @jihye, look. <@600000000000000003> too, and <@600000000000000004>`,
    ]);
    expect(messageIn(sent).allowed_mentions).toEqual({ parse: [] });
    // Its reader in no server the plugin knows of: nobody is known to be met there.
    await ctx.records("discord-links").update(reader?.id ?? "", { given: [] });
    await onOwnWork(hook, said());
    expect(textsOf(discord.of(POSTED)[1])[1]).toBe(
      `<@${DISCORD_MINSU}> and @jihye, look. @hana too, and @nuri`,
    );
  });

  it("is told in Slack where they have an account in both, and at Discord once they chose it, never in both", async () => {
    const { hook, discord, slack, ctx } = await ready({ inSlack: true });
    expect(await notices.run(ctx, {})).toMatchObject({
      to: "slack",
      discordOn: true,
      discord: { name: MINSU.name },
    });
    await onOwnWork(hook, comment());
    expect([slack.of("chat.postMessage").length, discord.of(POSTED).length]).toEqual([1, 0]);
    const chosen = await notify.run(ctx, { to: "discord" });
    expect(chosen.text).toContain("그때그때 Discord로 보냅니다");
    expect((chosen.data as NoticesView).to).toBe("discord");
    await onOwnWork(hook, comment());
    expect([slack.of("chat.postMessage").length, discord.of(POSTED).length]).toEqual([1, 1]);
    // What else is chosen since keeps it, and the defaults are Slack's again.
    await notify.run(ctx, { off: ["moved"] });
    expect(((await notices.run(ctx, {})) as NoticesView).to).toBe("discord");
    await notify.run(ctx, { reset: true });
    await onOwnWork(hook, comment());
    expect([slack.of("chat.postMessage").length, discord.of(POSTED).length]).toEqual([2, 1]);
  });

  it("chooses a messenger only where they have an account in it, and changes nothing else of it", async () => {
    const { ctx } = await ready({ inSlack: true, atDiscord: false });
    await expect(notify.run(ctx, { to: "discord", off: ["moved"] })).rejects.toThrow(
      "아직 Discord로 보낼 수 없습니다",
    );
    expect(ctx.all("preferences")).toHaveLength(0);
    const only = await ready();
    await expect(notify.run(only.ctx, { to: "slack" })).rejects.toThrow(
      "Slack으로 보낼 수 없습니다",
    );
    expect(await notices.run(only.ctx, {})).toMatchObject({ to: "discord", accounts: [] });
  });

  it("says that nothing reaches whoever has an account in neither", async () => {
    const { ctx, hook } = await ready({ atDiscord: false });
    expect((await notify.run(ctx, { cadence: "daily" })).text).toContain(
      "메신저에 연결된 내 계정이 없어",
    );
    await notify.run(ctx, { cadence: "now" });
    await onOwnWork(hook, comment());
    expect(notesOf(ctx)).toEqual(["skipped unreached"]);
  });

  it.each([
    ["Discord is off", { capabilities: undefined }, {}],
    ["the endpoint is not set, where a press would go nowhere", {}, { endpointSet: false }],
    ["the bot's token was refused", {}, { problem: "token_refused" }],
    ["no bot token is set", {}, { problem: "no_token" }],
  ])("is told in Slack, whatever they chose, while %s", async (_what, options, app) => {
    const { hook, ctx, discord, slack } = await ready({ inSlack: true });
    await notify.run(ctx, { to: "discord" });
    const record = ctx.all("discord-apps")[0];
    await hook.records("discord-apps").update(record?.id ?? "", app);
    const off = "capabilities" in options;
    if (off) {
      Object.assign(hook.plugin, { capabilities: [] });
    }
    await onOwnWork(hook, comment());
    expect(discord.of(OPENED)).toHaveLength(0);
    expect(slack.of("chat.postMessage")).toHaveLength(1);
  });

  it("is told nothing at Discord while no server is accepted, nor an agent account by its bot", async () => {
    const { hook, ctx, discord } = await ready({ noSlack: true });
    const server = ctx.all("discord-servers")[0];
    await hook.records("discord-servers").update(server?.id ?? "", { state: "pending" });
    await onOwnWork(hook, comment());
    expect(notesOf(ctx)).toEqual(["skipped not_connected"]);
    const bot: FakePerson = { ...HANA, kind: "agent" };
    const agents = await ready({ people: [MINSU, bot] });
    await discordLinked(agents.ctx, bot, DISCORD_AGENT_BOT);
    await onOwnWork(agents.hook, comment([told(bot, "commented")]));
    expect([...discord.of(OPENED), ...agents.discord.of(OPENED)]).toHaveLength(0);
  });

  it("is told in Slack where their account at Discord takes no message, and counted as not reached with no other", async () => {
    const closed = () => fakeDiscord({ [POSTED]: CLOSED });
    const both = await ready({ inSlack: true, discord: closed() });
    await notify.run(both.ctx, { to: "discord" });
    await onOwnWork(both.hook, comment());
    expect(both.slack.of("chat.postMessage")).toHaveLength(1);
    expect(notesOf(both.ctx)).toEqual(["sent told:1"]);
    const only = await ready({ discord: closed() });
    await onOwnWork(only.hook, comment());
    expect(notesOf(only.ctx)).toEqual(["skipped unreached"]);
  });

  it.each<[string, number, number]>([
    ["closed to the bot, as a real Discord said it", 400, 50007],
    ["with no server left in common", 400, 50278],
    ["that is none a message goes to", 400, 50033],
    ["deleted", 404, 10013],
    ["refused with no word of why", 403, 0],
  ])(
    "is told in Slack where Discord refuses the account, %s, by its code and whatever its status",
    async (_why, status, code) => {
      for (const where of [OPENED, POSTED]) {
        const made = await ready({
          inSlack: true,
          discord: fakeDiscord({ [where]: () => discordRefusal(status, code) }),
        });
        await notify.run(made.ctx, { to: "discord" });
        await onOwnWork(made.hook, comment());
        expect(made.slack.of("chat.postMessage")).toHaveLength(1);
        expect(notesOf(made.ctx)).toEqual(["sent told:1"]);
      }
    },
  );

  it("is tried again where the bot opens conversations too fast, which says nothing of the account", async () => {
    let fast = true;
    const { hook, ctx, slack, discord } = await ready({
      inSlack: true,
      discord: fakeDiscord({
        [OPENED]: () =>
          fast ? discordRefusal(403, 40003) : { body: { id: dmOf(DISCORD_MINSU), type: 1 } },
      }),
    });
    await notify.run(ctx, { to: "discord" });
    const heard = comment();
    await expect(onOwnWork(hook, heard)).rejects.toThrow();
    expect(notesOf(ctx)).toEqual(["failed discord:40003"]);
    fast = false;
    await onOwnWork(hook, heard);
    expect(discord.of(POSTED)).toHaveLength(1);
    expect(slack.of("chat.postMessage")).toHaveLength(0);
  });

  it("falls to Slack where Discord takes no message at all, and fails the delivery, to be tried again, with no other way", async () => {
    const out = () => fakeDiscord({ [OPENED]: () => discordRefusal(401, 0) });
    const both = await ready({ inSlack: true, discord: out() });
    await notify.run(both.ctx, { to: "discord" });
    await onOwnWork(both.hook, comment());
    expect(both.slack.of("chat.postMessage")).toHaveLength(1);
    const only = await ready({ discord: out() });
    await expect(onOwnWork(only.hook, comment())).rejects.toThrow();
    expect(notesOf(only.ctx)).toEqual(["failed discord:401"]);
  });

  it("is tried again where Discord fails or asks to wait, and tells nobody twice", async () => {
    let reply: DiscordReply | null = { status: 429, body: { retry_after: 3 } };
    const { hook, ctx, discord } = await ready({
      discord: fakeDiscord({ [POSTED]: () => reply ?? { body: { id: "700000000000000001" } } }),
    });
    const heard = comment();
    await expect(onOwnWork(hook, heard)).rejects.toMatchObject({
      code: "rate_limited",
      data: { retryAfterMs: 3000 },
    });
    expect(notesOf(ctx)).toEqual(["failed rate_limited"]);
    reply = discordRefusal(500, 0);
    await expect(onOwnWork(hook, heard)).rejects.toThrow();
    reply = null;
    await onOwnWork(hook, heard);
    await onOwnWork(hook, heard);
    expect(notesOf(ctx)).toEqual(["sent told:1"]);
    expect(discord.of(POSTED)).toHaveLength(3);
  });
});

describe("what the console says by itself, told at Discord", () => {
  const ORIGIN = "https://console.example.test";
  const CHOOSE = {
    type: 2,
    style: 5,
    label: "여기로 받을 알림 정하기",
    url: `${ORIGIN}/plugins/messenger/notifications`,
  };
  /** As the console hands it over; what stands in its sentence is the console's own words. */
  const UNHEARD = {
    key: "account",
    item: "0199a000-0000-7000-8000-0000000000b7",
    state: "stands",
    tone: "warning",
    name: { en: "An agent account is not heard from", ko: "에이전트 계정이 응답하지 않습니다" },
    description: {
      en: "@mira is not heard from.",
      ko: "@mira가 **응답**하지 않습니다 @everyone <@123>.",
    },
    action: { en: "Open the account", ko: "계정 열기" },
    page: "/agents/mira",
  };
  const notified = (notice: unknown, whom = [told(MINSU, "agent")]) =>
    consoleEvent("workspace.notified", { actor: null, agent: null, notice, told: whom });

  it("says its notice in the console's own words, none of them markup or a mention, the way to its page a button", async () => {
    const { hook, discord, ctx } = await ready();
    await onOwnWork(hook, notified(UNHEARD));
    const sent = discord.of(POSTED);
    expect(sent.map((call) => call.ids[0])).toEqual([dmOf(DISCORD_MINSU)]);
    expect(textsOf(sent[0])).toEqual([
      "에이전트 계정이 응답하지 않습니다\n@mira가 *\u200A*\u200A응답*\u200A*\u200A하지 않습니다 @\u200Beveryone <\u200B@123>.",
    ]);
    expect(messageIn(sent[0]).allowed_mentions).toEqual({ parse: [] });
    expect(buttonsOf(sent[0])).toEqual([
      { type: 2, style: 5, label: "계정 열기", url: `${ORIGIN}/agents/mira` },
      CHOOSE,
      { type: 2, style: 2, label: "내 에이전트 계정 알림 비활성화", custom_id: "notice-off agent" },
    ]);
    expect(notesOf(ctx)).toEqual(["sent told:1"]);
  });

  it("cuts a notice too long to what a message and a button hold, and sends it", async () => {
    const { hook, discord, ctx } = await ready();
    const long = {
      ...UNHEARD,
      name: { ko: `이름 ${"가".repeat(5000)}` },
      description: { ko: `설명 ${"나".repeat(9000)}` },
      action: { ko: `열기 ${"다".repeat(5000)}` },
    };
    await onOwnWork(hook, notified(long));
    const [sent] = discord.of(POSTED);
    expect(messageIn(sent).content).toMatch(/^이름 가+…\n설명 나+…$/);
    expect(messageIn(sent).content.length).toBeLessThanOrEqual(2000);
    expect(buttonsOf(sent)[0]).toMatchObject({ url: `${ORIGIN}/agents/mira` });
    expect(buttonsOf(sent)[0]?.label).toMatch(/^열기 다+…$/);
    expect(buttonsOf(sent)[0]?.label.length).toBeLessThanOrEqual(80);
    expect(notesOf(ctx)).toEqual(["sent told:1"]);
  });

  it("says it by its name, the way in the messenger's own word, where it has no sentence and no word for the way", async () => {
    const { hook, discord } = await ready();
    const { description: _says, action: _way, ...bare } = UNHEARD;
    await onOwnWork(hook, notified(bare));
    const [sent] = discord.of(POSTED);
    expect(textsOf(sent)).toEqual(["에이전트 계정이 응답하지 않습니다"]);
    expect(buttonsOf(sent)[0]).toEqual({
      type: 2,
      style: 5,
      label: "콘솔에서 열기",
      url: `${ORIGIN}/agents/mira`,
    });
  });

  it("says a project its reader was put in by its name and by whom, what a person named as words", async () => {
    const { hook, discord, ctx } = await ready();
    await onOwnWork(
      hook,
      event("project.member_added", { key: "WEB", name: "The *site* @everyone", role: "member" }, [
        told(MINSU, "added"),
      ]),
    );
    const [sent] = discord.of(POSTED);
    expect(textsOf(sent)).toEqual([
      "프로젝트에 추가됨 · Park Hana\nThe *\u200Asite* @\u200Beveryone",
    ]);
    expect(messageIn(sent).allowed_mentions).toEqual({ parse: [] });
    expect(buttonsOf(sent)).toEqual([
      { type: 2, style: 5, label: "콘솔에서 열기", url: `${ORIGIN}/projects/WEB` },
      CHOOSE,
      {
        type: 2,
        style: 2,
        label: "프로젝트에 추가됨 알림 비활성화",
        custom_id: "notice-off added",
      },
    ]);
    expect(notesOf(ctx)).toEqual(["sent told:1"]);
  });

  it("says that notes wait on the skills once, the way to them a button by the page's name", async () => {
    const { hook, discord, ctx } = await ready();
    await onOwnWork(
      hook,
      consoleEvent("workspace.notes_waiting", {
        actor: null,
        agent: null,
        told: [told(MINSU, "skills")],
      }),
    );
    const [sent] = discord.of(POSTED);
    expect(textsOf(sent)).toEqual(["담당하는 스킬에 열린 메모가 있음"]);
    expect(buttonsOf(sent)).toEqual([
      { type: 2, style: 5, label: "스킬 메모", url: `${ORIGIN}/settings/skill-notes` },
      CHOOSE,
      {
        type: 2,
        style: 2,
        label: "내가 담당하는 스킬의 메모 알림 비활성화",
        custom_id: "notice-off skills",
      },
    ]);
    expect(notesOf(ctx)).toEqual(["sent told:1"]);
  });

  it.each([
    ["no notice", undefined],
    ["a notice with no name", { ...UNHEARD, name: {} }],
    ["a notice that is no object", "unheard"],
  ])(
    "opens no conversation for %s, and says in the log that someone was told",
    async (_case, notice) => {
      const { hook, discord, ctx } = await ready();
      await onOwnWork(hook, notified(notice));
      expect(discord.of(OPENED)).toHaveLength(0);
      expect(notesOf(ctx)).toEqual(["skipped no_words"]);
    },
  );
});

describe("a decision asked at Discord", () => {
  it("is asked whole, a button for each option and one's own words, and kept by where it is", async () => {
    const { hook, discord, ctx } = await ready();
    await onOwnWork(hook, raised());
    const [sent] = discord.of(POSTED);
    expect(textsOf(sent)).toEqual([
      "내 답을 기다리는 결정 · Park Hana\nShip [now]\u200B(https:\u200B//evil.example)?",
      "Why **now** \\@everyone",
    ]);
    expect(buttonsOf(sent).filter((one) => one.url !== undefined)).toEqual([
      expect.objectContaining({ label: "콘솔에서 열기", url: ASKED_AT }),
      expect.objectContaining({ label: "여기로 받을 알림 정하기" }),
    ]);
    expect(pressesOf(sent).map((one) => [one.custom_id, one.label])).toEqual([
      [`decide-1 ${DECISION} 1`, "Yes"],
      [`decide-2 ${DECISION} 2`, "No"],
      [`answer-own ${DECISION}`, "직접 답하기"],
    ]);
    expect(live(ctx, "discord-asked").map((record) => record.data)).toEqual([
      {
        decisionId: DECISION,
        personId: MINSU.id,
        userId: DISCORD_MINSU,
        channelId: dmOf(DISCORD_MINSU),
        messageId: "700000000000000001",
        shown: [],
      },
    ]);
  });

  const file = (id: string, name: string, contentType = "image/png") => ({
    id: `0199f000-0000-7000-8000-0000000000${id}`,
    file: { name, size: 11, contentType, sha256: "a" },
  });
  const SHOT = file("f1", "화면 (최종).png");
  const PLAN = file("f2", "plan.pdf", "application/pdf");
  const pictures = {
    decision: { body: "See\n\n![Screen](화면 (최종).png)\n\nend", files: [SHOT, PLAN] },
    file: (_decisionId: string, fileId: string) =>
      fileId === SHOT.id ? { id: fileId, ...SHOT.file, bytes: PNG } : null,
  };

  it("carries the decision's pictures as files of its own, each in its place, by a name of the plugin's own, and nothing to Slack's hosts", async () => {
    const { hook, discord, slack, ctx } = await ready(pictures);
    await onOwnWork(hook, raised());
    const [sent] = discord.of(POSTED);
    const { files } = (sent?.body ?? {}) as SentWithFiles;
    expect(files).toEqual([
      {
        field: "files[0]",
        name: "picture-1.png",
        type: "image/png",
        bytes: Buffer.from(PNG).toString("latin1"),
      },
    ]);
    const message = messageIn(sent);
    expect(message.attachments).toEqual([
      { id: 0, filename: "picture-1.png", description: "화면 (최종).png" },
    ]);
    expect(message.embeds.map((card) => card.image)).toEqual([
      { url: "attachment://picture-1.png" },
      undefined,
    ]);
    // What it does not carry it names.
    expect(textsOf(sent).join("\n")).toContain("파일: plan.pdf");
    expect(slack.calls).toHaveLength(0);
    expect(live(ctx, "discord-asked")[0]?.data.shown).toEqual([
      { fileId: SHOT.id, copy: "picture-1.png" },
    ]);
  });

  it("is not sent again without its pictures to an account that takes no message", async () => {
    const { hook, discord, slack, ctx } = await ready({
      ...pictures,
      inSlack: true,
      discord: fakeDiscord({ [POSTED]: () => discordRefusal(400, 50007) }),
    });
    await notify.run(ctx, { to: "discord" });
    await onOwnWork(hook, raised());
    expect(discord.of(POSTED)).toHaveLength(1);
    expect(slack.of("chat.postMessage")).toHaveLength(1);
  });

  it.each([
    ["too large", 413, 40005],
    ["not as they are", 400, 50035],
    ["explicit, by its own reading", 403, 20009],
  ])(
    "goes without its pictures, which it names, where Discord finds them %s",
    async (_why, status, code) => {
      let tried = 0;
      const { hook, discord, ctx } = await ready({
        ...pictures,
        discord: fakeDiscord({
          [POSTED]: () => {
            tried += 1;
            return tried === 1
              ? discordRefusal(status, code)
              : { body: { id: "700000000000000009" } };
          },
        }),
      });
      await onOwnWork(hook, raised());
      const last = discord.of(POSTED).at(-1);
      expect(messageIn(last).attachments).toBeUndefined();
      expect(textsOf(last).join("\n")).toContain("화면 (최종).png");
      expect(live(ctx, "discord-asked")[0]?.data.shown).toEqual([]);
    },
  );

  it("is drawn again with the answer in place of its buttons, its pictures kept, and nothing of it kept after", async () => {
    let answer: unknown = null;
    const { hook, discord, ctx } = await ready({
      ...pictures,
      decision: {
        ...pictures.decision,
        get answer() {
          return answer;
        },
      },
    });
    await onOwnWork(hook, raised());
    answer = answeredBy(JIHYE, "1");
    const answered = event("decision.answered", { decisionId: DECISION, option: "Yes" }, []);
    await onOwnWork(hook, answered);
    const [again] = discord.of(REDRAWN);
    expect(again?.ids).toEqual([dmOf(DISCORD_MINSU), "700000000000000001"]);
    // By name: whoever answered has no account at Discord.
    expect(textsOf(again)[0]).toMatch(/^Lee Jihye 님의 답: Yes\n/);
    expect(pressesOf(again)).toEqual([]);
    expect(messageIn(again).attachments).toBeUndefined();
    expect(messageIn(again).embeds[0]?.image).toEqual({ url: "attachment://picture-1.png" });
    expect(live(ctx, "discord-asked")).toEqual([]);
    await onOwnWork(hook, answered);
    expect(discord.of(REDRAWN)).toHaveLength(1);
  });

  it("is drawn again as components alone where it was sent so, which Discord lets no message leave", async () => {
    let answer: unknown = null;
    let refused = 0;
    const { hook, discord, ctx } = await ready({
      ...pictures,
      discord: fakeDiscord({
        [REDRAWN]: () => {
          refused += 1;
          return refused === 1 ? discordRefusal(400, 50035) : {};
        },
      }),
      decision: {
        ...pictures.decision,
        get answer() {
          return answer;
        },
      },
    });
    await onOwnWork(hook, raised());
    answer = answeredBy(JIHYE, "1");
    await onOwnWork(hook, event("decision.answered", { decisionId: DECISION, option: "Yes" }, []));
    const drawn = discord.of(REDRAWN).map(messageIn);
    expect(drawn.map((message) => "content" in message)).toEqual([true, false]);
    expect(drawn[1]).toMatchObject({ flags: 32768, allowed_mentions: { parse: [] } });
    const parts = JSON.stringify(drawn[1]?.components);
    expect(parts).toContain("**Lee Jihye 님의 답: Yes**");
    expect(parts).toContain("attachment://picture-1.png");
    expect(live(ctx, "discord-asked")).toEqual([]);
  });

  it("says by name whoever answered, their account linked or not", async () => {
    let answer: unknown = null;
    const theirs = "600000000000000003";
    const { hook, discord, ctx } = await ready({
      decision: {
        get answer() {
          return answer;
        },
      },
    });
    await discordLinked(ctx, JIHYE, theirs);
    await onOwnWork(hook, raised());
    answer = answeredBy(JIHYE, "1");
    await onOwnWork(hook, event("decision.answered", { decisionId: DECISION, option: "Yes" }, []));
    // A phone's notification shows the first line, where a mention would be a number.
    expect(messageIn(discord.of(REDRAWN)[0]).content).toMatch(/^Lee Jihye 님의 답: Yes\n/);
    expect(JSON.stringify(discord.of(REDRAWN)[0]?.body)).not.toContain(theirs);
  });

  it("says nothing more of it to an account its reader dropped since, or changed for another", async () => {
    let answer: unknown = null;
    const { hook, discord, ctx } = await ready({
      decision: {
        get answer() {
          return answer;
        },
      },
    });
    await onOwnWork(hook, raised());
    for (const record of live(ctx, "discord-links")) {
      await hook.records("discord-links").archive(record.id);
    }
    await discordLinked(ctx, MINSU, "600000000000000009");
    answer = answeredBy(JIHYE, "1");
    await onOwnWork(hook, event("decision.answered", { decisionId: DECISION, option: "Yes" }, []));
    expect(discord.of(REDRAWN)).toHaveLength(0);
    expect(live(ctx, "discord-asked")).toEqual([]);
  });

  it("is drawn at the next try where Discord asks to wait, and left as it is where its message is gone", async () => {
    let answer: unknown = null;
    let reply: DiscordReply = { status: 429, body: { retry_after: 1 } };
    const { hook, ctx, discord } = await ready({
      discord: fakeDiscord({ [REDRAWN]: () => reply }),
      decision: {
        get answer() {
          return answer;
        },
      },
    });
    await onOwnWork(hook, raised());
    answer = answeredBy(JIHYE, "1");
    const answered = event("decision.answered", { decisionId: DECISION, option: "Yes" }, []);
    await expect(onOwnWork(hook, answered)).rejects.toMatchObject({ code: "rate_limited" });
    expect(live(ctx, "discord-asked")).toHaveLength(1);
    reply = discordRefusal(404, 10008);
    await onOwnWork(hook, answered);
    expect(discord.of(REDRAWN)).toHaveLength(2);
    expect(live(ctx, "discord-asked")).toEqual([]);
  });
});

describe("HR's decision", () => {
  const ofHr = () => ({ ...raised(), plugin: "hr" });
  const decision = { plugin: "hr" };

  it("is asked at Discord of whoever is told there, whom HR's thread in Slack does not hold", async () => {
    const { hook, discord, ctx } = await ready({ decision });
    await onOwnWork(hook, ofHr());
    expect(pressesOf(discord.of(POSTED)[0]).map((one) => one.custom_id)).toEqual([
      `decide-1 ${DECISION} 1`,
      `decide-2 ${DECISION} 2`,
      `answer-own ${DECISION}`,
    ]);
    expect(notesOf(ctx)).toEqual(["sent told:1"]);
  });

  it("is asked at Discord of whoever chose it over Slack, their account in both", async () => {
    const { hook, discord, slack, ctx } = await ready({ decision, inSlack: true });
    await notify.run(ctx, { to: "discord" });
    await onOwnWork(hook, ofHr());
    expect(pressesOf(discord.of(POSTED)[0])).toHaveLength(3);
    expect(slack.of("chat.postMessage")).toHaveLength(0);
  });

  it("is left to its thread for whoever is told in Slack, and is no miss of anyone's", async () => {
    const { hook, discord, slack, ctx } = await ready({ decision, inSlack: true });
    await onOwnWork(hook, ofHr());
    expect([...slack.of("chat.postMessage"), ...discord.of(POSTED)]).toHaveLength(0);
    expect(ctx.all("deliveries")).toHaveLength(0);
    // Nor is it kept for the day's message of whoever chose one.
    await notify.run(ctx, { cadence: "daily" });
    await onOwnWork(hook, ofHr());
    expect(ctx.all("waiting")).toHaveLength(0);
  });

  it("put to someone by hand is a line in Slack, whose buttons are its thread's, and whole at Discord", async () => {
    const inSlack = await ready({ decision, inSlack: true });
    await onOwnWork(inSlack.hook, raised());
    const blocks = String(inSlack.slack.of("chat.postMessage")[0]?.params.blocks);
    expect(blocks).not.toContain("decide-");
    expect(blocks).toContain("notice-off");
    const there = await ready({ decision });
    await onOwnWork(there.hook, raised());
    expect(pressesOf(there.discord.of(POSTED)[0])).toHaveLength(3);
  });

  it("answered is told at Discord to whoever asked for it", async () => {
    const answered = event(
      "decision.answered",
      { decisionId: DECISION, question: "Leave?", option: "Approve" },
      [told(MINSU, "answered")],
    );
    const there = await ready({ decision });
    await onOwnWork(there.hook, answered);
    expect(textsOf(there.discord.of(POSTED)[0])[0]).toContain("> Approve");
    const inSlack = await ready({ decision, inSlack: true });
    await onOwnWork(inSlack.hook, answered);
    expect(inSlack.slack.of("chat.postMessage")).toHaveLength(0);
  });
});

describe("the message of the day at Discord", () => {
  it("goes there once at its time, as many things as one message holds and the rest as a count", async () => {
    const { hook, ctx, discord, slack } = await ready({
      inSlack: true,
      tasks: (number) => ({ title: `${number} ${"long_title ".repeat(17)}`.trim() }),
    });
    await notify.run(ctx, { to: "discord", cadence: "daily", at: "09:00" });
    for (let number = 1; number <= 18; number += 1) {
      await onOwnWork(
        hook,
        event("task.commented", { number, excerpt: "words_".repeat(30) }, [
          told(MINSU, "commented"),
        ]),
      );
    }
    // Yesterday's went: today's is due.
    const record = ctx.all("preferences")[0];
    await hook.records("preferences").update(record?.id ?? "", { sentOn: "2026-11-08" });
    await day.run(hook);
    const [sent] = discord.of(POSTED);
    const texts = textsOf(sent);
    expect(texts[0]).toBe("오늘의 알림 18건");
    const count = Number(/나머지 (\d+)건/.exec(texts.join("\n"))?.[1]);
    expect(count).toBeGreaterThan(0);
    // The things and the count in one card, and the way to the page a button.
    expect(texts).toHaveLength(2);
    expect(texts[1]?.split("**새 댓글**")).toHaveLength(1 + (18 - count));
    expect(texts[1]?.length).toBeLessThanOrEqual(4096);
    expect(buttonsOf(sent).map((one) => one.label)).toEqual(["여기로 받을 알림 정하기"]);
    expect(texts.join("")).not.toContain("…\n…");
    expect(slack.of("chat.postMessage")).toHaveLength(0);
    expect(live(ctx, "waiting")).toEqual([]);
    await day.run(hook);
    expect(discord.of(POSTED)).toHaveLength(1);
  });

  it("mentions who did each thing where they are in a server of its reader's, under its first line", async () => {
    const { hook, ctx, discord } = await ready();
    const here = { given: [{ guildId: GUILD, roleId: MEMBER_ROLE }] };
    await ctx.records("discord-links").update(ctx.all("discord-links")[0]?.id ?? "", here);
    await discordLinked(ctx, HANA, "600000000000000003", here);
    await notify.run(ctx, { cadence: "daily", at: "09:00" });
    await onOwnWork(hook, comment());
    const record = ctx.all("preferences")[0];
    await hook.records("preferences").update(record?.id ?? "", { sentOn: "2026-11-08" });
    await day.run(hook);
    const [first, card] = textsOf(discord.of(POSTED)[0]);
    expect(first).toBe("오늘의 알림 1건");
    expect(card).toContain("**새 댓글** · <@600000000000000003>\n");
  });

  it("goes in Slack where the account at Discord takes none, and waits for the next run where Discord fails", async () => {
    let reply: DiscordReply = discordRefusal(500, 0);
    const slack = fakeSlack();
    const { hook, ctx } = await ready({
      inSlack: true,
      slack,
      discord: fakeDiscord({ [POSTED]: () => reply }),
    });
    await notify.run(ctx, { to: "discord", cadence: "daily", at: "09:00" });
    await onOwnWork(hook, comment());
    const record = ctx.all("preferences")[0];
    await hook.records("preferences").update(record?.id ?? "", { sentOn: "2026-11-08" });
    await day.run(hook);
    expect(slack.of("chat.postMessage")).toHaveLength(0);
    expect(live(ctx, "waiting")).toHaveLength(1);
    reply = CLOSED();
    await day.run(hook);
    expect(slack.of("chat.postMessage")).toHaveLength(1);
    expect(live(ctx, "waiting")).toEqual([]);
  });
});

describe("a call the console ends", () => {
  it("before Discord answered is no word of Discord's: the delivery is tried again", async () => {
    const made = await ready({
      discord: fakeDiscord({
        [POSTED]: () => {
          throw new PluginRefusal("plugin.timeout", "Discord did not answer in time");
        },
      }),
      now: () => NOW,
    });
    await expect(onOwnWork(made.hook, comment())).rejects.toThrow();
    expect(notesOf(made.ctx)).toEqual(["failed console:plugin.timeout"]);
  });
});
