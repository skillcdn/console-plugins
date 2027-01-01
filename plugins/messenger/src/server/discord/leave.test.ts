// Leave asked for at Discord: the server's command answers whoever typed it, alone, with their own
// leave as HR says it for them; a kind's button opens its form, and what is sent is HR's `request`
// for them, as a leave's button and form are its `cancel`; what HR refuses is said to them with
// what they wrote and a button that fills the form again; and nobody reads, asks for or cancels
// another's, whatever a press carries. Every answer stays within what Discord takes.
import { PluginRefusal } from "@skillcdn/console/plugin";
import type { TestContext } from "@skillcdn/console/plugin/testing";
import { describe, expect, it } from "vitest";
import { discordEndpoint, discordServer, onLifecycle } from "../index.js";
import {
  BOSS,
  brief,
  CONSOLE,
  connected,
  DISCORD_AGENT_BOT,
  DISCORD_MINSU,
  DISCORD_ON,
  discordLinked,
  discordRefusal,
  discordServerOf,
  fakeDiscord,
  fakeHr,
  GUILD,
  HANA,
  JIHYE,
  KEEPER_ADMIN,
  linked,
  live,
  MINSU,
  NOW,
  NURI,
  OTHER_GUILD,
  PUBLIC_URL,
  setup as plain,
  type SetupOptions,
  signedInteraction,
} from "../test-fakes.js";
import { keepDiscord } from "./keep.js";
import { dayOf } from "./leave.js";

const REQUEST = "0199c000-0000-7000-8000-0000000000a1";
const EPHEMERAL = 64;

const view = (request: Record<string, unknown> = {}, more: Record<string, unknown> = {}) => ({
  id: REQUEST,
  person: brief(MINSU),
  request: {
    type: "annual",
    from: "2026-11-20",
    to: "2026-11-20",
    part: "none",
    days: 1,
    reason: "",
    state: "approved",
    late: false,
    note: null,
    decisionId: null,
    cancelDecisionId: null,
    ...request,
  },
  recordedBy: null,
  decidedBy: null,
  line: [],
  asked: [],
  cancellable: true,
  cancellation: "decision",
  cancelDeciders: [brief(JIHYE)],
  ...more,
});

type Hr = Parameters<typeof fakeHr>[0];
/** Minsu linked at Discord, in a server an administrator accepted, HR as `hr` has it. */
async function ready(hr: Hr = {}, options: SetupOptions = {}) {
  const made = plain({
    capabilities: [...DISCORD_ON, "plugins:hr"],
    people: [MINSU, BOSS, HANA, NURI],
    caller: CONSOLE,
    hr: fakeHr(hr),
    ...options,
  });
  await discordServerOf(made.ctx, { leaveCommand: true });
  await discordLinked(made.ctx, MINSU, DISCORD_MINSU);
  return made;
}

/** Someone at Discord, by their account; Minsu unless said, in a server, reading Korean. */
const from = (userId = DISCORD_MINSU) => ({
  guild_id: GUILD,
  locale: "ko",
  member: { user: { id: userId } },
});
const typed = (userId?: string) => ({ type: 2, ...from(userId), data: { name: "time-off" } });
const pressed = (custom_id: string, userId?: string) => ({
  type: 3,
  ...from(userId),
  message: { id: "700000000000000001", flags: EPHEMERAL },
  data: { custom_id, component_type: 2 },
});
/** A form as Discord sends it back: a text in a value, a choice in values, words among them. */
const filled = (
  custom_id: string,
  fields: Readonly<Record<string, string | readonly string[]>>,
  userId?: string,
) => ({
  type: 5,
  ...from(userId),
  message: { id: "700000000000000001", flags: EPHEMERAL },
  data: {
    custom_id,
    components: [
      { type: 10, id: 1 },
      ...Object.entries(fields).map(([id, value]) => ({
        type: 18,
        component:
          typeof value === "string"
            ? { type: 4, custom_id: id, value }
            : { type: 3, custom_id: id, values: value },
      })),
    ],
  },
});

interface Button {
  readonly custom_id?: string;
  readonly label: string;
  readonly url?: string;
}
interface Field {
  readonly type: number;
  readonly content?: string;
  readonly label?: string;
  readonly component?: {
    readonly custom_id: string;
    readonly value?: string;
    readonly required: boolean;
    readonly options?: readonly { readonly value: string; readonly default?: boolean }[];
  };
}
interface Answered {
  readonly type: number;
  readonly data: {
    readonly content: string;
    readonly flags?: number;
    readonly allowed_mentions?: unknown;
    readonly embeds?: readonly { readonly description: string }[];
    readonly custom_id?: string;
    readonly title?: string;
    readonly components?: readonly unknown[];
  };
}
async function answerTo(ctx: TestContext, payload: unknown): Promise<Answered> {
  const answer = await discordEndpoint.run(ctx, signedInteraction(payload));
  expect(answer.status).toBe(200);
  return answer.body as unknown as Answered;
}
const buttonsOf = (answer: Answered) =>
  (answer.data.components ?? []).flatMap(
    (row) => (row as { readonly components: readonly Button[] }).components,
  );
const pressesOf = (answer: Answered) =>
  buttonsOf(answer).flatMap((one) => (one.custom_id === undefined ? [] : [one.custom_id]));
const fieldsOf = (answer: Answered) => (answer.data.components ?? []) as readonly Field[];
const fieldOf = (answer: Answered, id: string) =>
  fieldsOf(answer).find((one) => one.component?.custom_id === id)?.component;

describe("the command", () => {
  it("answers whoever typed it alone, with what they have left, their leave and the kinds", async () => {
    const { ctx, hr, discord } = await ready({ requests: [view()] });
    const answer = await answerTo(ctx, typed());
    expect(answer.type).toBe(4);
    expect(answer.data).toMatchObject({ flags: EPHEMERAL, allowed_mentions: { parse: [] } });
    expect(answer.data.content).toBe(
      [
        "**휴가**",
        "남은 휴가: 연차 12.5일",
        "",
        "**예정된 내 휴가**",
        "- **연차** · 11월 20일 (금) · 승인됨",
        "",
        "신청할 휴가를 고르세요.",
      ].join("\n"),
    );
    expect(buttonsOf(answer).map(({ label, custom_id, url }) => [label, custom_id ?? url])).toEqual(
      [
        ["병가", "leave-ask sick"],
        ["연차", "leave-ask annual"],
        ["보상휴가", "leave-ask comp"],
        ["취소: 연차 11월 20일 (금)", `leave-cancel ${REQUEST}`],
        ["콘솔에서 내 휴가 보기", `${PUBLIC_URL}/plugins/hr/leave`],
      ],
    );
    // Everything of it asked of HR as them, and nothing said at Discord besides the answer.
    expect(new Set(hr.calls.map((call) => call.as))).toEqual(new Set([MINSU.id]));
    expect(discord.calls).toHaveLength(0);
  });

  it("tells an account linked to nobody, and a bot, where to link, and asks HR nothing", async () => {
    const { ctx, hr } = await ready();
    await discordLinked(ctx, NURI, DISCORD_AGENT_BOT, { kind: "agent" });
    for (const who of ["600000000000000099", DISCORD_AGENT_BOT]) {
      const answer = await answerTo(ctx, typed(who));
      expect(answer.data.content).toContain(`${PUBLIC_URL}/plugins/messenger/discord`);
      expect(answer.data.flags).toBe(EPHEMERAL);
    }
    expect(hr.calls).toHaveLength(0);
  });

  it.each([
    ["HR is off", { absent: true }, "Discord에서 휴가를 신청할 수 없습니다"],
    ["HR is before the one read", { version: "0.11.4" }, "Discord에서 휴가를 신청할 수 없습니다"],
    ["HR keeps no leave for them", { enrolled: false }, "휴가 대상으로 등록되어 있지 않아"],
  ])("says why nothing can be asked for where %s, and offers no kind", async (_what, hr, said) => {
    const { ctx } = await ready(hr);
    const answer = await answerTo(ctx, typed());
    expect(answer.data.content).toContain(said);
    expect(pressesOf(answer)).toEqual([]);
    expect(buttonsOf(answer)[0]?.url).toContain("/plugins/hr/leave");
  });

  it("lists five of their leave and says how many more, and draws no name as markup", async () => {
    const many = Array.from({ length: 8 }, (_, day) =>
      view(
        {
          from: `2026-12-0${day + 1}`,
          to: `2026-12-0${day + 1}`,
          type: "**@everyone** [x](https://evil.test)",
        },
        { id: `leave-${day}` },
      ),
    );
    const { ctx } = await ready({ requests: many });
    const answer = await answerTo(ctx, typed());
    expect(pressesOf(answer).filter((one) => one.startsWith("leave-cancel"))).toHaveLength(5);
    expect(answer.data.content).toContain("-# 외 3건은 콘솔에서 볼 수 있습니다.");
    expect(answer.data.content).not.toContain("[x](https");
    expect(answer.data.content).not.toContain("**@everyone**");
    expect(answer.data.components?.length).toBeLessThanOrEqual(5);
    expect(answer.data.content.length).toBeLessThanOrEqual(2000);
    for (const one of buttonsOf(answer)) {
      expect(one.label.length).toBeLessThanOrEqual(80);
    }
  });
});

describe("a kind's form", () => {
  it("holds its rules, the days, the parts its unit has and a reason, today filled in", async () => {
    const { ctx } = await ready();
    const form = await answerTo(ctx, pressed("leave-ask annual"));
    expect(form.type).toBe(9);
    expect(form.data).toMatchObject({ custom_id: "leave-send annual", title: "연차" });
    expect(fieldsOf(form)[0]).toMatchObject({
      type: 10,
      content: "Annual leave rules, in a sentence.",
    });
    expect(fieldOf(form, "from")).toMatchObject({ value: "2026-11-09", required: true });
    expect(fieldOf(form, "to")).toMatchObject({ required: false });
    expect(fieldOf(form, "to")).not.toHaveProperty("value");
    expect(fieldOf(form, "part")?.options?.map((one) => one.value)).toEqual([
      "am",
      "pm",
      "q1",
      "q2",
      "q3",
      "q4",
    ]);
    expect(fieldOf(form, "reason")).toMatchObject({ required: false });
    expect(fieldsOf(form)).toHaveLength(5);
  });

  it("asks a reason where the kind does, none where it keeps none, and no part of whole days", async () => {
    const { ctx } = await ready();
    const sick = await answerTo(ctx, pressed("leave-ask sick"));
    expect(fieldOf(sick, "reason")).toMatchObject({ required: true });
    expect(fieldOf(sick, "part")).toBeUndefined();
    const comp = await answerTo(ctx, pressed("leave-ask comp"));
    expect(fieldOf(comp, "reason")).toBeUndefined();
    expect(fieldOf(comp, "part")?.options).toHaveLength(2);
  });

  it("is not opened for a kind that is not offered, or none", async () => {
    const { ctx, hr } = await ready();
    const gone = await answerTo(ctx, pressed("leave-ask retired"));
    expect(gone.type).toBe(4);
    expect(gone.data.content).toContain("이제 신청할 수 없는");
    const before = hr.calls.length;
    for (const carried of ["leave-ask", "leave-ask ../x", "leave-what annual", "leave-see x"]) {
      expect((await answerTo(ctx, pressed(carried))).type).toBe(4);
    }
    expect(hr.calls).toHaveLength(before);
  });
});

describe("a kind's form, sent", () => {
  it("requests the leave for them, and says in the message whom it waits for", async () => {
    const { ctx, hr } = await ready({
      request: () => ({
        text: "Requested.",
        request: view({ state: "requested", part: "am" }, { asked: [brief(JIHYE)] }),
        waiting: null,
      }),
    });
    const answer = await answerTo(
      ctx,
      filled("leave-send annual", { from: "2026. 11. 20", to: "", part: ["am"], reason: " Trip " }),
    );
    expect(hr.calls.find((call) => call.name === "request")).toEqual({
      as: MINSU.id,
      name: "request",
      input: { type: "annual", from: "2026-11-20", part: "am", reason: "Trip" },
    });
    expect(answer.type).toBe(7);
    expect(answer.data.content).toMatch(/^휴가를 신청했습니다\. Lee Jihye 님이 결재합니다\.\n/);
    expect(answer.data.content).toContain("**연차** · 11월 20일 (금), 오전");
    expect(answer.data.content).not.toContain("Trip");
    expect(pressesOf(answer)).toEqual(["leave-see"]);
    // The way back draws the whole again in the same message.
    const back = await answerTo(ctx, pressed("leave-see"));
    expect(back.type).toBe(7);
    expect(pressesOf(back)).toContain("leave-ask annual");
  });

  it("says a leave approved at once so, and one whose answer is not read as asked for", async () => {
    const approved = await ready({ request: () => ({ text: "", request: view() }) });
    const sent = filled("leave-send annual", { from: "20261120", to: "2026/11/21" });
    expect((await answerTo(approved.ctx, sent)).data.content).toMatch(/^휴가가 승인되었습니다\./);
    expect(approved.hr.calls.find((call) => call.name === "request")?.input).toEqual({
      type: "annual",
      from: "2026-11-20",
      to: "2026-11-21",
    });
    const unread = await ready();
    expect((await answerTo(unread.ctx, sent)).data.content).toBe("휴가를 신청했습니다.");
  });

  it("says what HR refuses to them alone, with the reason they wrote and a form filled again", async () => {
    const { ctx } = await ready({
      request: () => {
        throw new PluginRefusal("plugin.hr.overlap", "이미 *휴가*가 있는 날입니다.");
      },
    });
    const answer = await answerTo(
      ctx,
      filled("leave-send annual", {
        from: "2026-11-20",
        to: "",
        part: ["q2"],
        reason: "Line one\n@everyone [x](https://evil.test)",
      }),
    );
    expect(answer.type).toBe(4);
    expect(answer.data.flags).toBe(EPHEMERAL);
    expect(answer.data.content).toContain("이미 \\*휴가\\*가 있는 날입니다.");
    expect(answer.data.embeds?.[0]?.description).toContain("Line one\n");
    expect(JSON.stringify(answer.data)).not.toContain("[x](https");
    expect(pressesOf(answer)).toEqual(["leave-ask annual 2026-11-20 - q2"]);
    const again = await answerTo(ctx, pressed("leave-ask annual 2026-11-20 - q2"));
    expect(fieldOf(again, "from")?.value).toBe("2026-11-20");
    expect(fieldOf(again, "to")).not.toHaveProperty("value");
    expect(fieldOf(again, "part")?.options?.filter((one) => one.default === true)).toMatchObject([
      { value: "q2" },
    ]);
  });

  it("asks HR nothing of a day that is none, a last day before the first, or a part that is none", async () => {
    const { ctx, hr } = await ready();
    for (const [fields, said] of [
      [{ from: "내일" }, "내일은 날짜가 아닙니다"],
      [{ from: "2026-02-30" }, "날짜가 아닙니다"],
      [{ from: "2026-11-20", to: "soon" }, "날짜가 아닙니다"],
      [{ from: "2026-11-20", to: "2026-11-19" }, "종료일이 시작일보다 앞입니다"],
      [{ from: "2026-11-20", part: ["noon"] }, "신청하지 못했습니다"],
      // Nothing written, or space alone, is said as how a day is written, with no word of theirs.
      [{}, "연-월-일로 적으세요"],
      [{ from: "   " }, "연-월-일로 적으세요"],
    ] as const) {
      const answer = await answerTo(ctx, filled("leave-send annual", fields));
      expect(answer.data.content).toContain(said);
      expect(pressesOf(answer)[0]).toMatch(/^leave-ask annual/);
    }
    expect(hr.calls.filter((call) => call.name === "request")).toHaveLength(0);
  });

  it.each([
    ["one long line", "가".repeat(1980)],
    ["marks alone", "*".repeat(2000)],
  ])("gives a reason of %s back whole, to copy", async (_what, reason) => {
    const { ctx } = await ready({
      request: () => {
        throw new PluginRefusal("plugin.hr.overlap", "이미 휴가가 있는 날입니다.");
      },
    });
    const sent = filled("leave-send annual", { from: "2026-11-20", to: "", reason });
    const { data } = await answerTo(ctx, sent);
    const card = data.embeds?.[0]?.description ?? "";
    expect(card.replaceAll("\\", "")).toBe(reason);
    expect(card.length).toBeLessThanOrEqual(4096);
    expect(data.content.length).toBeLessThanOrEqual(2000);
  });

  it("says a leave HR took is asked for, though the console says nothing of its own address then", async () => {
    const { ctx } = await ready({
      views: { [REQUEST]: view() },
      request: () => ({
        text: "",
        request: view({ state: "requested" }, { asked: [brief(JIHYE)] }),
        waiting: REQUEST,
      }),
      cancel: () => ({ text: "", request: view({ state: "cancelled" }), waiting: null }),
    });
    const quiet = {
      ...ctx,
      console: {
        ...ctx.console,
        workspace: async () => {
          throw new PluginRefusal("plugin.timeout", "no answer in time");
        },
      },
    } as TestContext;
    const asked = await answerTo(quiet, filled("leave-send annual", { from: "2026-11-20" }));
    expect(asked.data.content).toContain("휴가를 신청했습니다.");
    const cancelled = await answerTo(quiet, filled(`leave-drop ${REQUEST}`, {}));
    expect(cancelled.data.content).toContain("취소");
    expect(cancelled.type).toBe(7);
  });

  it("carries no more in a button than Discord takes, and says a long reason within a message", async () => {
    const key = `k${"a".repeat(63)}`;
    const { ctx } = await ready({
      request: () => {
        throw new PluginRefusal("plugin.hr.unknown_type", "모르는 종류입니다.");
      },
    });
    const answer = await answerTo(
      ctx,
      filled(`leave-send ${key}`, {
        from: "2026-11-20",
        to: "2026-11-21",
        part: ["am"],
        reason: "가나다\n".repeat(500),
      }),
    );
    for (const carried of pressesOf(answer)) {
      expect(carried.length).toBeLessThanOrEqual(100);
    }
    expect(answer.data.content.length).toBeLessThanOrEqual(2000);
  });
});

describe("one's leave, cancelled", () => {
  it("opens a form that says the leave and what cancelling comes to, then cancels it for them", async () => {
    const { ctx, hr } = await ready({
      views: { [REQUEST]: view() },
      cancel: () => ({
        request: view({ state: "cancelling" }, { asked: [brief(JIHYE)] }),
        waiting: null,
      }),
    });
    const form = await answerTo(ctx, pressed(`leave-cancel ${REQUEST}`));
    expect(form.data).toMatchObject({ custom_id: `leave-drop ${REQUEST}`, title: "휴가 취소" });
    expect(fieldsOf(form)[0]?.content).toBe(
      "**연차** · 11월 20일 (금) · 승인됨\nLee Jihye 님의 결재를 거쳐 취소됩니다.",
    );
    const answer = await answerTo(ctx, filled(`leave-drop ${REQUEST}`, { reason: "Changed" }));
    expect(hr.calls.at(-1)).toEqual({
      as: MINSU.id,
      name: "cancel",
      input: { id: REQUEST, reason: "Changed" },
    });
    expect(answer.type).toBe(7);
    expect(answer.data.content).toBe("취소 결재를 올렸습니다. Lee Jihye 님이 결재합니다.");
    expect(pressesOf(answer)).toEqual(["leave-see"]);
  });

  it("opens no form for one that may not be cancelled now, nor for one HR does not show them", async () => {
    const { ctx, hr } = await ready({
      views: { [REQUEST]: view({}, { cancellable: false, cancellation: null }) },
    });
    const cannot = await answerTo(ctx, pressed(`leave-cancel ${REQUEST}`));
    expect(cannot).toMatchObject({ type: 4, data: { flags: EPHEMERAL } });
    expect(cannot.data.content).toContain("지금 취소할 수 없습니다");
    const gone = await answerTo(ctx, pressed("leave-cancel someone-elses"));
    expect(gone.data.content).toBe("이 휴가를 찾을 수 없습니다.");
    // Asked of HR as whoever pressed, which holds whose leave they may see.
    expect(new Set(hr.calls.map((call) => call.as))).toEqual(new Set([MINSU.id]));
  });

  it("says what HR refuses to them alone, and leaves the message as it is", async () => {
    const { ctx } = await ready({
      cancel: () => {
        throw new PluginRefusal("plugin.hr.passed", "이미 지난 휴가입니다.");
      },
    });
    const answer = await answerTo(ctx, filled(`leave-drop ${REQUEST}`, {}));
    expect(answer).toMatchObject({
      type: 4,
      data: { content: "이미 지난 휴가입니다.", flags: EPHEMERAL },
    });
  });
});

describe("whoever presses", () => {
  it("is heard as themselves alone, and an account linked to nobody not at all", async () => {
    const { ctx, hr } = await ready({ cancel: () => ({ request: view() }) });
    await discordLinked(ctx, HANA, "600000000000000009");
    await answerTo(ctx, filled("leave-send annual", { from: "2026-11-20" }, "600000000000000009"));
    expect(hr.calls.find((call) => call.name === "request")?.as).toBe(HANA.id);
    const before = hr.calls.length;
    for (const payload of [
      pressed("leave-see", "600000000000000099"),
      pressed(`leave-cancel ${REQUEST}`, "600000000000000099"),
      filled("leave-send annual", { from: "2026-11-20" }, "600000000000000099"),
      filled(`leave-drop ${REQUEST}`, {}, "600000000000000099"),
    ]) {
      expect((await answerTo(ctx, payload)).data.content).toContain("/plugins/messenger/discord");
    }
    expect(hr.calls).toHaveLength(before);
  });

  it("is said in words where the call fails, and keeps no thread in Slack for it", async () => {
    const { ctx } = await ready({
      request: () => {
        throw new PluginRefusal("plugin.timeout", "no answer in time");
      },
    });
    await connected(ctx);
    await linked(ctx, MINSU, "U0MINSU01");
    const answer = await answerTo(ctx, filled("leave-send annual", { from: "2026-11-20" }));
    expect(answer.data.content).toContain(
      "신청하지 못했습니다. 다시 시도하거나 콘솔에서 신청하세요.",
    );
    expect(answer.data.content).not.toContain("no answer in time");
    expect(ctx.all("threads")).toHaveLength(0);
  });
});

describe("the command in a server's list", () => {
  const REGISTERED = "PUT /applications/:id/guilds/:id/commands";
  const lifecycle = (kind: string, key = "hr") => ({
    source: "console" as const,
    id: `console:${kind}`,
    attempt: 1,
    kind: `console:plugin.${kind}`,
    at: NOW.toISOString(),
    plugin: null,
    project: null,
    data: { key },
  });
  const listed = (made: Awaited<ReturnType<typeof ready>>) =>
    made.discord
      .of(REGISTERED)
      .map((call) => (call.body as readonly { readonly name: string }[]).map((one) => one.name));
  const serverIn = (ctx: TestContext) => live(ctx, "discord-servers")[0]?.data;

  it("stands beside /link while HR is on, named in both languages, never by the word that leaves a server", async () => {
    const made = await ready({}, { caller: KEEPER_ADMIN });
    await discordServer.run(made.ctx, { server: GUILD, accept: true });
    expect(listed(made)).toEqual([["link", "time-off"]]);
    expect(made.discord.of(REGISTERED)[0]?.body).toMatchObject([
      {},
      {
        type: 1,
        description: "Request time off, or cancel yours",
        name_localizations: { ko: "휴가" },
      },
    ]);
    expect(serverIn(made.ctx)).toMatchObject({ leaveCommand: true });
  });

  it("goes as HR is turned off and comes back as it is on, written only where it differs", async () => {
    let absent = false;
    const hr = {
      get absent() {
        return absent;
      },
    };
    const made = await ready(hr);
    // A server that waits is written nothing.
    await discordServerOf(made.ctx, { guildId: OTHER_GUILD, state: "pending" });
    await onLifecycle(made.ctx, lifecycle("upgraded"));
    expect(listed(made)).toEqual([]);
    absent = true;
    await onLifecycle(made.ctx, lifecycle("disabled", "crm"));
    expect(listed(made)).toEqual([]);
    await onLifecycle(made.ctx, lifecycle("disabled"));
    expect(listed(made)).toEqual([["link"]]);
    expect(serverIn(made.ctx)).toMatchObject({ leaveCommand: false });
    absent = false;
    await onLifecycle(made.ctx, lifecycle("enabled"));
    await onLifecycle(made.ctx, lifecycle("enabled"));
    expect(listed(made)).toEqual([["link"], ["link", "time-off"]]);
  });

  it("is none while HR has no kind of leave to ask for, and comes within the hour of the first", async () => {
    let kinds: readonly unknown[] = [];
    const made = await ready({
      get kinds() {
        return kinds;
      },
    });
    // A server that had it, of a console where HR is on and no leave was ever set up.
    await keepDiscord(made.ctx);
    expect(listed(made)).toEqual([["link"]]);
    expect(serverIn(made.ctx)).toMatchObject({ leaveCommand: false });
    // A kind nobody may ask for is none.
    kinds = [{ key: "retired", name: { en: "Retired leave" }, unit: "day", enabled: false }];
    await keepDiscord(made.ctx);
    expect(listed(made)).toEqual([["link"]]);
    kinds = [{ key: "annual", name: { en: "Annual leave" }, unit: "day", enabled: true }];
    await keepDiscord(made.ctx);
    await keepDiscord(made.ctx);
    expect(listed(made)).toEqual([["link"], ["link", "time-off"]]);
    expect(serverIn(made.ctx)).toMatchObject({ leaveCommand: true });
  });

  it("stands where HR is on and does not answer the plugin its kinds", async () => {
    const made = await ready({ absent: "plugin.forbidden" });
    await made.ctx
      .records("discord-servers")
      .update(live(made.ctx, "discord-servers")[0]?.id ?? "", { leaveCommand: false });
    await keepDiscord(made.ctx);
    expect(listed(made)).toEqual([["link", "time-off"]]);
  });

  it("comes within the hour to a server accepted before the command was, once", async () => {
    const made = await ready();
    const [server] = live(made.ctx, "discord-servers");
    const { leaveCommand: _, ...before } = server?.data ?? {};
    await made.ctx.records("discord-servers").archive(server?.id ?? "");
    await made.ctx.records("discord-servers").create(before);
    await keepDiscord(made.ctx);
    await keepDiscord(made.ctx);
    expect(listed(made)).toEqual([["link", "time-off"]]);
  });

  it("is said on the server where Discord refuses it, and tried again with the hour", async () => {
    let refuses = true;
    const made = await ready(
      {},
      {
        discord: fakeDiscord({
          [REGISTERED]: () => (refuses ? discordRefusal(403, 50001) : { body: [] }),
        }),
      },
    );
    await made.ctx
      .records("discord-servers")
      .update(live(made.ctx, "discord-servers")[0]?.id ?? "", { leaveCommand: false });
    await onLifecycle(made.ctx, lifecycle("enabled"));
    expect(serverIn(made.ctx)).toMatchObject({ leaveCommand: false, problem: "commands" });
    refuses = false;
    await keepDiscord(made.ctx);
    expect(serverIn(made.ctx)).toMatchObject({ leaveCommand: true, problem: null });
  });

  it("is named by /link to a person, once the server has it", async () => {
    const { ctx } = await ready();
    const link = { ...typed(), data: { name: "link" } };
    expect((await answerTo(ctx, link)).data.content).toContain("**/휴가**");
    await ctx
      .records("discord-servers")
      .update(live(ctx, "discord-servers")[0]?.id ?? "", { leaveCommand: false });
    expect((await answerTo(ctx, link)).data.content).not.toContain("/휴가");
  });
});

describe("a day as it is written", () => {
  it.each([
    ["2026-11-20", "2026-11-20"],
    [" 2026.1.2 ", "2026-01-02"],
    ["2026. 11. 20.", "2026-11-20"],
    ["2026/11/20", "2026-11-20"],
    ["20261120", "2026-11-20"],
    ["2026년 11월 20일", "2026-11-20"],
    ["2028-02-29", "2028-02-29"],
    ["2026-02-29", null],
    ["2026-13-01", null],
    ["11/20/2026", null],
    ["11-20", null],
    ["", null],
  ])("%s is %s", (written, day) => {
    expect(dayOf(written)).toBe(day);
  });
});
