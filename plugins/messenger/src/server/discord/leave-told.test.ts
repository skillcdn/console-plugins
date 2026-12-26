// Whoever asked for leave, told in a direct message at Discord what became of it, from HR's
// events: each outcome in its own words with who decided and their note, by the member's own
// choices of what they are told and how often; once, not beside the decision's answer the console
// tells of; and nobody told twice, in Slack's thread and here, or of leave that asked nobody.
import type { PluginHookEvent } from "@skillcdn/console/plugin";
import type { TestContext } from "@skillcdn/console/plugin/testing";
import { describe, expect, it } from "vitest";
import { day, notify, onLeaveEvent, onOwnWork } from "../index.js";
import {
  brief,
  CONSOLE,
  connected,
  consoleEvent,
  DISCORD_MINSU,
  DISCORD_ON,
  type DiscordCall,
  discordLinked,
  discordRefusal,
  discordServerOf,
  dmOf,
  fakeDiscord,
  fakeHr,
  HANA,
  JIHYE,
  linked,
  live,
  MEMBER_MINSU,
  MINSU,
  NOW,
  type SetupOptions,
  setup,
} from "../test-fakes.js";

const POSTED = "POST /channels/:id/messages";
const REQUEST = "0199c000-0000-7000-8000-0000000000a1";
const DECISION = "0199b000-0000-7000-8000-00000000d009";

const view = (request: Record<string, unknown> = {}, more: Record<string, unknown> = {}) => ({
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
    decisionId: DECISION,
    cancelDecisionId: null,
    ...request,
  },
  recordedBy: null,
  decidedBy: brief(JIHYE),
  line: [{ state: "done", deciders: [brief(HANA)], approvedBy: [brief(HANA)] }],
  asked: [],
  shownToAll: true,
  ...more,
});

let sequence = 0;
const heard = (kind: string): PluginHookEvent => {
  sequence += 1;
  return {
    source: "plugin",
    id: `plugin:told:${sequence}`,
    attempt: 1,
    kind: `plugin:hr:${kind}`,
    at: NOW.toISOString(),
    plugin: "hr",
    project: null,
    data: { requestId: REQUEST },
  };
};

/** Minsu linked at Discord, in Slack too where `inSlack` says so, their leave as `leave` has it. */
async function ready(
  leave: Record<string, unknown> = view(),
  options: SetupOptions & { readonly inSlack?: boolean } = {},
) {
  const { inSlack = false, ...rest } = options;
  const made = setup({
    capabilities: [...DISCORD_ON, "plugins:hr"],
    caller: MEMBER_MINSU,
    hr: fakeHr({ views: { [REQUEST]: leave } }),
    ...rest,
  });
  if (inSlack) {
    await connected(made.ctx);
    await linked(made.ctx, MINSU, "U0MINSU01");
  }
  await discordServerOf(made.ctx);
  await discordLinked(made.ctx, MINSU, DISCORD_MINSU);
  return { ...made, hook: made.ctx.as(CONSOLE) };
}

interface Said {
  readonly content: string;
  readonly embeds?: readonly { readonly description?: string }[];
  readonly components?: readonly {
    readonly components: readonly { readonly url?: string; readonly custom_id?: string }[];
  }[];
}
const said = (call: DiscordCall | undefined) => call?.body as Said;
const wordsOf = (call: DiscordCall | undefined) =>
  [said(call).content, ...(said(call).embeds ?? []).map((card) => card.description ?? "")].join(
    "\n",
  );
const notesOf = (ctx: TestContext) =>
  ctx.all("deliveries").map((line) => `${line.data.outcome} ${line.data.note}`);

describe("whoever asked for leave, told at Discord", () => {
  it.each([
    ["leave-advanced", "휴가 결재 한 단계 승인, 다음 결재 중", "Park Hana", null],
    ["leave-approved", "휴가 승인", "Lee Jihye", null],
    ["leave-rejected", "휴가 반려", "Lee Jihye", "Take [another](https://evil.test) week"],
    ["leave-returned", "휴가 보완 요청", "Lee Jihye", "Take [another](https://evil.test) week"],
    ["leave-cancelled", "휴가 취소", null, null],
    ["leave-kept", "휴가 취소 반려, 휴가 유지", null, null],
  ])(
    "of %s hears it in its own words, who decided and their note",
    async (kind, words, by, note) => {
      const { hook, ctx, discord } = await ready(view({ note }));
      await onLeaveEvent(hook, heard(kind));
      const [sent] = discord.of(POSTED);
      expect(sent?.ids).toEqual([dmOf(DISCORD_MINSU)]);
      expect(said(sent).content).toContain(words);
      const all = wordsOf(sent);
      expect(all).toContain("연차, 11월 20일");
      if (by !== null) {
        expect(all).toContain(by);
      }
      if (note !== null) {
        expect(all).toContain("Take");
        expect(all).not.toContain("[another](https");
      }
      // Their own reason is not said back to them, and the message leads to their leave on HR's page.
      expect(all).not.toContain("Family trip");
      expect(JSON.stringify(said(sent))).toContain("/plugins/hr/leave");
      expect(notesOf(ctx)).toEqual(["sent told:1"]);
    },
  );

  it("is told once of an event, however often it is delivered", async () => {
    const { hook, discord } = await ready();
    const event = heard("leave-approved");
    await onLeaveEvent(hook, event);
    await onLeaveEvent(hook, { ...event, attempt: 2 });
    expect(discord.of(POSTED)).toHaveLength(1);
  });

  it("hears nothing of what they did, nor of leave recorded for them that asked nobody", async () => {
    const { hook, ctx, discord } = await ready(view({ decisionId: null }));
    for (const kind of ["leave-requested", "leave-cancelling", "leave-approved"]) {
      await onLeaveEvent(hook, heard(kind));
    }
    expect(discord.of(POSTED)).toHaveLength(0);
    expect(new Set(notesOf(ctx))).toEqual(new Set(["skipped nothing_there"]));
  });

  it("hears nothing of leave they cancelled at once themselves, and of one HR cancelled for them", async () => {
    const own = await ready(view({ state: "cancelled" }, { cancelledBy: brief(MINSU) }));
    await onLeaveEvent(own.hook, heard("leave-cancelled"));
    expect(own.discord.of(POSTED)).toHaveLength(0);
    expect(notesOf(own.ctx)).toEqual(["skipped nothing_there"]);
    const byHr = await ready(view({ state: "cancelled" }, { cancelledBy: brief(JIHYE) }));
    await onLeaveEvent(byHr.hook, heard("leave-cancelled"));
    expect(said(byHr.discord.of(POSTED)[0]).content).toContain("휴가 취소 · Lee Jihye");
  });

  it("hears it in Slack's thread alone where they are told there, and here once they chose Discord", async () => {
    const { hook, ctx, discord, slack } = await ready(view(), { inSlack: true });
    await onLeaveEvent(hook, heard("leave-rejected"));
    expect(discord.of(POSTED)).toHaveLength(0);
    expect(slack.of("chat.postMessage")).toHaveLength(0);
    expect(notesOf(ctx)).toEqual(["skipped no_thread"]);
    await notify.run(ctx, { to: "discord" });
    await onLeaveEvent(hook, heard("leave-rejected"));
    expect(discord.of(POSTED)).toHaveLength(1);
    expect(notesOf(ctx)[1]).toBe("sent told:1");
  });

  it("chooses it with the answers to their questions: off, or with the day's message", async () => {
    const { hook, ctx, discord } = await ready();
    await notify.run(ctx, { off: ["answered"] });
    await onLeaveEvent(hook, heard("leave-approved"));
    expect(discord.of(POSTED)).toHaveLength(0);
    await notify.run(ctx, { on: ["answered"], cadence: "daily", at: "09:00" });
    await onLeaveEvent(hook, heard("leave-advanced"));
    await onLeaveEvent(hook, heard("leave-approved"));
    expect(discord.of(POSTED)).toHaveLength(0);
    const [kept] = ctx.all("preferences");
    await hook.records("preferences").update(kept?.id ?? "", { sentOn: "2026-11-08" });
    await day.run(hook);
    const words = wordsOf(discord.of(POSTED)[0]);
    // One thing with all that became of it, what it came to said last.
    expect(words).toContain("휴가 승인");
    expect(words.split("연차, 11월 20일")).toHaveLength(2);
    expect(live(ctx, "waiting")).toEqual([]);
  });

  it("is told of a step by HR's event alone, not by its decision's answer besides", async () => {
    const answered = {
      ...consoleEvent(
        "decision.answered",
        {
          actor: brief(JIHYE),
          agent: null,
          decisionId: DECISION,
          question: "Leave?",
          option: "Approve",
          told: [{ personId: MINSU.id, kind: "answered", woken: false, followed: false }],
        },
        { project: { id: "0199d000-0000-7000-8000-0000000000p1", key: "WEB" } },
      ),
      plugin: "hr",
    };
    const board = {
      decisions: {
        get: async () => ({
          id: DECISION,
          plugin: "hr",
          question: "Leave?",
          body: "",
          answer: null,
          options: [{ id: "1", label: "Approve" }],
        }),
      },
    };
    const { hook, discord } = await ready(view(), { board });
    await onOwnWork(hook, answered);
    expect(discord.of(POSTED)).toHaveLength(0);
    // Where HR shows the messenger no request, the answer is all there is to tell them of.
    const alone = await ready(view(), { board, capabilities: DISCORD_ON });
    await onOwnWork(alone.hook, answered);
    expect(alone.discord.of(POSTED)).toHaveLength(1);
  });

  it("is not told where no account is linked, and the event is tried again where Discord asks to wait", async () => {
    const { hook, ctx, discord } = await ready();
    for (const record of live(ctx, "discord-links")) {
      await hook.records("discord-links").archive(record.id);
    }
    await onLeaveEvent(hook, heard("leave-rejected"));
    expect(discord.of(POSTED)).toHaveLength(0);
    expect(notesOf(ctx)).toEqual(["skipped nothing_there"]);

    let waits = true;
    const slow = await ready(view(), {
      discord: fakeDiscord({
        [POSTED]: () =>
          waits
            ? { status: 429, body: { retry_after: 1 } }
            : { body: { id: "700000000000000001" } },
      }),
    });
    const event = heard("leave-rejected");
    await expect(onLeaveEvent(slow.hook, event)).rejects.toMatchObject({ code: "rate_limited" });
    waits = false;
    await onLeaveEvent(slow.hook, { ...event, attempt: 2 });
    expect(notesOf(slow.ctx)).toEqual(["sent told:1"]);
  });

  it("is passed over where their account takes no message and there is no other", async () => {
    const { hook, ctx } = await ready(view(), {
      discord: fakeDiscord({ [POSTED]: () => discordRefusal(403, 50007) }),
    });
    await onLeaveEvent(hook, heard("leave-rejected"));
    expect(notesOf(ctx)).toEqual(["skipped nothing_there"]);
  });
});
