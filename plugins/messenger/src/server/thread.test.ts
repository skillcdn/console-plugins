// HR's leave told in Slack from HR's events alone: the group conversation and the request in the
// person's name, each step asked with buttons and closed when answered, the channels told at
// approval, a cancellation struck through where it was said; each event told once, what a person
// wrote never read as Slack's markup, and nothing told where Slack, HR or the role is missing.
import { type PluginHookEvent, PluginRefusal } from "@skillcdn/console/plugin";
import { describe, expect, it } from "vitest";
import type { ActivityRow } from "../shared/contracts.js";
import type { StepData } from "./collections.js";
import { activity, onLeaveEvent, removeWorkspace, toVersion5 } from "./index.js";
import {
  blocksOf,
  brief,
  CONSOLE,
  connected,
  type FakePerson,
  type FakeSlack,
  fakeHr,
  fakeSlack,
  HANA,
  JIHYE,
  linked,
  MINSU,
  NOW,
  OTHER,
  routed,
  type SetupOptions,
  setup,
  TEAM,
  threaded,
} from "./test-fakes.js";

const REQUEST = "0199c000-0000-7000-8000-0000000000a1";
const FIRST = "0199b000-0000-7000-8000-00000000d001";
const SECOND = "0199b000-0000-7000-8000-00000000d002";
const CANCEL = "0199b000-0000-7000-8000-00000000d003";

function view(overrides: {
  readonly state?: string;
  readonly decisionId?: string | null;
  readonly cancelDecisionId?: string | null;
  readonly asked?: readonly { id: string; login: string; name: string | null }[];
  readonly line?: readonly unknown[];
  readonly reason?: string;
  readonly decidedBy?: { id: string; login: string; name: string | null } | null;
  readonly note?: string | null;
  readonly recordedBy?: { id: string; login: string; name: string | null } | null;
  readonly typeShown?: boolean;
  /** Whether HR's calendar shows the leave to everyone; yes unless said, and `absent` left out. */
  readonly shownToAll?: boolean | "absent";
  /** Whose leave; Minsu's unless said. */
  readonly person?: { id: string; login: string; name: string | null };
}) {
  return {
    id: REQUEST,
    person: overrides.person ?? brief(MINSU),
    request: {
      type: "annual",
      from: "2026-11-20",
      to: "2026-11-21",
      part: "none",
      days: 2,
      reason: overrides.reason ?? "Family trip",
      state: overrides.state ?? "requested",
      late: false,
      rule: null,
      note: overrides.note ?? null,
      decisionId: overrides.decisionId === undefined ? FIRST : overrides.decisionId,
      cancelDecisionId: overrides.cancelDecisionId ?? null,
      requestedAt: NOW.toISOString(),
      requestedVia: "messenger",
      decidedAt: null,
    },
    recordedBy: overrides.recordedBy ?? null,
    decidedBy: overrides.decidedBy ?? null,
    line: overrides.line ?? [
      { deciders: [brief(JIHYE)], mode: "any", approvedBy: [], state: "waiting" },
      { deciders: [brief(HANA)], mode: "any", approvedBy: [], state: "ahead" },
    ],
    asked: overrides.asked ?? [brief(JIHYE)],
    mine: false,
    decisionPath: `/decisions/${FIRST}`,
    cancelDecisionPath: null,
    cancellable: true,
    ...(overrides.typeShown === undefined ? {} : { typeShown: overrides.typeShown }),
    ...(overrides.shownToAll === "absent" ? {} : { shownToAll: overrides.shownToAll ?? true }),
  };
}

let sequence = 0;
function event(kind: string, requestId = REQUEST): PluginHookEvent {
  sequence += 1;
  return {
    source: "plugin",
    id: `plugin:${sequence}`,
    attempt: 1,
    kind: `plugin:hr:${kind}`,
    at: NOW.toISOString(),
    plugin: "hr",
    project: null,
    data: { requestId },
  };
}

/** HR with the requests given, the app in the workspace, and Minsu and Jihye with accounts there. */
async function ready(
  views: Record<string, unknown>,
  options: Pick<SetupOptions, "people" | "slack" | "workspaceLanguage"> & {
    /** The language the app was made in; Korean unless said. */
    readonly language?: "en" | "ko";
    /** Whether Minsu, whose requests they are, has an account; yes unless said. */
    readonly link?: boolean;
  } = {},
) {
  const { language, link, ...rest } = options;
  const made = setup({ hr: fakeHr({ views }), ...rest });
  await connected(made.ctx, language);
  if (link !== false) {
    await linked(made.ctx, MINSU, "U0MINSU01", "https://avatars.example.test/minsu.png");
  }
  await linked(made.ctx, JIHYE, "U0JIHYE01");
  return { ...made, hook: made.ctx.as(CONSOLE) };
}

/** The messages channels were told, each a channel a route names. */
const inChannels = (slack: FakeSlack) =>
  slack.of("chat.postMessage").filter((call) => call.params.channel?.startsWith("C0"));

describe("a request", () => {
  it("writes to someone the console knows no language of in the workspace's, else the app's", async () => {
    const quiet = { ...MINSU, language: null };
    for (const [workspaceLanguage, said] of [
      ["ko", "*휴가 신청*"],
      [undefined, "*Leave request*"],
    ] as const) {
      const { hook, slack } = await ready(
        { [REQUEST]: view({}) },
        {
          people: [quiet, JIHYE, HANA],
          language: "en",
          ...(workspaceLanguage === undefined ? {} : { workspaceLanguage }),
        },
      );
      await onLeaveEvent(hook, event("leave-requested"));
      expect(blocksOf(slack.of("chat.postMessage")[0])).toContain(said);
    }
  });

  it("opens a conversation of the person and whoever decides, the request in their name, the step asked", async () => {
    const { hook, slack, hr, ctx } = await ready({ [REQUEST]: view({}) });
    await onLeaveEvent(hook, event("leave-requested"));
    expect(hr.calls.find((call) => call.name === "request-view")?.as).toBe(null);
    expect(slack.of("conversations.open")[0]?.params.users).toBe("U0MINSU01,U0JIHYE01");
    const [root, step] = slack.of("chat.postMessage");
    expect(root?.params).toMatchObject({
      channel: "G0CONV1",
      username: "Kim Minsu",
      icon_url: "https://avatars.example.test/minsu.png",
    });
    expect(blocksOf(root)).toContain("휴가 신청");
    expect(blocksOf(root)).toContain("Family trip");
    expect(step?.params.thread_ts).toBe(ctx.all("threads")[0]?.data.rootTs);
    expect(step?.params.username).toBe(undefined);
    expect(blocksOf(step)).toContain("<@U0JIHYE01>");
    expect(blocksOf(step)).toContain(`"value":"${FIRST}"`);
    expect(blocksOf(step)).toContain("https://console.example.test/decisions");
    expect(blocksOf(step)).not.toContain(`/decisions/${FIRST}`);
    expect(ctx.all("deliveries")[0]?.data).toMatchObject({
      outcome: "sent",
      thing: REQUEST,
      note: "thread",
    });
  });

  it("tells an event once, however often it is delivered", async () => {
    const { hook, slack } = await ready({ [REQUEST]: view({}) });
    const once = event("leave-requested");
    await onLeaveEvent(hook, once);
    await onLeaveEvent(hook, { ...once, attempt: 2 });
    expect(slack.of("chat.postMessage")).toHaveLength(2);
    // Nor is a step asked again by another event that comes to the same decision.
    await onLeaveEvent(hook, event("leave-requested"));
    expect(slack.of("chat.postMessage")).toHaveLength(2);
  });

  it("posts as the app, naming the person, where their account is not matched", async () => {
    const { hook, slack } = await ready({ [REQUEST]: view({}) }, { link: false });
    await onLeaveEvent(hook, event("leave-requested"));
    expect(slack.of("conversations.open")[0]?.params.users).toBe("U0JIHYE01");
    const root = slack.of("chat.postMessage")[0];
    expect(root?.params.username).toBe(undefined);
    expect(blocksOf(root)).toContain("Kim Minsu 님의 휴가 신청");
  });

  it("never lets what a person wrote ring a channel or link anywhere", async () => {
    const { hook, slack } = await ready({
      [REQUEST]: view({ reason: "<!channel> see <https://evil.example|here> & more" }),
    });
    await onLeaveEvent(hook, event("leave-requested"));
    const blocks = blocksOf(slack.of("chat.postMessage")[0]);
    expect(blocks).not.toContain("<!channel>");
    expect(blocks).toContain("&lt;!channel&gt;");
    expect(blocks).toContain("&amp; more");
  });

  it("says who recorded leave for another, under the owner's name, mentioned where they have an account there", async () => {
    const { hook, slack } = await ready({ [REQUEST]: view({ recordedBy: brief(JIHYE) }) });
    await onLeaveEvent(hook, event("leave-requested"));
    expect(blocksOf(slack.of("chat.postMessage")[0])).toContain("<@U0JIHYE01> 님이 대신 등록");
    // Someone with no account in the workspace is named.
    const other = await ready({ [REQUEST]: view({ recordedBy: brief(HANA) }) });
    await onLeaveEvent(other.hook, event("leave-requested"));
    expect(blocksOf(other.slack.of("chat.postMessage")[0])).toContain("Park Hana 님이 대신 등록");
  });
});

describe("a member the console erased", () => {
  /** As HR answers one, from 0.12.1 on: by no name, and by a stand-in for a login in no language. */
  const erased = (person: { readonly id: string }) => ({
    id: person.id,
    login: "removed member",
    name: null,
    erased: true,
  });

  it("is named in the message's language, and neither mentioned, invited nor spoken for though their account is kept still", async () => {
    for (const [language, asks, recorded] of [
      ["ko", "삭제된 구성원 님의 휴가 신청", "삭제된 구성원 님이 대신 등록"],
      ["en", "a removed member requests leave", "Recorded by a removed member"],
    ] as const) {
      const jihye = { ...JIHYE, language };
      const { hook, slack } = await ready(
        { [REQUEST]: view({ person: erased(MINSU), recordedBy: erased(HANA) }) },
        { language, people: [jihye, HANA], workspaceLanguage: language },
      );
      await onLeaveEvent(hook, event("leave-requested"));
      const said = slack
        .of("chat.postMessage")
        .map((call) => `${blocksOf(call)} ${call.params.text}`)
        .join("\n");
      expect(said).toContain(asks);
      expect(said).toContain(recorded);
      expect(said).not.toContain("U0MINSU01");
      expect(slack.of("conversations.open")[0]?.params.users).toBe("U0JIHYE01");
      expect(slack.of("chat.postMessage")[0]?.params.username).toBeUndefined();
      expect(said.replaceAll("a removed member", "")).not.toContain("removed member");
    }
  });

  it("is left out of who decided: the step says what was decided, and the thread too", async () => {
    const views: Record<string, unknown> = { [REQUEST]: view({}) };
    const { hook, slack } = await ready(views);
    await onLeaveEvent(hook, event("leave-requested"));
    views[REQUEST] = view({
      state: "rejected",
      decisionId: null,
      asked: [],
      decidedBy: erased(JIHYE),
    });
    await onLeaveEvent(hook, event("leave-rejected"));
    const closed = slack.of("chat.update").map(blocksOf).join("\n");
    expect(closed).toContain("반려됨");
    const said = slack.of("chat.postMessage").map(blocksOf).join("\n");
    expect(said).toContain("반려되었습니다.");
    for (const text of [closed, said]) {
      expect(text).not.toContain("removed member");
      expect(text).not.toContain("삭제된 구성원");
    }
  });
});

describe("the steps", () => {
  it("closes a step answered and asks the next, directly where the conversation does not hold them", async () => {
    const views: Record<string, unknown> = { [REQUEST]: view({}) };
    const { hook, slack, ctx } = await ready(views);
    await linked(ctx, HANA, "U0HANA001");
    await onLeaveEvent(hook, event("leave-requested"));
    // HANA is on the line, so the conversation holds her from the start.
    expect(slack.of("conversations.open")[0]?.params.users).toBe("U0MINSU01,U0JIHYE01,U0HANA001");
    views[REQUEST] = view({
      decisionId: SECOND,
      asked: [brief(HANA)],
      line: [
        { deciders: [brief(JIHYE)], mode: "any", approvedBy: [brief(JIHYE)], state: "done" },
        { deciders: [brief(HANA)], mode: "any", approvedBy: [], state: "waiting" },
      ],
    });
    await onLeaveEvent(hook, event("leave-advanced"));
    const closed = slack.of("chat.update")[0];
    // Who approved is mentioned in the conversation; a notification says their name.
    expect(blocksOf(closed)).toContain("<@U0JIHYE01> 님이 승인");
    expect(closed?.params.text).toBe("Lee Jihye 님이 승인");
    const next = slack.of("chat.postMessage").at(-1);
    expect(blocksOf(next)).toContain("<@U0HANA001>");
    expect(blocksOf(next)).toContain(SECOND);
    expect(next?.params.text).toContain("Park Hana");
    expect(next?.params.text).not.toContain("U0HANA001");
  });

  it("asks a decider outside the conversation in a direct message, with the request beside the buttons", async () => {
    const views: Record<string, unknown> = {
      [REQUEST]: view({
        line: [{ deciders: [brief(JIHYE)], mode: "any", approvedBy: [], state: "waiting" }],
      }),
    };
    const { hook, slack, ctx } = await ready(views);
    await onLeaveEvent(hook, event("leave-requested"));
    await linked(ctx, HANA, "U0HANA001");
    // The console sent the decision on up to HANA, whom the conversation does not hold.
    views[REQUEST] = view({ decisionId: SECOND, asked: [brief(HANA)] });
    await onLeaveEvent(hook, event("leave-advanced"));
    expect(slack.of("conversations.open").at(-1)?.params.users).toBe("U0HANA001");
    const direct = slack.of("chat.postMessage").at(-1);
    expect(direct?.params.channel).toBe("D0CONV2");
    expect(blocksOf(direct)).toContain("<@U0MINSU01> 님의 휴가");
    expect(direct?.params.text).toContain("Kim Minsu 님의 휴가");
    expect(blocksOf(direct)).toContain(SECOND);
  });
});

describe("a step asked directly", () => {
  it("closes in the language it asked in, the request kept above how it ended, with no name where HR names nobody", async () => {
    const views: Record<string, unknown> = {
      [REQUEST]: view({
        line: [{ deciders: [brief(JIHYE)], mode: "any", approvedBy: [], state: "waiting" }],
      }),
    };
    const { ctx, hook, slack } = await ready(views, {
      people: [MINSU, JIHYE, { ...HANA, language: "en" }],
    });
    await onLeaveEvent(hook, event("leave-requested"));
    // Asked after, Hana is not in the conversation, and reads English.
    await linked(ctx, HANA, "U0HANA001");
    views[REQUEST] = view({ decisionId: SECOND, asked: [brief(HANA)] });
    await onLeaveEvent(hook, event("leave-advanced"));
    const direct = slack.of("chat.postMessage").at(-1);
    expect(blocksOf(direct)).toContain("About <@U0MINSU01>'s leave");
    // Approved, HR naming nobody who did.
    views[REQUEST] = view({ state: "approved", decisionId: SECOND, asked: [] });
    await onLeaveEvent(hook, event("leave-approved"));
    const updates = slack.of("chat.update");
    const closed = updates.filter((call) => call.params.channel === direct?.params.channel);
    expect(closed).toHaveLength(1);
    expect(blocksOf(closed[0])).toContain(
      "*About <@U0MINSU01>'s leave, Annual leave, Fri, Nov 20 – Sat, Nov 21*\\n*Reason*: Family trip\\nApproved",
    );
    expect(closed[0]?.params.text).toContain("About Kim Minsu's leave");
    expect(blocksOf(closed[0])).not.toContain("님");
    // The conversation's own step says it in the person's language, with no name either.
    expect(
      updates.map((call) => blocksOf(call)).filter((blocks) => blocks.includes("승인됨")),
    ).not.toHaveLength(0);
    expect(JSON.stringify(updates)).not.toContain("누군가");
  });
});

describe("a thread kept before data version 5", () => {
  it("is brought to the shape of now by the upgrade, once: each direct message in the thread's language", async () => {
    const { ctx, hook } = await ready({ [REQUEST]: view({}) });
    const dm = { teamId: TEAM, channelId: "D0CONV2", ts: "1794186001.000100" };
    const step = (decisionId: string, dms: StepData["dms"]): StepData => ({
      decisionId,
      kind: "approval",
      ts: null,
      asked: [HANA.id],
      dms,
      closed: false,
    });
    const thread = await threaded(ctx, {
      steps: [
        step(FIRST, []),
        step(SECOND, [dm, { ...dm, ts: "1794186002.000100", language: "en" }]),
      ],
    });
    for (let run = 0; run < 2; run += 1) {
      await toVersion5(hook);
      const steps = ctx.all("threads").find((record) => record.id === thread.id)?.data.steps as {
        readonly dms: readonly { readonly language?: string }[];
      }[];
      // The one written since keeps its own; the one of before speaks the thread's.
      expect(steps.map((one) => one.dms.map((each) => each.language))).toEqual([[], ["ko", "en"]]);
    }
  });
});

describe("an agent account asked", () => {
  it("is in no conversation, is named in no message and is asked in none: the console wakes it itself", async () => {
    const agent = { ...JIHYE, kind: "agent" as const };
    const views: Record<string, unknown> = { [REQUEST]: view({}) };
    const { hook, slack } = await ready(views, { people: [MINSU, agent, HANA] });
    await onLeaveEvent(hook, event("leave-requested"));
    expect(slack.of("conversations.open").map((call) => call.params.users)).toEqual(["U0MINSU01"]);
    // Asked after, whom the conversation does not hold: no direct message either.
    views[REQUEST] = view({ decisionId: SECOND, asked: [brief(agent)] });
    await onLeaveEvent(hook, event("leave-advanced"));
    expect(slack.of("conversations.open")).toHaveLength(1);
    expect(JSON.stringify(slack.calls)).not.toContain("U0JIHYE01");
    // Whoever asked still reads who was asked, by name.
    expect(blocksOf(slack.of("chat.postMessage").at(-1))).toContain("Lee Jihye");
  });
});

describe("several workspaces", () => {
  /** The app in two workspaces, the tests' own the default, nobody with an account yet. */
  async function inBoth() {
    const views: Record<string, unknown> = { [REQUEST]: view({}) };
    const made = setup({ hr: fakeHr({ views }) });
    await connected(made.ctx);
    await connected(made.ctx, "ko", OTHER);
    return { ...made, views, hook: made.ctx.as(CONSOLE) };
  }

  it("tells the thread where the person has an account, asks a decider directly in theirs, and a channel only of its own people", async () => {
    const { ctx, hook, slack, views } = await inBoth();
    // Minsu is in the other workspace alone; Jihye, who decides, in the default alone.
    await linked(ctx, MINSU, "U0MINSU02", null, OTHER.id);
    await linked(ctx, JIHYE, "U0JIHYE01");
    await routed(ctx);
    await routed(ctx, { teamId: OTHER.id, channelId: "C0OTHERS1" });
    await onLeaveEvent(hook, event("leave-requested"));
    const opened = slack.of("conversations.open");
    expect(opened.map((call) => [call.params.users, call.secrets[0]?.key])).toEqual([
      ["U0MINSU02", OTHER.id],
      ["U0JIHYE01", TEAM],
    ]);
    const thread = ctx.all("threads")[0]?.data as {
      teamId: string;
      steps: { dms: { teamId: string }[] }[];
    };
    expect(thread.teamId).toBe(OTHER.id);
    expect(thread.steps[0]?.dms[0]?.teamId).toBe(TEAM);
    views[REQUEST] = view({ state: "approved", decidedBy: brief(JIHYE), asked: [] });
    await onLeaveEvent(hook, event("leave-approved"));
    // The step's direct message is closed in its own workspace.
    expect(slack.of("chat.update").map((call) => call.secrets[0]?.key)).toContain(TEAM);
    expect(inChannels(slack).map((call) => [call.params.channel, call.secrets[0]?.key])).toEqual([
      ["C0OTHERS1", OTHER.id],
    ]);
  });

  it("leaves what it wrote in a workspace taken away since, and tells the rest", async () => {
    const { ctx, hook, slack, views } = await inBoth();
    await linked(ctx, MINSU, "U0MINSU02", null, OTHER.id);
    await linked(ctx, JIHYE, "U0JIHYE01");
    await routed(ctx, { teamId: OTHER.id, channelId: "C0OTHERS1" });
    await onLeaveEvent(hook, event("leave-requested"));
    // Jihye was asked directly in the default workspace, which is taken away since.
    await removeWorkspace(
      ctx,
      ctx.all("connections").find((found) => found.data.teamId === TEAM) as never,
      false,
    );
    views[REQUEST] = view({ state: "approved", decidedBy: brief(JIHYE), asked: [] });
    await onLeaveEvent(hook, event("leave-approved"));
    expect(slack.of("chat.update").map((call) => call.secrets[0]?.key)).not.toContain(TEAM);
    expect(inChannels(slack).map((call) => call.params.channel)).toEqual(["C0OTHERS1"]);
    expect(ctx.all("deliveries").at(-1)?.data.outcome).toBe("sent");
  });

  it("begins the thread in the workspace the request was made in", async () => {
    const { ctx, hook, slack } = await inBoth();
    await linked(ctx, MINSU, "U0MINSU01");
    await linked(ctx, MINSU, "U0MINSU02", null, OTHER.id);
    await linked(ctx, JIHYE, "U0JIHYE02", null, OTHER.id);
    // As the shortcut's submission leaves it: the thread named, with nothing written yet.
    await threaded(ctx, {
      thing: REQUEST,
      teamId: OTHER.id,
      channelId: null,
      members: [],
      rootTs: null,
      rootAs: "app",
    });
    await onLeaveEvent(hook, event("leave-requested"));
    expect(slack.of("conversations.open")[0]?.params.users).toBe("U0MINSU02,U0JIHYE02");
    expect(slack.of("conversations.open")[0]?.secrets[0]?.key).toBe(OTHER.id);
    expect(ctx.all("threads")).toHaveLength(1);
  });
});

describe("the end of a request", () => {
  async function requested() {
    const views: Record<string, unknown> = { [REQUEST]: view({}) };
    const made = await ready(views);
    await routed(made.ctx);
    await onLeaveEvent(made.hook, event("leave-requested"));
    return { ...made, views };
  }

  it("says the approval in the thread and tells the routes' channels, in the person's name", async () => {
    const { hook, slack, views, ctx } = await requested();
    views[REQUEST] = view({ state: "approved", decidedBy: brief(JIHYE), asked: [] });
    await onLeaveEvent(hook, event("leave-approved"));
    expect(blocksOf(slack.of("chat.update")[0])).toContain("<@U0JIHYE01> 님이 승인");
    const posts = slack.of("chat.postMessage");
    expect(blocksOf(posts.at(-2))).toContain("승인되었습니다.");
    const channel = posts.at(-1);
    expect(channel?.params).toMatchObject({ channel: "C0GENERAL", username: "Kim Minsu" });
    expect(blocksOf(channel)).toContain("On leave");
    expect(blocksOf(channel)).not.toContain("Family trip");
    expect(ctx.all("threads")[0]?.data.posts).toHaveLength(1);
  });

  it.each(["approved", "rejected", "returned", "cancelled", "kept"])(
    "says %s once, however often it is delivered",
    async (ended) => {
      const { hook, slack, views } = await requested();
      const state = ended === "kept" ? "approved" : ended;
      views[REQUEST] = view({ state, decidedBy: brief(JIHYE), asked: [] });
      const once = event(`leave-${ended}`);
      await onLeaveEvent(hook, once);
      const said = slack.calls.length;
      await onLeaveEvent(hook, { ...once, attempt: 2 });
      expect(slack.calls).toHaveLength(said);
    },
  );

  it("tells the channels of leave approved as it was written, with no thread before it", async () => {
    const { hook, slack, ctx } = await ready({ [REQUEST]: view({ state: "approved", asked: [] }) });
    await routed(ctx, { language: "ko", as: "app" });
    await onLeaveEvent(hook, event("leave-approved"));
    expect(slack.of("conversations.open")).toHaveLength(0);
    const channel = slack.of("chat.postMessage")[0];
    expect(channel?.params.username).toBe(undefined);
    // Mentioned in the channel, which tells them; a notification says their name.
    expect(blocksOf(channel)).toContain("<@U0MINSU01> 님 휴가");
    expect(channel?.params.text).toContain("Kim Minsu 님 휴가");
  });

  it.each([
    [false, "HR keeps leave to a team or to HR"],
    ["absent", "HR does not say"],
  ] as const)("tells no channel where %s: %s", async (shown, _why) => {
    const { hook, slack, views, ctx } = await requested();
    views[REQUEST] = view({
      state: "approved",
      decidedBy: brief(JIHYE),
      asked: [],
      shownToAll: shown,
    });
    await onLeaveEvent(hook, event("leave-approved"));
    // The person and whoever decides are told in their conversation, and no channel is.
    const posts = slack.of("chat.postMessage");
    expect(blocksOf(posts.at(-1))).toContain("승인되었습니다.");
    expect(posts.some((call) => call.params.channel === "C0GENERAL")).toBe(false);
    expect(slack.of("conversations.info")).toHaveLength(0);
    expect(ctx.all("threads")[0]?.data).toMatchObject({ state: "approved", posts: [] });
    expect(ctx.all("deliveries").at(-1)?.data).toMatchObject({
      outcome: "sent",
      note: "approved_unshown",
    });
    // Leave approved as it was written, with no conversation, writes nothing at all.
    const bare = await ready({
      [REQUEST]: view({ state: "approved", asked: [], shownToAll: shown }),
    });
    await bare.ctx.records("routes").create({
      kind: "hr:leave-approved",
      teamId: TEAM,
      channelId: "C0GENERAL",
      channelName: "general",
      language: "en",
      as: "app",
    });
    await onLeaveEvent(bare.hook, event("leave-approved"));
    expect(bare.slack.calls).toHaveLength(0);
    expect(bare.ctx.all("threads")).toHaveLength(0);
    expect(bare.ctx.all("deliveries")[0]?.data).toMatchObject({
      outcome: "skipped",
      note: "unshown",
    });
  });

  it("names nobody in a channel who recorded the leave for its person", async () => {
    const { hook, slack, ctx } = await ready({
      [REQUEST]: view({ state: "approved", asked: [], recordedBy: brief(JIHYE) }),
    });
    await routed(ctx, { as: "app" });
    await onLeaveEvent(hook, event("leave-approved"));
    const channel = inChannels(slack)[0];
    expect(blocksOf(channel)).toContain("<@U0MINSU01>");
    for (const words of [blocksOf(channel), channel?.params.text ?? ""]) {
      expect(words).not.toContain("U0JIHYE01");
      expect(words).not.toContain("Lee Jihye");
      expect(words).not.toContain("Recorded by");
    }
  });

  it("tells no channel shared with another organization since its route was written", async () => {
    const slack = fakeSlack({
      "conversations.info": (params) => ({
        ok: true,
        channel: {
          id: params.channel,
          name: params.channel === "C0SHARED1" ? "partners" : "general",
          is_ext_shared: params.channel === "C0SHARED1",
        },
      }),
    });
    const { ctx, hook } = await ready(
      { [REQUEST]: view({ state: "approved", asked: [] }) },
      { slack },
    );
    await routed(ctx, { channelId: "C0SHARED1", channelName: "partners" });
    await routed(ctx);
    await onLeaveEvent(hook, event("leave-approved"));
    const told = slack.of("chat.postMessage").map((call) => call.params.channel);
    expect(told).toEqual(["C0GENERAL"]);
    expect(ctx.all("deliveries")[0]?.data).toMatchObject({
      outcome: "sent",
      note: "approved_partly:#partners: shared_channel",
    });
  });

  it.each([
    ["a rejection", "rejected", "님이 반려", "님이 반려했습니다."],
    ["a request sent back", "returned", "님이 보완 요청", "님이 보완을 요청했습니다."],
  ])("says %s with its note, and closes the step that asked", async (_what, state, step, line) => {
    const { hook, slack, views, ctx } = await requested();
    views[REQUEST] = view({ state, decidedBy: brief(JIHYE), note: "Busy <!here> week", asked: [] });
    await onLeaveEvent(hook, event(`leave-${state}`));
    const closed = blocksOf(slack.of("chat.update")[0]);
    expect(closed).toContain(`<@U0JIHYE01> ${step}`);
    expect(closed).not.toContain('"actions"');
    const last = slack.of("chat.postMessage").at(-1);
    expect(blocksOf(last)).toContain(`<@U0JIHYE01> ${line}`);
    expect(blocksOf(last)).toContain("Busy &lt;!here&gt; week");
    expect(last?.params.text).toBe(`Lee Jihye ${line}`);
    expect(ctx.all("threads")[0]?.data.state).toBe(state);
    expect(ctx.all("deliveries").at(-1)?.data).toMatchObject({ outcome: "sent", note: state });
    // No channel hears of it.
    expect(inChannels(slack)).toHaveLength(0);
  });

  it("asks the cancellation of approved leave, and strikes it through once cancelled", async () => {
    const { hook, slack, views } = await requested();
    views[REQUEST] = view({ state: "approved", decidedBy: brief(JIHYE), asked: [] });
    await onLeaveEvent(hook, event("leave-approved"));
    views[REQUEST] = view({
      state: "cancelling",
      decidedBy: brief(JIHYE),
      cancelDecisionId: CANCEL,
      asked: [brief(JIHYE)],
    });
    await onLeaveEvent(hook, event("leave-cancelling"));
    expect(blocksOf(slack.of("chat.postMessage").at(-1))).toContain(CANCEL);
    views[REQUEST] = view({
      state: "cancelled",
      decidedBy: brief(JIHYE),
      cancelDecisionId: CANCEL,
      asked: [],
    });
    await onLeaveEvent(hook, event("leave-cancelled"));
    const updates = slack.of("chat.update").map(blocksOf);
    expect(updates.some((blocks) => blocks.includes("~*휴가 신청*~"))).toBe(true);
    expect(updates.some((blocks) => blocks.includes("~On leave"))).toBe(true);
    expect(updates.some((blocks) => blocks.includes('"Cancelled"'))).toBe(true);
  });

  it.each([
    [true, "HR shows it to colleagues", true],
    [false, "HR keeps it from colleagues", false],
    [undefined, "HR does not say", false],
  ])(
    "says the kind in a channel by HR's setting alone: %s, where %s",
    async (shown, _why, said) => {
      const { hook, slack, views } = await requested();
      const typeShown = shown === undefined ? {} : { typeShown: shown };
      views[REQUEST] = view({
        state: "approved",
        decidedBy: brief(JIHYE),
        asked: [],
        ...typeShown,
      });
      await onLeaveEvent(hook, event("leave-approved"));
      const channel = slack.of("chat.postMessage").at(-1);
      expect(channel?.params.channel).toBe("C0GENERAL");
      for (const words of [blocksOf(channel), channel?.params.text ?? ""]) {
        expect(words).toContain("On leave");
        expect(words.includes("Annual leave")).toBe(said);
        expect(words).not.toContain("annual");
        expect(words).not.toContain("()");
      }
      // The person and whoever decides read it in their conversation all the same.
      expect(blocksOf(slack.of("chat.postMessage")[0])).toContain("연차");
      // Struck through, it says no more than it did.
      views[REQUEST] = view({
        state: "cancelled",
        decidedBy: brief(JIHYE),
        asked: [],
        ...typeShown,
      });
      await onLeaveEvent(hook, event("leave-cancelled"));
      const struck = slack
        .of("chat.update")
        .filter((call) => call.params.channel === "C0GENERAL")
        .map(blocksOf);
      expect(struck).toHaveLength(1);
      expect(struck[0]).toContain("~On leave");
      expect(struck[0]?.includes("Annual leave")).toBe(said);
    },
  );

  it("opens a conversation for the cancellation of leave approved as it was written", async () => {
    const written = { decisionId: null, line: [] } as const;
    const views: Record<string, unknown> = {
      [REQUEST]: view({ ...written, state: "approved", asked: [] }),
    };
    const { hook, slack, ctx } = await ready(views);
    await onLeaveEvent(hook, event("leave-approved"));
    expect(slack.of("conversations.open")).toHaveLength(0);
    views[REQUEST] = view({
      ...written,
      state: "cancelling",
      cancelDecisionId: CANCEL,
      asked: [brief(JIHYE)],
    });
    await onLeaveEvent(hook, event("leave-cancelling"));
    // The person and whoever decides the cancellation, the leave in the person's name first.
    expect(slack.of("conversations.open")[0]?.params.users).toBe("U0MINSU01,U0JIHYE01");
    const [root, ...threaded] = slack.of("chat.postMessage");
    expect(root?.params.username).toBe("Kim Minsu");
    const step = threaded.at(-1);
    expect(step?.params.thread_ts).toBe(ctx.all("threads")[0]?.data.rootTs);
    expect(blocksOf(step)).toContain(`"value":"${CANCEL}"`);
    expect(blocksOf(step)).toContain("<@U0JIHYE01>");
    views[REQUEST] = view({
      ...written,
      state: "cancelled",
      cancelDecisionId: CANCEL,
      asked: [],
    });
    await onLeaveEvent(hook, event("leave-cancelled"));
    expect(
      slack
        .of("chat.update")
        .map(blocksOf)
        .some((blocks) => blocks.includes("~*휴가 신청*~")),
    ).toBe(true);
    expect(blocksOf(slack.of("chat.postMessage").at(-1))).toContain("취소되었습니다");
    expect(ctx.all("threads")[0]?.data.state).toBe("cancelled");
  });

  it("says the leave stands when its cancellation is rejected", async () => {
    const { hook, slack, views } = await requested();
    views[REQUEST] = view({ state: "cancelling", cancelDecisionId: CANCEL });
    await onLeaveEvent(hook, event("leave-cancelling"));
    views[REQUEST] = view({ state: "approved", cancelDecisionId: CANCEL, asked: [] });
    await onLeaveEvent(hook, event("leave-kept"));
    expect(blocksOf(slack.of("chat.postMessage").at(-1))).toContain("휴가가 유지됩니다");
    // Its step says how it ended, in place of the buttons.
    expect(blocksOf(slack.of("chat.update").at(-1))).toContain("취소 반려됨");
  });
});

describe("what stands in the way", () => {
  it("passes over an event while Slack is not connected, or HR's api is off", async () => {
    const unconnected = setup({ hr: fakeHr({ views: { [REQUEST]: view({}) } }) });
    await onLeaveEvent(unconnected.ctx.as(CONSOLE), event("leave-requested"));
    expect(unconnected.ctx.all("deliveries")[0]?.data).toMatchObject({
      outcome: "skipped",
      note: "not_connected",
    });
    const off = setup({ capabilities: ["people:read"] });
    await connected(off.ctx);
    await onLeaveEvent(off.ctx.as(CONSOLE), event("leave-requested"));
    expect(off.ctx.all("deliveries")[0]?.data.note).toBe("no_capability");
    expect(off.slack.calls).toHaveLength(0);
  });

  it("passes over a request nobody of is in Slack, and the end of one nothing was told of", async () => {
    const { ctx, slack } = setup({ hr: fakeHr({ views: { [REQUEST]: view({}) } }) });
    await connected(ctx);
    const hook = ctx.as(CONSOLE);
    await onLeaveEvent(hook, event("leave-requested"));
    expect(ctx.all("deliveries")[0]?.data).toMatchObject({ outcome: "skipped", note: "nobody" });
    const other = setup({ hr: fakeHr({ views: { [REQUEST]: view({ state: "rejected" }) } }) });
    await connected(other.ctx);
    await onLeaveEvent(other.ctx.as(CONSOLE), event("leave-rejected"));
    expect(other.ctx.all("deliveries")[0]?.data).toMatchObject({
      outcome: "skipped",
      note: "no_thread",
    });
    expect(slack.calls).toHaveLength(0);
    expect(other.slack.calls).toHaveLength(0);
  });

  it("says the role HR was not asked to grant is missing", async () => {
    const { ctx, slack } = setup({ grants: [], hr: fakeHr({ views: {} }) });
    await connected(ctx);
    await onLeaveEvent(ctx.as(CONSOLE), event("leave-requested"));
    expect(ctx.all("deliveries")[0]?.data.note).toBe("no_grant");
    expect(slack.calls).toHaveLength(0);
  });

  it.each(["0.11.4", "0.9.12", "not a version"])(
    "leaves an HR before the one it was written for alone, and what is no version: %s",
    async (version) => {
      const { ctx, slack, hr } = setup({ hr: fakeHr({ version, views: { [REQUEST]: view({}) } }) });
      await connected(ctx);
      await linked(ctx, MINSU, "U0MINSU01");
      await linked(ctx, JIHYE, "U0JIHYE01");
      await onLeaveEvent(ctx.as(CONSOLE), event("leave-requested"));
      expect(ctx.all("deliveries")[0]?.data).toMatchObject({
        outcome: "skipped",
        note: `outside:${version}`,
      });
      expect(hr.calls).toHaveLength(0);
      expect(slack.calls).toHaveLength(0);
    },
  );

  it.each(["0.12.0", "0.12.4", "0.13.0", "1.2.0"])(
    "reads HR %s: the one it was written for and every one after it",
    async (version) => {
      const slack = fakeSlack();
      const { ctx } = setup({
        slack,
        hr: fakeHr({ version, views: { [REQUEST]: view({}) } }),
      });
      await connected(ctx);
      await linked(ctx, MINSU, "U0MINSU01");
      await linked(ctx, JIHYE, "U0JIHYE01");
      await onLeaveEvent(ctx.as(CONSOLE), event("leave-requested"));
      expect(ctx.all("deliveries")[0]?.data).toMatchObject({ outcome: "sent", note: "thread" });
      expect(slack.of("chat.postMessage").length).toBeGreaterThan(0);
    },
  );

  it("hands Slack's wait to the console and keeps the failure for the page", async () => {
    const slack = fakeSlack({
      "conversations.open": () => ({ status: 429, headers: { "retry-after": "7" }, body: {} }),
    });
    const { ctx, hook } = await ready({ [REQUEST]: view({}) }, { slack });
    await expect(onLeaveEvent(hook, event("leave-requested"))).rejects.toMatchObject({
      code: "rate_limited",
      data: { retryAfterMs: 7000 },
    });
    const lines = (await activity.run(ctx, { outcome: "failed" })) as ActivityRow[];
    expect(lines).toHaveLength(1);
    expect(lines[0]?.note).toBe("rate_limited");
  });
});

describe("how many a request asks in Slack", () => {
  /** So many people who decide, each with an account in the tests' workspace. */
  const deciders = (many: number): FakePerson[] =>
    Array.from({ length: many }, (_, at) => ({
      ...HANA,
      id: `0199a000-0000-7000-8000-0000000001${String(at).padStart(2, "0")}`,
      login: `decider${at}`,
      name: `Decider ${at}`,
    }));

  it.each([
    [7, 8, 0, "thread"],
    [8, 8, 1, "thread"],
    [17, 8, 10, "thread"],
    // Those beyond are asked by the console alone, and the delivery's line says how many.
    [18, 8, 10, "thread:1"],
    [30, 8, 10, "thread:13"],
  ])(
    "holds the person and %i who decide in a conversation of %i, and asks %i of them directly: %s",
    async (many, members, direct, note) => {
      const people = deciders(many);
      const line = [{ deciders: people.map(brief), mode: "any", approvedBy: [], state: "waiting" }];
      const { ctx, hook, slack } = await ready(
        { [REQUEST]: view({ asked: people.map(brief), line }) },
        { people: [MINSU, JIHYE, ...people] },
      );
      for (const [at, person] of people.entries()) {
        await linked(ctx, person, `U0DECIDER${at}`);
      }
      await onLeaveEvent(hook, event("leave-requested"));
      const [conversation, ...asked] = slack
        .of("conversations.open")
        .map((call) => (call.params.users ?? "").split(","));
      expect(conversation).toHaveLength(members);
      expect(conversation?.[0]).toBe("U0MINSU01");
      expect(asked).toHaveLength(direct);
      // Nobody is asked twice, in the conversation and directly.
      expect(new Set([...(conversation ?? []), ...asked.flat()]).size).toBe(members + direct);
      expect(ctx.all("deliveries").at(-1)?.data).toMatchObject({ outcome: "sent", note });
    },
  );

  it("says how many the next step and a cancellation passed over, and counts nobody who is not in Slack", async () => {
    const people = deciders(20);
    const line = [{ deciders: people.map(brief), mode: "any", approvedBy: [], state: "waiting" }];
    // Two of them have no account in Slack: the thread names those, and they are not counted.
    const views = { [REQUEST]: view({ asked: people.map(brief), line }) };
    const { ctx, hook } = await ready(views, { people: [MINSU, JIHYE, ...people] });
    for (const [at, person] of people.slice(0, 18).entries()) {
      await linked(ctx, person, `U0DECIDER${at}`);
    }
    await onLeaveEvent(hook, event("leave-requested"));
    expect(ctx.all("deliveries").at(-1)?.data.note).toBe("thread:1");
    views[REQUEST] = view({ asked: people.map(brief), line, decisionId: SECOND });
    await onLeaveEvent(hook, event("leave-advanced"));
    expect(ctx.all("deliveries").at(-1)?.data.note).toBe("next_step:1");
    views[REQUEST] = view({
      state: "approved",
      asked: people.map(brief),
      line,
      cancelDecisionId: CANCEL,
    });
    await onLeaveEvent(hook, event("leave-cancelling"));
    expect(ctx.all("deliveries").at(-1)?.data.note).toBe("cancel_asked:1");
  });
});

describe("what Slack, HR or the console refuses", () => {
  /** Minsu's request told in Slack and approved since, with two channels to tell. */
  async function approved(slack: FakeSlack) {
    const views: Record<string, unknown> = { [REQUEST]: view({}) };
    const made = await ready(views, { slack });
    await routed(made.ctx, { channelId: "C0GENERAL", channelName: "general" });
    await routed(made.ctx, { channelId: "C0OFFICE1", channelName: "office" });
    await onLeaveEvent(made.hook, event("leave-requested"));
    views[REQUEST] = view({ state: "approved", decidedBy: brief(JIHYE), asked: [] });
    return { ...made, views };
  }

  it.each(["message_not_found", "token_revoked"])(
    "tells the rest where the step it asked cannot be closed: %s",
    async (error) => {
      const slack = fakeSlack({ "chat.update": () => ({ ok: false, error }) });
      const { ctx, hook } = await approved(slack);
      await onLeaveEvent(hook, event("leave-approved"));
      expect(slack.of("chat.update")).toHaveLength(1);
      expect(inChannels(slack).map((call) => call.params.channel)).toEqual([
        "C0GENERAL",
        "C0OFFICE1",
      ]);
      expect(ctx.all("deliveries").at(-1)?.data).toMatchObject({
        outcome: "sent",
        note: "approved:2",
      });
    },
  );

  it.each([
    ["chat.postMessage", "not_in_channel"],
    ["conversations.info", "channel_not_found"],
  ])("tells the other channels where one is refused at %s, and names it", async (method, error) => {
    const slack = fakeSlack({
      [method]: (params: Readonly<Record<string, string>>) =>
        params.channel === "C0GENERAL"
          ? { ok: false, error }
          : { ok: true, channel: { id: params.channel }, ts: "1794186999.000100" },
    });
    const { ctx, hook } = await approved(slack);
    await onLeaveEvent(hook, event("leave-approved"));
    expect(inChannels(slack).at(-1)?.params.channel).toBe("C0OFFICE1");
    expect(ctx.all("deliveries").at(-1)?.data).toMatchObject({
      outcome: "sent",
      note: `approved_partly:#general: ${error}`,
    });
    expect(ctx.all("threads")[0]?.data.posts).toHaveLength(1);
  });

  it("tells no channel twice where telling the next was put off", async () => {
    let busy = true;
    const slack = fakeSlack({
      "chat.postMessage": (params) =>
        busy && params.channel === "C0OFFICE1"
          ? { status: 429, headers: { "retry-after": "5" }, body: {} }
          : { ok: true, channel: params.channel, ts: "1794186999.000100" },
    });
    const { ctx, hook } = await approved(slack);
    const once = event("leave-approved");
    await expect(onLeaveEvent(hook, once)).rejects.toMatchObject({ code: "rate_limited" });
    // The channel told is kept, and that the approval was said in the thread, for the next try.
    expect(ctx.all("threads")[0]?.data.posts).toHaveLength(1);
    expect(ctx.all("deliveries").at(-1)?.data).toMatchObject({ outcome: "failed", told: ["line"] });
    busy = false;
    await onLeaveEvent(hook, { ...once, attempt: 2 });
    expect(inChannels(slack).map((call) => call.params.channel)).toEqual([
      "C0GENERAL",
      "C0OFFICE1",
      "C0OFFICE1",
    ]);
    // Nor is the approval said twice in the thread.
    const said = slack.of("chat.postMessage").map(blocksOf);
    expect(said.filter((blocks) => blocks.includes("승인되었습니다."))).toHaveLength(1);
    expect(ctx.all("threads")[0]?.data.posts).toHaveLength(2);
    expect(ctx.all("deliveries").at(-1)?.data).toMatchObject({
      outcome: "sent",
      note: "approved:2",
      told: [],
      attempt: 2,
    });
  });

  it("says a line once in the thread where what follows it was put off, and a try between read no request", async () => {
    let busy = true;
    const slack = fakeSlack({
      "chat.postMessage": (params) =>
        busy && (params.blocks ?? "").includes(CANCEL)
          ? { status: 429, headers: { "retry-after": "5" }, body: {} }
          : { ok: true, channel: params.channel, ts: "1794186999.000100" },
    });
    const views: Record<string, unknown> = { [REQUEST]: view({}) };
    const { hook } = await ready(views, { slack });
    await onLeaveEvent(hook, event("leave-requested"));
    const cancelling = view({ state: "cancelling", cancelDecisionId: CANCEL });
    views[REQUEST] = cancelling;
    const once = event("leave-cancelling");
    await expect(onLeaveEvent(hook, once)).rejects.toMatchObject({ code: "rate_limited" });
    // A try between that reads no request keeps what the first said.
    views[REQUEST] = { ...cancelling, request: { ...cancelling.request, from: "no day" } };
    await expect(onLeaveEvent(hook, { ...once, attempt: 2 })).rejects.toBeDefined();
    views[REQUEST] = cancelling;
    busy = false;
    await onLeaveEvent(hook, { ...once, attempt: 3 });
    const said = slack.of("chat.postMessage").map(blocksOf);
    expect(said.filter((blocks) => blocks.includes("취소가 결재를 기다립니다"))).toHaveLength(1);
    // The step put off, and asked.
    expect(said.filter((blocks) => blocks.includes(CANCEL))).toHaveLength(2);
  });

  it("asks a step once in the thread, and each of those asked directly once, where asking one of them was put off", async () => {
    const SORA = { ...HANA, id: "0199a000-0000-7000-8000-000000000005", name: "Choi Sora" };
    const YUNA = { ...HANA, id: "0199a000-0000-7000-8000-000000000006", name: "Han Yuna" };
    let busy = true;
    const slack = fakeSlack({
      "conversations.open": (params) =>
        params.users === "U0SORA001" && busy
          ? { status: 429, headers: { "retry-after": "5" }, body: {} }
          : {
              ok: true,
              channel: { id: params.users?.includes(",") ? "G0CONV1" : `D0${params.users}` },
            },
    });
    const views: Record<string, unknown> = {
      [REQUEST]: view({
        line: [{ deciders: [brief(JIHYE)], mode: "any", approvedBy: [], state: "waiting" }],
      }),
    };
    const people = [MINSU, JIHYE, HANA, SORA, YUNA];
    const { ctx, hook } = await ready(views, { slack, people });
    await onLeaveEvent(hook, event("leave-requested"));
    // Asked after, neither is in the conversation: each is asked directly.
    await linked(ctx, HANA, "U0HANA001");
    await linked(ctx, SORA, "U0SORA001");
    views[REQUEST] = view({ decisionId: SECOND, asked: [brief(HANA), brief(SORA)] });
    const once = event("leave-advanced");
    await expect(onLeaveEvent(hook, once)).rejects.toMatchObject({ code: "rate_limited" });
    busy = false;
    await onLeaveEvent(hook, { ...once, attempt: 2 });
    const asks = slack.of("chat.postMessage").filter((call) => blocksOf(call).includes(SECOND));
    expect(asks.map((call) => call.params.channel)).toEqual([
      "G0CONV1",
      "D0U0HANA001",
      "D0U0SORA001",
    ]);
    const steps = (ctx.all("threads")[0]?.data.steps ?? []) as StepData[];
    const step = steps.find((one) => one.decisionId === SECOND);
    expect(step?.dms.map((dm) => dm.channelId)).toEqual(["D0U0HANA001", "D0U0SORA001"]);
    // Delivered once more by another event of the same decision, it asks nobody again.
    await onLeaveEvent(hook, event("leave-advanced"));
    const asked = () =>
      slack.of("chat.postMessage").filter((call) => blocksOf(call).includes(SECOND));
    expect(asked()).toHaveLength(3);
    // Nor is anyone asked of a step closed since, whose decision is answered.
    views[REQUEST] = view({ state: "approved", decisionId: SECOND, asked: [] });
    await onLeaveEvent(hook, event("leave-approved"));
    await linked(ctx, YUNA, "U0YUNA001");
    views[REQUEST] = view({ decisionId: SECOND, asked: [brief(YUNA)] });
    await onLeaveEvent(hook, event("leave-advanced"));
    expect(asked()).toHaveLength(3);
  });

  it.each([
    ["by its route's name", false, "#general"],
    ["by its id where the route's record is gone too", true, "C0GENERAL"],
  ])(
    "strikes leave cancelled through in the other channels where one is gone, says it once, and names the one gone %s",
    async (_how, unrouted, named) => {
      let gone = false;
      const slack = fakeSlack({
        "chat.update": (params) =>
          gone && params.channel === "C0GENERAL"
            ? { ok: false, error: "channel_not_found" }
            : { ok: true },
      });
      const { ctx, hook, views } = await approved(slack);
      await onLeaveEvent(hook, event("leave-approved"));
      gone = true;
      if (unrouted) {
        const thread = ctx.all("threads")[0];
        const posts = (thread?.data.posts ?? []) as { readonly routeId: string }[];
        await ctx.records("threads").update(thread?.id ?? "", {
          posts: posts.map((post) => ({ ...post, routeId: REQUEST })),
        });
      }
      views[REQUEST] = view({ state: "cancelled", decidedBy: brief(JIHYE), asked: [] });
      const once = event("leave-cancelled");
      const tries: unknown[] = [];
      for (const attempt of [1, 2]) {
        tries.push(
          await onLeaveEvent(hook, { ...once, attempt }).then(
            () => "ok",
            (error: unknown) => String(error),
          ),
        );
      }
      const said = slack
        .of("chat.postMessage")
        .filter((call) => blocksOf(call).includes("취소되었습니다"));
      const struck = slack.of("chat.update").filter((call) => call.params.channel === "C0OFFICE1");
      expect({ tries, said: said.length, struck: struck.length }).toEqual({
        tries: ["ok", "ok"],
        said: 1,
        struck: 1,
      });
      expect(ctx.all("threads")[0]?.data.state).toBe("cancelled");
      expect(ctx.all("deliveries").at(-1)?.data).toMatchObject({
        outcome: "sent",
        note: `cancelled_partly:${named}: channel_not_found`,
        attempt: 1,
      });
    },
  );

  it("hands a wait on a channel's strike-through to the console, and says the cancellation once", async () => {
    let busy = false;
    const slack = fakeSlack({
      "chat.update": (params) =>
        busy && params.channel === "C0OFFICE1"
          ? { status: 429, headers: { "retry-after": "5" }, body: {} }
          : { ok: true },
    });
    const { ctx, hook, views } = await approved(slack);
    await onLeaveEvent(hook, event("leave-approved"));
    busy = true;
    views[REQUEST] = view({ state: "cancelled", decidedBy: brief(JIHYE), asked: [] });
    const once = event("leave-cancelled");
    await expect(onLeaveEvent(hook, once)).rejects.toMatchObject({ code: "rate_limited" });
    busy = false;
    await onLeaveEvent(hook, { ...once, attempt: 2 });
    const said = slack.of("chat.postMessage").map(blocksOf);
    expect(said.filter((blocks) => blocks.includes("취소되었습니다"))).toHaveLength(1);
    // The request and both channels, struck through.
    expect(ctx.all("deliveries").at(-1)?.data).toMatchObject({
      outcome: "sent",
      note: "cancelled:3",
    });
  });

  it.each([
    ["the request's own message", 1],
    ["the step it asks", 2],
  ])(
    "says each message once over two tries, where the console ended the call for %s",
    async (_what, at) => {
      let tried = 0;
      const taken: (string | undefined)[] = [];
      const slack = fakeSlack({
        "chat.postMessage": (params) => {
          tried += 1;
          if (tried === at) {
            throw new PluginRefusal("plugin.timeout", "the call took over ten seconds");
          }
          taken.push(params.thread_ts);
          return { ok: true, channel: params.channel, ts: "1794186999.000100" };
        },
      });
      const { ctx, hook } = await ready({ [REQUEST]: view({}) }, { slack });
      const once = event("leave-requested");
      await expect(onLeaveEvent(hook, once)).rejects.toMatchObject({ code: "plugin.timeout" });
      expect(ctx.all("deliveries")[0]?.data).toMatchObject({
        outcome: "failed",
        note: "console:plugin.timeout",
      });
      await onLeaveEvent(hook, { ...once, attempt: 2 });
      // The request, and the step threaded under it.
      expect(taken).toEqual([undefined, "1794186999.000100"]);
      expect(ctx.all("threads")).toHaveLength(1);
      expect(ctx.all("deliveries")).toHaveLength(1);
      expect(ctx.all("deliveries")[0]?.data).toMatchObject({ outcome: "sent", attempt: 2 });
    },
  );

  it.each(["plugin.not_found", "plugin.forbidden", "plugin.hr.forbidden"])(
    "passes over a request HR does not show the messenger, its role granted: %s",
    async (absent) => {
      const { ctx, slack } = setup({ hr: fakeHr({ absent }) });
      await connected(ctx);
      await onLeaveEvent(ctx.as(CONSOLE), event("leave-requested"));
      expect(ctx.all("deliveries")[0]?.data).toMatchObject({ outcome: "skipped", note: "hidden" });
      expect(slack.calls).toHaveLength(0);
    },
  );

  it.each(["plugin.timeout", "plugin.unavailable"])(
    "hands HR's failure to the console, which tries again, and tells nothing: %s",
    async (absent) => {
      const { ctx, slack } = setup({ hr: fakeHr({ absent }) });
      await connected(ctx);
      await expect(onLeaveEvent(ctx.as(CONSOLE), event("leave-requested"))).rejects.toMatchObject({
        code: absent,
      });
      expect(ctx.all("deliveries")[0]?.data).toMatchObject({
        outcome: "failed",
        note: `console:${absent}`,
      });
      expect(slack.calls).toHaveLength(0);
    },
  );

  it("tells nothing of a request HR answers in another shape than its contract's", async () => {
    const { hook, slack, ctx } = await ready({
      [REQUEST]: { ...view({}), request: { ...view({}).request, from: "<!channel>" } },
    });
    await expect(onLeaveEvent(hook, event("leave-requested"))).rejects.toBeDefined();
    expect(ctx.all("deliveries")[0]?.data).toMatchObject({ outcome: "failed", note: "failed" });
    expect(slack.calls).toHaveLength(0);
  });

  it("reads no request an event names by what is no id of one", async () => {
    const longest = "a".repeat(64);
    const { hook, slack, ctx, hr } = await ready({ [longest]: { ...view({}), id: longest } });
    for (const requestId of ["a".repeat(65), 5, { $ne: "" }, undefined]) {
      await onLeaveEvent(hook, { ...event("leave-requested"), data: { requestId } });
    }
    expect(ctx.all("deliveries").map((line) => [line.data.outcome, line.data.note])).toEqual(
      Array.from({ length: 4 }, () => ["skipped", "not_leave"]),
    );
    expect(hr.calls).toHaveLength(0);
    expect(slack.calls).toHaveLength(0);
    // The longest an id may be is read.
    await onLeaveEvent(hook, event("leave-requested", longest));
    expect(ctx.all("deliveries").at(-1)?.data).toMatchObject({ outcome: "sent", thing: longest });
  });
});
