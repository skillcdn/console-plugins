// The endpoint Discord posts to. A request is taken only where its signature holds with the
// application's public key, over the timestamp and the body as they were sent, and is not old:
// anything else is answered 401 before a word of it is read. It answers Discord's check of the
// address, and `/link`: to whoever typed it and nobody else, where to link their account, or,
// linked already, the server's role given now. It answers the request and writes nothing besides.
import { PluginRefusal } from "@skillcdn/console/plugin";
import type { TestContext } from "@skillcdn/console/plugin/testing";
import { describe, expect, it } from "vitest";
import { discordEndpoint } from "../index.js";
import {
  BOSS,
  CONSOLE,
  DISCORD_MINSU,
  DISCORD_ON,
  discordLinked,
  discordMade,
  discordRefusal,
  discordServerOf,
  fakeDiscord,
  GUILD,
  HANA,
  live,
  MEMBER_ROLE,
  MINSU,
  NOW,
  NURI,
  OTHER_GUILD,
  PUBLIC_URL,
  setup as plain,
  type SetupOptions,
  signedInteraction,
  strangerKey,
} from "../test-fakes.js";

const setup = (options: SetupOptions = {}) =>
  plain({
    capabilities: DISCORD_ON,
    people: [MINSU, BOSS, HANA, NURI],
    caller: CONSOLE,
    ...options,
  });
const ROLE_GIVEN = "PUT /guilds/:id/members/:id/roles/:id";
const PAGE = `${PUBLIC_URL}/plugins/messenger/discord`;
const PING = { type: 1 };
/** `/link` as Discord sends it from a server, typed by Minsu's account unless said. */
const link = (more: Record<string, unknown> = {}) => ({
  type: 2,
  guild_id: GUILD,
  locale: "en-US",
  member: { user: { id: DISCORD_MINSU } },
  data: { name: "link" },
  ...more,
});
type Request = Omit<ReturnType<typeof signedInteraction>, "headers"> & {
  readonly headers: Readonly<Record<string, string>>;
};
const sent = (ctx: TestContext, request: Request) => discordEndpoint.run(ctx, request);
const saidTo = (answer: Awaited<ReturnType<typeof sent>>): string =>
  String((answer.body as { data?: { content?: unknown } } | undefined)?.data?.content);

describe("what Discord sends", () => {
  it("comes to a webhook's endpoint that takes a POST and reads the two headers Discord signs with", () => {
    expect(discordEndpoint).toMatchObject({
      auth: "webhook",
      methods: ["POST"],
      headers: ["x-signature-ed25519", "x-signature-timestamp"],
    });
  });

  it("is answered when it checks that the address answers", async () => {
    const { ctx, discord } = setup();
    await discordMade(ctx);
    expect(await sent(ctx, signedInteraction(PING))).toEqual({
      status: 200,
      headers: { "content-type": "application/json" },
      body: { type: 1 },
    });
    expect(discord.calls).toHaveLength(0);
  });

  it.each([
    ["signed with another key", () => signedInteraction(link(), { key: strangerKey() })],
    [
      "whose body is not the one signed",
      () => ({ ...signedInteraction(PING), body: JSON.stringify(link()) }),
    ],
    [
      "whose timestamp is not the one signed",
      () => {
        const request = signedInteraction(link());
        return {
          ...request,
          headers: {
            ...request.headers,
            "x-signature-timestamp": String(Math.floor(NOW.getTime() / 1000) + 1),
          },
        };
      },
    ],
    [
      "signed six minutes ago",
      () => signedInteraction(link(), { at: new Date(NOW.getTime() - 6 * 60 * 1000) }),
    ],
    [
      "signed six minutes ahead",
      () => signedInteraction(link(), { at: new Date(NOW.getTime() + 6 * 60 * 1000) }),
    ],
    ["with a signature that is no signature", () => signedInteraction(link(), { signature: "zz" })],
    [
      "with a signature of the wrong length",
      () => signedInteraction(link(), { signature: "ab".repeat(63) }),
    ],
    ["with no signature at all", () => ({ ...signedInteraction(link()), headers: {} })],
  ])("is refused with 401 %s, and nothing of it is read", async (_what, request) => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    const before = JSON.stringify(ctx.all("discord-links"));
    expect(await sent(ctx, request())).toEqual({
      status: 401,
      headers: { "content-type": "application/json" },
      body: { error: "invalid_signature" },
    });
    expect(discord.calls).toHaveLength(0);
    expect(JSON.stringify(ctx.all("discord-links"))).toBe(before);
  });

  it("is refused with 401 before the application is read, whatever it is signed with", async () => {
    const { ctx } = setup();
    expect((await sent(ctx, signedInteraction(PING))).status).toBe(401);
  });

  it.each([
    ["words", "link me"],
    ["a list", [1, 2]],
    ["a kind that is no number", { type: "PING" }],
    ["an account whose id is no id", link({ member: { user: { id: "../@me" } } })],
    ["a command whose name is far too long", link({ data: { name: "l".repeat(500) } })],
  ])("is answered 400 where what was signed is %s", async (_what, payload) => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    expect(await sent(ctx, signedInteraction(payload))).toMatchObject({
      status: 400,
      body: { error: "no_interaction" },
    });
    expect(discord.calls).toHaveLength(0);
  });
});

describe("/link", () => {
  it("tells whoever typed it, alone, where to link their account on the console", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    const answer = await sent(ctx, signedInteraction(link()));
    expect(answer).toMatchObject({
      status: 200,
      body: { type: 4, data: { flags: 64, allowed_mentions: { parse: [] } } },
    });
    expect(saidTo(answer)).toContain(PAGE);
    // Nothing is linked from Discord's side: the sign-in begins on the console, as oneself.
    expect(live(ctx, "discord-links")).toHaveLength(0);
    expect(live(ctx, "discord-states")).toHaveLength(0);
    expect(discord.calls).toHaveLength(0);
  });

  it("answers in the language Discord says its reader reads", async () => {
    const { ctx } = setup();
    await discordServerOf(ctx);
    const answer = await sent(ctx, signedInteraction(link({ locale: "ko" })));
    expect(saidTo(answer)).toMatch(/^이 계정은 아직 콘솔과 연결되지 않았습니다/u);
  });

  it("names the page where the console has no address to say", async () => {
    const { ctx } = setup({ url: null });
    await discordServerOf(ctx);
    expect(saidTo(await sent(ctx, signedInteraction(link())))).toContain("My Discord account");
  });

  it("gives someone linked the server's role now, and says it is theirs", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    const answer = await sent(ctx, signedInteraction(link()));
    expect(discord.of(ROLE_GIVEN).map((call) => call.ids)).toEqual([
      [GUILD, DISCORD_MINSU, MEMBER_ROLE],
    ]);
    expect(saidTo(answer)).toContain("this server's role is yours");
    expect(live(ctx, "discord-links")[0]?.data.given).toEqual([
      { guildId: GUILD, roleId: MEMBER_ROLE },
    ]);
    // Asked again, there is nothing left to give.
    await sent(ctx, signedInteraction(link()));
    expect(discord.of(ROLE_GIVEN)).toHaveLength(1);
  });

  it("says the role could not be given where the bot may not, and notes it on the server", async () => {
    const discord = fakeDiscord({ [ROLE_GIVEN]: () => discordRefusal(403, 50013) });
    const { ctx } = setup({ discord });
    await discordServerOf(ctx);
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    const answer = await sent(ctx, signedInteraction(link()));
    expect(saidTo(answer)).toContain("could not be given yet");
    expect(live(ctx, "discord-servers")[0]?.data.problem).toBe("role_order");
  });

  it("gives the role again to who left the server and came back, and touches no other server", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    await discordServerOf(ctx, { guildId: OTHER_GUILD });
    await discordLinked(ctx, MINSU, DISCORD_MINSU, {
      given: [{ guildId: GUILD, roleId: MEMBER_ROLE }],
    });
    expect(saidTo(await sent(ctx, signedInteraction(link())))).toContain("role is yours");
    expect(discord.of(ROLE_GIVEN).map((call) => call.ids[0])).toEqual([GUILD]);
  });

  it("says a server names no role, and that the account is linked, where there is none to give", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx, { memberRoleId: null });
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    expect(saidTo(await sent(ctx, signedInteraction(link())))).toContain("names no role");
    expect(discord.calls).toHaveLength(0);
  });

  it.each([
    ["a server nobody accepted", { guild_id: OTHER_GUILD }],
    [
      "a conversation with the bot",
      { guild_id: undefined, member: undefined, user: { id: DISCORD_MINSU } },
    ],
  ])("says only that the account is linked, typed in %s", async (_what, more) => {
    const { ctx } = setup();
    await discordServerOf(ctx);
    await discordServerOf(ctx, { guildId: OTHER_GUILD, state: "pending" });
    await discordLinked(ctx, MINSU, DISCORD_MINSU, {
      given: [{ guildId: GUILD, roleId: MEMBER_ROLE }],
    });
    expect(saidTo(await sent(ctx, signedInteraction(link(more))))).toBe(
      "Your account here is linked to the console.",
    );
  });

  it("says it did not go through where Discord asks to wait, and leaves the link as it was", async () => {
    const discord = fakeDiscord({
      [ROLE_GIVEN]: () => ({ status: 429, body: { retry_after: 2 } }),
    });
    const { ctx } = setup({ discord });
    await discordServerOf(ctx);
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    const answer = await sent(ctx, signedInteraction(link()));
    expect(answer.status).toBe(200);
    expect(saidTo(answer)).toContain("did not go through");
    expect(live(ctx, "discord-links")[0]?.data.given).toEqual([]);
  });

  it.each([
    ["another command", link({ data: { name: "unlink" } })],
    ["a button that is none of the plugin's", { ...link(), type: 3, data: { custom_id: "x" } }],
    ["a command with no name", link({ data: {} })],
  ])(
    "answers %s that it has nothing by that name, to its presser alone",
    async (_what, payload) => {
      const { ctx, discord } = setup();
      await discordServerOf(ctx);
      await discordLinked(ctx, MINSU, DISCORD_MINSU);
      const answer = await sent(ctx, signedInteraction(payload));
      expect(answer).toMatchObject({ status: 200, body: { type: 4, data: { flags: 64 } } });
      expect(saidTo(answer)).toMatch(/nothing by that name|그런 이름의 기능이 없습니다/);
      expect(discord.calls).toHaveLength(0);
    },
  );
});

describe("what is pressed in a message", () => {
  const DECISION = "0199b000-0000-7000-8000-00000000d009";
  const ASKED_AT = `${PUBLIC_URL}/decisions/${DECISION}`;
  const MESSAGE = "700000000000000001";
  const DM = "900000000000000001";
  const WAITS = {
    id: DECISION,
    plugin: null,
    question: "Ship [it](https://evil.example)?",
    body: "Why",
    answer: null,
    options: [
      { id: "1", label: "Yes", key: "yes" },
      { id: "2", label: "No" },
      { id: "3", label: "Someone's own", own: true },
    ],
  };
  /** A press as Discord sends it from a direct message: the account, the message and what was pressed. */
  const press = (custom_id: string, more: Record<string, unknown> = {}) =>
    signedInteraction({
      type: 3,
      locale: "ko",
      user: { id: DISCORD_MINSU },
      message: { id: MESSAGE },
      data: { custom_id, component_type: 2 },
      ...more,
    });
  /** The form of an answer in one's own words, sent. */
  const form = (own: string, note = "", custom_id = `answer-own ${DECISION}`) =>
    press("", {
      type: 5,
      data: {
        custom_id,
        components: [
          { type: 10, id: 1 },
          { type: 18, id: 2, component: { type: 4, custom_id: "own", value: own } },
          { type: 18, id: 4, component: { type: 4, custom_id: "note", value: note } },
        ],
      },
    });

  /** Minsu linked, and the message that asks the decision of them kept as it was sent. */
  async function ready(
    options: SetupOptions & {
      readonly decision?: Record<string, unknown> | null;
      readonly linked?: boolean;
    } = {},
  ) {
    const { decision, linked = true, ...around } = options;
    const made = setup({
      ...around,
      board: {
        decisions: { get: async () => (decision === null ? null : { ...WAITS, ...decision }) },
      },
    });
    await discordServerOf(made.ctx);
    if (linked) {
      await discordLinked(made.ctx, MINSU, DISCORD_MINSU);
    }
    await made.ctx.records("discord-asked").create({
      decisionId: DECISION,
      personId: MINSU.id,
      userId: DISCORD_MINSU,
      channelId: DM,
      messageId: MESSAGE,
      shown: [],
    });
    return made;
  }
  type Drawn = {
    readonly type: number;
    readonly data: {
      readonly content?: string;
      readonly flags?: number;
      readonly custom_id?: string;
      readonly components?: readonly {
        readonly type: number;
        readonly content?: string;
        readonly component?: { readonly custom_id: string };
        readonly components?: readonly { readonly url?: string }[];
      }[];
    };
  };
  const bodyOf = (answer: Awaited<ReturnType<typeof sent>>) => answer.body as unknown as Drawn;
  const drawnIn = (answer: Awaited<ReturnType<typeof sent>>) => bodyOf(answer).data.content;
  const alone = (answer: Awaited<ReturnType<typeof sent>>) => {
    expect(answer).toMatchObject({
      status: 200,
      body: { type: 4, data: { flags: 64, allowed_mentions: { parse: [] } } },
    });
    return saidTo(answer);
  };

  it("answers the decision for whoever pressed, by the option's key, and draws the message again in the answer itself", async () => {
    const { ctx, answered, discord } = await ready();
    const answer = await sent(ctx, press(`decide-1 ${DECISION} 1`));
    expect(answered).toEqual([
      { decisionId: DECISION, answer: { optionKey: "yes" }, for: MINSU.id },
    ]);
    expect(bodyOf(answer).type).toBe(7);
    expect(drawnIn(answer)).toBe("내 답: Yes\nShip [it]\u200B(https:\u200B//evil.example)?");
    // What was pressed is gone, and the ways to the console stay.
    const left = bodyOf(answer).data.components?.flatMap((row) => row.components ?? []);
    expect(left?.map((one) => one.url)).toEqual([
      ASKED_AT,
      "https://console.example.test/plugins/messenger/notifications",
    ]);
    // Within the answer: nothing is asked of Discord while it waits three seconds.
    expect(discord.calls).toHaveLength(0);
    await sent(ctx, press(`decide-2 ${DECISION} 2`));
    expect(answered[1]?.answer).toEqual({ option: "No" });
  });

  it("draws again, and answers nothing, where someone answered it already", async () => {
    const { ctx, answered } = await ready({
      decision: { answer: { option: "2", by: { id: BOSS.id, login: BOSS.login, name: "Boss" } } },
    });
    for (const pressed of [`decide-1 ${DECISION} 1`, `answer-own ${DECISION}`]) {
      const answer = await sent(ctx, press(pressed));
      expect(bodyOf(answer).type).toBe(7);
      expect(drawnIn(answer)).toContain("Boss 님의 답: No\n");
    }
    expect(bodyOf(await sent(ctx, form("Mine"))).type).toBe(7);
    expect(answered).toEqual([]);
  });

  it("draws one sent as components alone as that again, by the message's own flags", async () => {
    const { ctx } = await ready();
    const message = { id: MESSAGE, flags: 32768 };
    const answer = await sent(ctx, press(`decide-1 ${DECISION} 1`, { message }));
    const { type, data } = bodyOf(answer);
    expect([type, data.flags, data.content]).toEqual([7, 32768, undefined]);
    expect(data.components?.[0]?.content).toContain("**내 답: Yes**");
  });

  it("keeps the pictures the message shows, those of the presser's own message alone", async () => {
    const files = [
      {
        id: "0199f000-0000-7000-8000-0000000000f1",
        file: { name: "hud.png", size: 11, contentType: "image/png" },
      },
    ];
    const { ctx } = await ready({ decision: { files } });
    const kept = ctx.all("discord-asked")[0];
    const shown = [{ fileId: files[0]?.id, copy: "picture-1.png" }];
    await ctx.records("discord-asked").update(kept?.id ?? "", { shown });
    const answer = await sent(ctx, press(`decide-1 ${DECISION} 1`));
    expect(JSON.stringify(answer.body)).toContain("attachment://picture-1.png");
    const other = await sent(
      ctx,
      press(`decide-1 ${DECISION} 1`, { message: { id: "700000000000000008" } }),
    );
    expect(JSON.stringify(other.body)).not.toContain("attachment://");
  });

  it("opens a form for one's own words, and answers with what it is sent", async () => {
    const { ctx, answered } = await ready();
    const opened = bodyOf(await sent(ctx, press(`answer-own ${DECISION}`)));
    expect(opened.type).toBe(9);
    expect(opened.data.custom_id).toBe(`answer-own ${DECISION}`);
    expect(opened.data.components?.map((one) => one.component?.custom_id ?? one.content)).toEqual([
      "**Ship \\[it\\]\\(https://evil.example)?**",
      "own",
      "note",
    ]);
    const answer = await sent(ctx, form("  Next\nweek ", "Because\nof the copy"));
    expect(answered).toEqual([
      {
        decisionId: DECISION,
        answer: { own: "Next week", note: "Because\nof the copy" },
        for: MINSU.id,
      },
    ]);
    expect(bodyOf(answer).type).toBe(7);
    expect(drawnIn(answer)).toContain("내 답: Next week\n");
  });

  it("says in words why a form answers nothing", async () => {
    const { ctx, answered } = await ready();
    expect(alone(await sent(ctx, form("   ")))).toContain("답을 먼저");
    expect(alone(await sent(ctx, form("x".repeat(121))))).toContain("120자");
    expect(answered).toEqual([]);
  });

  it("answers for nobody where the account is no member's, and says where to link it", async () => {
    const { ctx, answered } = await ready({ linked: false });
    for (const request of [
      press(`decide-1 ${DECISION} 1`),
      form("Mine"),
      press("notice-off moved"),
    ]) {
      expect(alone(await sent(ctx, request))).toContain(PAGE);
    }
    // An agent account's bot presses nothing for the account.
    await discordLinked(ctx, { ...NURI, kind: "agent" }, DISCORD_MINSU);
    expect(alone(await sent(ctx, press(`decide-1 ${DECISION} 1`)))).toContain(PAGE);
    expect(answered).toEqual([]);
    expect(ctx.all("preferences")).toHaveLength(0);
  });

  it("says to the presser alone what the console refuses: not theirs, gone, no such option, or not gone through", async () => {
    const refusing = (code: string) =>
      ready({
        answer: () => {
          throw new PluginRefusal(code, "refused");
        },
      });
    const notTheirs = await refusing("plugin.forbidden");
    expect(alone(await sent(notTheirs.ctx, press(`decide-1 ${DECISION} 1`)))).toMatch(
      /여기서 답할 수 없습니다.*\[.+\]\(https:\/\/console\.example\.test\/decisions\)/,
    );
    const gone = await ready({ decision: null });
    expect(alone(await sent(gone.ctx, press(`decide-1 ${DECISION} 1`)))).toContain(
      "여기서 답할 수 없습니다",
    );
    const failing = await refusing("plugin.failed");
    expect(alone(await sent(failing.ctx, form("Mine")))).toContain("전달되지 않았습니다");
    const { ctx, answered } = await ready();
    // An option of someone else's own words is none to press.
    for (const id of ["9", "3"]) {
      expect(alone(await sent(ctx, press(`decide-1 ${DECISION} ${id}`)))).toContain(
        "전달되지 않았습니다",
      );
    }
    expect(answered).toEqual([]);
  });

  it.each([
    "",
    "decide-1",
    `decide-1 ${DECISION}`,
    `decide-1 ${DECISION} 1 more`,
    `decide-1 ${DECISION} ../1`,
    "decide-1 not-a-decision 1",
    `approve ${DECISION}`,
    "notice-off everything",
    "answer-own ../decisions",
  ])("takes %j for nothing of the plugin's", async (custom_id) => {
    const { ctx, answered } = await ready();
    expect(alone(await sent(ctx, press(custom_id)))).toContain("그런 이름의 기능이 없습니다");
    expect(answered).toEqual([]);
    expect(ctx.all("preferences")).toHaveLength(0);
  });

  it("turns the kind off for whoever pressed, and says so to them alone, with the way to choose", async () => {
    const { ctx } = await ready();
    expect(alone(await sent(ctx, press("notice-off commented")))).toBe(
      `이제 댓글 알림을 여기로 보내지 않습니다. 콘솔의 알림 목록에는 그대로 남습니다. [여기로 받을 알림 정하기](${PUBLIC_URL}/plugins/messenger/notifications)`,
    );
    expect(ctx.all("preferences")[0]?.data).toMatchObject({
      personId: MINSU.id,
      off: ["commented"],
    });
  });

  it("is refused with 401 where the signature does not hold, whatever is pressed", async () => {
    const { ctx, answered } = await ready();
    const request = press(`decide-1 ${DECISION} 1`);
    const forged = { ...request, body: request.body.replace('"1"', '"2"').replace(' 1"', ' 2"') };
    expect((await sent(ctx, forged)).status).toBe(401);
    expect(answered).toEqual([]);
  });
});
