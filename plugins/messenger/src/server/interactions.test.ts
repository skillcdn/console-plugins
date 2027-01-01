// What Slack posts when someone presses, answered within the request alone (ADR-0011): nothing
// before the signature; the leave form opened for whoever pressed, with what HR says for them, and
// drawn again for the kind chosen; the submission requested for them, HR's refusal said beside the
// field; one's upcoming leave cancelled from a form pushed over it; a decision's button answered
// for the presser, on their plate alone, a refusal told to them through the press's own address.
import { PluginRefusal } from "@skillcdn/console/plugin";
import { describe, expect, it } from "vitest";
import { slackEndpoint } from "./index.js";
import {
  answeredBy,
  brief,
  connected,
  type FakeSlack,
  fakeHr,
  fakeSlack,
  JIHYE,
  linked,
  MINSU,
  NOW,
  OTHER,
  type SetupOptions,
  setup,
  signedRequest,
  TEAM,
} from "./test-fakes.js";

const DECISION = "0199b000-0000-7000-8000-00000000d001";
const RESPONSE_URL = "https://hooks.slack.com/actions/T0TEST01/1/abc";

/** The app in the workspace, and Minsu, who presses unless said, with an account there. */
async function ready(options: SetupOptions = {}) {
  const made = setup(options);
  await connected(made.ctx);
  await linked(made.ctx, MINSU, "U0MINSU01");
  return made;
}

/** What Slack posts, signed as it signs, to the endpoint; what it was answered. */
const send = (ctx: Parameters<typeof slackEndpoint.run>[0], payload: unknown) =>
  slackEndpoint.run(ctx, signedRequest(payload));

/** Minsu's own request as HR answers it to him, approved and his to cancel at once unless said. */
function own(
  id: string,
  from: string,
  overrides: {
    readonly to?: string;
    readonly part?: string;
    readonly state?: string;
    readonly cancellable?: boolean;
    readonly cancellation?: "now" | "decision" | null;
    readonly cancelDeciders?: readonly unknown[];
    readonly asked?: readonly unknown[];
  } = {},
) {
  return {
    id,
    person: brief(MINSU),
    request: {
      type: "annual",
      from,
      to: overrides.to ?? from,
      part: overrides.part ?? "none",
      days: 1,
      reason: "",
      state: overrides.state ?? "approved",
      late: false,
      rule: null,
      note: null,
      decisionId: null,
      cancelDecisionId: null,
      requestedAt: NOW.toISOString(),
      requestedVia: "messenger",
      decidedAt: null,
    },
    recordedBy: null,
    decidedBy: null,
    line: [],
    asked: overrides.asked ?? [],
    mine: true,
    decisionPath: null,
    cancelDecisionPath: null,
    cancellable: overrides.cancellable ?? true,
    cancellation: overrides.cancellation === undefined ? "now" : overrides.cancellation,
    cancelDeciders: overrides.cancelDeciders ?? [],
  };
}

const leaveId = (n: number) => `0199c000-0000-7000-8000-0000000000${String(n).padStart(2, "0")}`;
/** The conversation and the moment of a decision's message, as a press in it names them. */
const CHANNEL = "D0CONV01";
const TS = "1794186001.000100";

/** A leave's cancel button pressed in the form, the form on a kind. */
const cancelPress = (requestId: string, user = "U0MINSU01") => ({
  type: "block_actions",
  user: { id: user, team_id: TEAM },
  team: { id: TEAM },
  trigger_id: "trigger-3",
  view: {
    id: "V0FORM001",
    hash: "hash-1",
    callback_id: "leave-request",
    state: {
      values: { kind: { value: { type: "static_select", selected_option: { value: "comp" } } } },
    },
  },
  actions: [{ action_id: "cancel", type: "button", value: requestId }],
});

/** The cancellation's form submitted, over the leave form `V0FORM001`. */
const cancelSubmission = (metadata: string, reason: string | null, user = "U0MINSU01") => ({
  type: "view_submission",
  user: { id: user, team_id: TEAM },
  team: { id: TEAM },
  view: {
    id: "V0CANCEL1",
    callback_id: "leave-cancel",
    private_metadata: metadata,
    root_view_id: "V0FORM001",
    previous_view_id: "V0FORM001",
    state: { values: { reason: { value: { type: "plain_text_input", value: reason } } } },
  },
});

/** What became of the cancellation closed, back to the leave form `V0FORM001`, or the whole stack. */
const cancelClosed = (metadata: string, cleared = false, user = "U0MINSU01") => ({
  type: "view_closed",
  user: { id: user, team_id: TEAM },
  team: { id: TEAM },
  is_cleared: cleared,
  view: {
    id: "V0CANCEL1",
    callback_id: "leave-cancel",
    private_metadata: metadata,
    root_view_id: "V0FORM001",
    previous_view_id: "V0FORM001",
    state: { values: {} },
  },
});

const shortcut = (user = "U0MINSU01", team = TEAM) => ({
  type: "shortcut",
  callback_id: "leave-request",
  trigger_id: "trigger-1",
  user: { id: user, team_id: team },
  team: { id: team },
});

const submission = (values: Record<string, unknown>, user = "U0MINSU01") => ({
  type: "view_submission",
  user: { id: user, team_id: TEAM },
  team: { id: TEAM },
  view: { callback_id: "leave-request", state: { values } },
});

const filled = (from: string, to: string | null, extra: Record<string, unknown> = {}) => ({
  kind: { value: { type: "static_select", selected_option: { value: "annual" } } },
  from: { value: { type: "datepicker", selected_date: from } },
  to: { value: { type: "datepicker", selected_date: to } },
  "part-quarter": { value: { type: "static_select", selected_option: null } },
  reason: { value: { type: "plain_text_input", value: "Family trip" } },
  ...extra,
});

/** Another kind chosen in the form, as Slack tells it, with the form's id and hash. */
const choose = (kind: string, user = "U0MINSU01") => ({
  type: "block_actions",
  user: { id: user, team_id: TEAM },
  team: { id: TEAM },
  trigger_id: "trigger-2",
  view: {
    id: "V0FORM001",
    hash: "hash-1",
    callback_id: "leave-request",
    state: { values: {} },
  },
  actions: [
    {
      action_id: "value",
      block_id: "kind",
      type: "static_select",
      selected_option: { value: kind },
    },
  ],
});

interface ViewJson {
  readonly callback_id?: string;
  readonly private_metadata?: string;
  readonly notify_on_close?: boolean;
  readonly title: { readonly text: string };
  readonly submit?: { readonly text: string };
  readonly close?: { readonly text: string };
  readonly blocks: readonly {
    readonly type: string;
    readonly block_id?: string;
    readonly text?: { readonly text: string };
    readonly accessory?: { readonly action_id?: string; readonly value?: string };
    readonly optional?: boolean;
    readonly dispatch_action?: boolean;
    readonly label?: { readonly text: string };
    readonly hint?: { readonly text: string };
    readonly element?: {
      readonly options?: readonly { readonly value: string }[];
      readonly initial_option?: { readonly value: string };
    };
    readonly elements?: readonly { readonly text: string }[];
  }[];
}

const viewOf = (call: { readonly params: Readonly<Record<string, string>> } | undefined) =>
  JSON.parse(call?.params.view ?? "{}") as ViewJson;
const blockOf = (view: ViewJson, id: string) => view.blocks.find((block) => block.block_id === id);

/** What was posted to the press's own address: words to the presser alone, or the message anew. */
const saidBack = (slack: FakeSlack) =>
  slack.of("response_url").map(
    (call) =>
      call.json as {
        readonly text: string;
        readonly response_type?: string;
        readonly replace_original: boolean;
        readonly blocks?: readonly {
          readonly type: string;
          readonly text?: { readonly text: string };
          readonly slack_file?: { readonly id: string };
        }[];
      },
  );

const press = (action: string, value: string, url = RESPONSE_URL, user = "U0MINSU01") => ({
  type: "block_actions",
  user: { id: user, team_id: TEAM },
  team: { id: TEAM },
  response_url: url,
  actions: [{ action_id: action, value, type: "button" }],
});

/** A press as Slack sends one made in a message: with the message's conversation and moment. */
const inMessage = <T extends object>(made: T) => ({
  ...made,
  container: { type: "message", channel_id: CHANNEL, message_ts: TS },
});

describe("the signature", () => {
  it("refuses a request signed with another secret, or too old, and reads nothing of it", async () => {
    const { ctx, slack } = setup();
    await connected(ctx);
    const forged = await slackEndpoint.run(ctx, signedRequest(shortcut(), { secret: "other" }));
    expect(forged.status).toBe(401);
    const old = await slackEndpoint.run(
      ctx,
      signedRequest(shortcut(), { at: new Date(NOW.getTime() - 10 * 60 * 1000) }),
    );
    expect(old.status).toBe(401);
    const bare = await slackEndpoint.run(ctx, signedRequest(shortcut(), { signature: "v0=zz" }));
    expect(bare.status).toBe(401);
    expect(slack.calls).toHaveLength(0);
  });

  it("refuses a body, a moment or a header that is not the one signed", async () => {
    const { ctx, slack } = await ready();
    const signed = signedRequest(shortcut());
    const later = String(Number(signed.headers["x-slack-request-timestamp"]) + 1);
    const without = (name: "x-slack-signature" | "x-slack-request-timestamp") =>
      Object.fromEntries(Object.entries(signed.headers).filter(([header]) => header !== name));
    for (const [what, request] of [
      ["another's press", { ...signed, body: signedRequest(shortcut("U0OTHER01")).body }],
      ["a character more", { ...signed, body: `${signed.body} ` }],
      [
        "another moment",
        { ...signed, headers: { ...signed.headers, "x-slack-request-timestamp": later } },
      ],
      ["no signature", { ...signed, headers: without("x-slack-signature") }],
      ["no moment", { ...signed, headers: without("x-slack-request-timestamp") }],
      ["no header", { ...signed, headers: {} }],
    ] as const) {
      expect((await slackEndpoint.run(ctx, request)).status, what).toBe(401);
    }
    expect(slack.calls).toHaveLength(0);
    // The same request as it was signed is taken.
    expect((await slackEndpoint.run(ctx, signed)).status).toBe(200);
  });

  it.each([
    [-300, 200],
    [-301, 401],
    [300, 200],
    [301, 401],
  ])(
    "answers a request signed %i seconds from the console's clock with %i",
    async (seconds, status) => {
      const { ctx, slack } = await ready();
      const at = new Date(NOW.getTime() + seconds * 1000);
      expect((await slackEndpoint.run(ctx, signedRequest(shortcut(), { at }))).status).toBe(status);
      expect(slack.calls.length > 0).toBe(status === 200);
    },
  );

  it.each([
    ["holds no signing secret", {}],
    ["cannot verify with the one it holds", { slackSigningSecret: { [TEAM]: "kept by key" } }],
  ] as const)("refuses every request where the console %s", async (_why, secrets) => {
    const { ctx, slack } = await ready({ secrets });
    expect((await send(ctx, shortcut())).status).toBe(401);
    expect(slack.calls).toHaveLength(0);
  });

  it("answers a signed request with no payload as a bad request", async () => {
    const { ctx } = setup();
    await connected(ctx);
    const request = signedRequest(shortcut());
    const empty = { ...request, body: "" };
    const resigned = signedRequest(null);
    expect((await slackEndpoint.run(ctx, { ...resigned })).status).toBe(400);
    expect((await slackEndpoint.run(ctx, empty)).status).toBe(401);
  });

  it("passes over a press from a workspace the app is not installed in", async () => {
    const { ctx, slack } = await ready();
    const answer = await send(ctx, shortcut("U0MINSU01", OTHER.id));
    expect(answer.status).toBe(200);
    expect(slack.calls).toHaveLength(0);
    // Nor is a payload that names no workspace read further.
    const bare = await send(ctx, { type: "shortcut", user: 5 });
    expect(bare.status).toBe(200);
    expect(slack.calls).toHaveLength(0);
  });

  it("answers a press in the workspace it came from, the presser matched by their account there", async () => {
    const { ctx, slack, hr } = setup();
    await connected(ctx);
    await connected(ctx, "ko", OTHER);
    // The same member id in the default workspace is someone else's: the press is the other's.
    await linked(ctx, JIHYE, "U0MINSU01");
    await linked(ctx, MINSU, "U0MINSU01", null, OTHER.id);
    await send(ctx, shortcut("U0MINSU01", OTHER.id));
    expect(hr.calls[0]?.as).toBe(MINSU.id);
    expect(slack.of("views.open")[0]?.secrets).toEqual([
      { name: "slackBotToken", key: OTHER.id, as: "bearer" },
    ]);
  });
});

describe("the leave shortcut", () => {
  it("opens the form for the person who pressed, with HR's kinds and their balance", async () => {
    const { ctx, slack, hr } = await ready();
    const answer = await send(ctx, shortcut());
    expect(answer.status).toBe(200);
    expect(hr.calls.map((call) => [call.as, call.name])).toEqual([
      [MINSU.id, "types"],
      [MINSU.id, "balance"],
    ]);
    const open = slack.of("views.open")[0];
    expect(open?.params.trigger_id).toBe("trigger-1");
    const view = viewOf(open);
    expect(view.callback_id).toBe("leave-request");
    expect(view.title.text).toBe("휴가");
    // What is left comes first, of the kinds that keep a balance.
    expect(view.blocks[0]?.elements?.[0]?.text).toBe("남은 휴가: 연차 12.5일");
    // HR's order, the disabled kind left out; annual leave chosen first, as HR's own form does,
    // its rules under it, its quarters offered, a reason optional.
    const kind = blockOf(view, "kind");
    expect(kind?.element?.options?.map((option) => option.value)).toEqual([
      "sick",
      "annual",
      "comp",
    ]);
    expect(kind?.element?.initial_option?.value).toBe("annual");
    expect(kind?.dispatch_action).toBe(true);
    expect(kind?.hint?.text).toBe("Annual leave rules, in a sentence.");
    expect(blockOf(view, "part-quarter")?.element?.options?.map((option) => option.value)).toEqual([
      "am",
      "pm",
      "q1",
      "q2",
      "q3",
      "q4",
    ]);
    expect(blockOf(view, "part-quarter")?.label?.text).toBe("반차·반반차");
    expect(blockOf(view, "reason")?.optional).toBe(true);
  });

  it("tells someone HR keeps no leave for that they cannot request it, in place of the form", async () => {
    const { ctx, slack } = await ready({ hr: fakeHr({ enrolled: false }) });
    await send(ctx, shortcut());
    const view = viewOf(slack.of("views.open")[0]);
    expect(view.title.text).toBe("휴가 대상 아님");
    expect(view.blocks.some((block) => block.block_id === "kind")).toBe(false);
  });

  it("tells a presser with no linked account so, and reads nothing of HR", async () => {
    const { ctx, slack, hr } = setup();
    await connected(ctx);
    await send(ctx, shortcut("U0NOBODY1"));
    const view = viewOf(slack.of("views.open")[0]);
    expect(view.title.text).toBe("연결되지 않음");
    expect(hr.calls).toHaveLength(0);
  });

  it("says leave cannot be requested where HR is off", async () => {
    const { ctx, slack } = await ready({ hr: fakeHr({ absent: true }) });
    await send(ctx, shortcut());
    const view = viewOf(slack.of("views.open")[0]);
    expect(view.title.text).toBe("사용할 수 없음");
  });

  it.each([
    ["Slack refuses it", () => ({ ok: false, error: "expired_trigger_id" })],
    [
      "the console ends the call",
      () => {
        throw new PluginRefusal("plugin.timeout", "the call took over ten seconds");
      },
    ],
  ])("answers the press all the same where the form does not open: %s", async (_why, open) => {
    const { ctx } = await ready({ slack: fakeSlack({ "views.open": open }) });
    // An error here would have Slack say the app failed, and post the press again.
    expect(await send(ctx, shortcut())).toEqual({ status: 200 });
    expect(ctx.logged.map((line) => line.message)).toEqual(["the leave form did not open"]);
  });
});

/** What a form says where HR's api cannot be reached, by the console's code, or fails otherwise. */
const HR_ABSENT = [
  "plugin.disabled",
  "plugin.needs_consent",
  "plugin.not_found",
  "plugin.unavailable",
] as const;
const HR_FAILED = ["plugin.timeout", "plugin.forbidden", "plugin.invalid_args"] as const;
const UNAVAILABLE = "지금은 Slack에서 휴가를 신청할 수 없습니다. 콘솔에서 신청하세요.";

describe("a kind chosen in the form", () => {
  it("draws the form again for it: its parts of a day, its reason, its rules, the days kept", async () => {
    const { ctx, slack, answered } = await ready();
    expect((await send(ctx, choose("sick"))).status).toBe(200);
    const update = slack.of("views.update")[0];
    expect(update?.params).toMatchObject({ view_id: "V0FORM001", hash: "hash-1" });
    const sick = viewOf(update);
    expect(blockOf(sick, "kind")?.element?.initial_option?.value).toBe("sick");
    expect(blockOf(sick, "kind")?.hint?.text).toBe("Sick leave rules, in a sentence.");
    // Whole days alone, a reason asked.
    expect(sick.blocks.some((block) => block.block_id?.startsWith("part"))).toBe(false);
    expect(blockOf(sick, "reason")?.optional).toBe(false);
    expect(blockOf(sick, "reason")?.hint?.text).toBe("이 휴가는 사유가 필요합니다.");
    // The days' fields keep their ids, so that Slack keeps what was picked in them.
    expect(blockOf(sick, "from")).toBeDefined();
    expect(blockOf(sick, "to")).toBeDefined();
    await send(ctx, choose("comp"));
    const comp = viewOf(slack.of("views.update")[1]);
    expect(blockOf(comp, "part-half")?.element?.options?.map((option) => option.value)).toEqual([
      "am",
      "pm",
    ]);
    expect(blockOf(comp, "part-half")?.label?.text).toBe("반차");
    expect(blockOf(comp, "reason")).toBeUndefined();
    expect(blockOf(comp, "kind")?.hint).toBeUndefined();
    expect(answered).toHaveLength(0);
  });

  it("draws the first kind for a choice that is none of HR's, and lets a form changed since be", async () => {
    const slack = fakeSlack({ "views.update": () => ({ ok: false, error: "hash_conflict" }) });
    const { ctx } = await ready({ slack });
    const answer = await send(ctx, choose("../../etc"));
    expect(answer).toEqual({ status: 200 });
    const view = viewOf(slack.of("views.update")[0]);
    expect(blockOf(view, "kind")?.element?.initial_option?.value).toBe("annual");
  });

  it("draws nothing for a presser with no linked account", async () => {
    const { ctx, slack, hr } = setup();
    await connected(ctx);
    await send(ctx, choose("sick", "U0NOBODY1"));
    expect(slack.of("views.update")).toHaveLength(0);
    expect(hr.calls).toHaveLength(0);
  });
});

describe("the form's submission", () => {
  it("requests the leave for the person, as HR's request takes it, and closes the form", async () => {
    const { ctx, hr } = await ready();
    const answer = await send(ctx, submission(filled("2026-11-20", "2026-11-21")));
    expect(answer).toEqual({ status: 200 });
    expect(hr.calls).toEqual([
      {
        as: MINSU.id,
        name: "request",
        input: { type: "annual", from: "2026-11-20", to: "2026-11-21", reason: "Family trip" },
      },
    ]);
    // The workspace it was made in is kept, for its thread to be begun there; nothing is written in Slack.
    expect(ctx.all("threads")[0]?.data).toMatchObject({
      plugin: "hr",
      thing: "req-new",
      personId: MINSU.id,
      teamId: TEAM,
      channelId: null,
      rootTs: null,
      steps: [],
    });
  });

  it.each([
    ["not_enough", "from"],
    ["reason_required", "reason"],
    ["part", "part-quarter"],
    ["span", "to"],
    ["unknown_type", "kind"],
    ["too_late", "from"],
  ])("says HR's refusal %s in HR's words, beside the field %s", async (code, field) => {
    const { ctx } = await ready({
      hr: fakeHr({
        request: () => {
          throw new PluginRefusal(`plugin.hr.${code}`, `HR의 말: ${code}`);
        },
      }),
    });
    const answer = await send(ctx, submission(filled("2026-11-20", "2026-11-21")));
    expect(answer.body).toEqual({
      response_action: "errors",
      errors: { [field]: `HR의 말: ${code}` },
    });
    // Nothing was requested, so no thread is kept for it.
    expect(ctx.all("threads")).toHaveLength(0);
  });

  it.each([
    ...HR_ABSENT.map((code) => [code, UNAVAILABLE] as const),
    ...HR_FAILED.map(
      (code) => [code, "신청하지 못했습니다. 다시 시도하거나 콘솔에서 신청하세요."] as const,
    ),
  ])("says in its own words what the console says of HR: %s", async (code, said) => {
    const { ctx } = await ready({
      hr: fakeHr({
        request: () => {
          throw new PluginRefusal(code, "the console's own words");
        },
      }),
    });
    const answer = await send(ctx, submission(filled("2026-11-20", "2026-11-21")));
    expect(answer.body).toEqual({ response_action: "errors", errors: { from: said } });
    expect(ctx.all("threads")).toHaveLength(0);
  });

  it("says a refusal about a field the form does not hold beside the first day", async () => {
    const hr = fakeHr({
      request: () => {
        throw new PluginRefusal("plugin.hr.reason_required", "사유가 필요합니다.");
      },
    });
    const { ctx } = await ready({ hr });
    const values = filled("2026-11-20", null) as Record<string, unknown>;
    delete values.reason;
    const answer = await send(ctx, submission(values));
    expect(answer.body).toEqual({
      response_action: "errors",
      errors: { from: "사유가 필요합니다." },
    });
  });

  it("refuses a last day before the first, and a part that is none of HR's, before HR is asked", async () => {
    const { ctx, hr } = await ready();
    const backwards = await send(ctx, submission(filled("2026-11-20", "2026-11-19")));
    expect(backwards.body).toMatchObject({
      response_action: "errors",
      errors: { to: "종료일이 시작일보다 앞입니다." },
    });
    const odd = await send(
      ctx,
      submission(
        filled("2026-11-20", null, {
          "part-quarter": {
            value: { type: "static_select", selected_option: { value: "evening" } },
          },
        }),
      ),
    );
    expect(odd.body).toMatchObject({ response_action: "errors" });
    expect(hr.calls).toHaveLength(0);
  });
});

describe("one's upcoming leave, and its cancellation", () => {
  it("lists the leave one may cancel above the form, the nearest first, five at most", async () => {
    const hr = fakeHr({
      requests: [
        own(leaveId(6), "2026-12-24"),
        own(leaveId(1), "2026-11-12", { part: "am" }),
        own(leaveId(2), "2026-11-20", { to: "2026-11-21", state: "requested" }),
        own(leaveId(9), "2026-11-10", { cancellable: false, cancellation: null }),
        own(leaveId(3), "2026-11-25"),
        own(leaveId(4), "2026-12-01"),
        own(leaveId(5), "2026-12-10"),
      ],
    });
    const { ctx, slack } = await ready({ hr });
    await send(ctx, shortcut());
    // One's own, from today on the workspace's clock.
    expect(hr.calls.find((call) => call.name === "requests")).toEqual({
      as: MINSU.id,
      name: "requests",
      input: { from: "2026-11-09", limit: 200 },
    });
    const view = viewOf(slack.of("views.open")[0]);
    const listed = view.blocks.filter((block) => block.accessory?.action_id === "cancel");
    expect(listed.map((block) => block.accessory?.value)).toEqual([1, 2, 3, 4, 5].map(leaveId));
    expect(listed[0]?.text?.text).toContain("*연차*");
    expect(listed[0]?.text?.text).toContain("오전 반차");
    expect(listed[0]?.text?.text).toContain("승인됨");
    expect(listed[1]?.text?.text).toContain("결재 대기");
    expect(view.blocks.some((block) => block.text?.text === "*예정된 내 휴가*")).toBe(true);
    const more = view.blocks.find((block) => block.elements?.[0]?.text.startsWith("외 1건"));
    expect(more?.elements?.[0]?.text).toBe(
      "외 1건 · <https://console.example.test/plugins/hr/leave|콘솔에서 모두 보기>",
    );
    // The list stands between what is left and the fields.
    const kindAt = view.blocks.findIndex((block) => block.block_id === "kind");
    expect(view.blocks[kindAt - 1]?.type).toBe("divider");
  });

  it("lists nothing where HR answers no leave one may cancel", async () => {
    const hr = fakeHr({
      requests: [own(leaveId(9), "2026-11-10", { cancellable: false, cancellation: null })],
    });
    const { ctx, slack } = await ready({ hr });
    await send(ctx, shortcut());
    const view = viewOf(slack.of("views.open")[0]);
    expect(view.blocks.some((block) => block.accessory !== undefined)).toBe(false);
    expect(view.blocks.some((block) => block.type === "divider")).toBe(false);
  });

  it("pushes the form that cancels a leave, saying what cancelling it comes to", async () => {
    const hr = fakeHr({
      views: {
        [leaveId(1)]: own(leaveId(1), "2026-11-12", {
          cancellation: "decision",
          cancelDeciders: [brief(JIHYE)],
        }),
        [leaveId(2)]: own(leaveId(2), "2026-11-20"),
        [leaveId(3)]: own(leaveId(3), "2026-11-25", { cancellable: false, cancellation: null }),
        [leaveId(4)]: own(leaveId(4), "2026-11-27", {
          cancellation: "decision",
          // Someone the console erased, as HR answers one.
          cancelDeciders: [{ id: "erased-1", login: "removed member", name: null, erased: true }],
        }),
      },
    });
    const { ctx, slack } = await ready({ hr });
    expect((await send(ctx, cancelPress(leaveId(1)))).status).toBe(200);
    const push = slack.of("views.push")[0];
    expect(push?.params.trigger_id).toBe("trigger-3");
    const decision = viewOf(push);
    expect(decision.callback_id).toBe("leave-cancel");
    expect(JSON.parse(decision.private_metadata ?? "{}")).toEqual({ id: leaveId(1), kind: "comp" });
    expect(decision.title.text).toBe("휴가 취소");
    expect(decision.submit?.text).toBe("취소하기");
    expect(decision.close?.text).toBe("돌아가기");
    expect(decision.blocks[0]?.text?.text).toContain("*연차*");
    expect(decision.blocks[1]?.elements?.[0]?.text).toBe("Lee Jihye 님의 결재를 거쳐 취소됩니다.");
    expect(blockOf(decision, "reason")?.optional).toBe(true);
    expect(hr.calls.find((call) => call.name === "request-view")).toEqual({
      as: MINSU.id,
      name: "request-view",
      input: { id: leaveId(1) },
    });
    await send(ctx, cancelPress(leaveId(2)));
    expect(viewOf(slack.of("views.push")[1]).blocks[1]?.elements?.[0]?.text).toBe(
      "바로 취소됩니다.",
    );
    await send(ctx, cancelPress(leaveId(4)));
    expect(viewOf(slack.of("views.push")[2]).blocks[1]?.elements?.[0]?.text).toBe(
      "삭제된 구성원 님의 결재를 거쳐 취소됩니다.",
    );
    await send(ctx, cancelPress(leaveId(3)));
    const cannot = viewOf(slack.of("views.push")[3]);
    expect(cannot.blocks[1]?.elements?.[0]?.text).toBe("이 휴가는 지금 취소할 수 없습니다.");
    expect(cannot.submit).toBeUndefined();
    expect(blockOf(cannot, "reason")).toBeUndefined();
  });

  it("says a leave HR does not show the person is gone, and reads nothing for a value that is no id", async () => {
    const { ctx, slack, hr } = await ready();
    await send(ctx, cancelPress(leaveId(7)));
    const gone = viewOf(slack.of("views.push")[0]);
    expect(gone.title.text).toBe("휴가 취소");
    expect(gone.blocks[0]?.text?.text).toBe("이 휴가를 찾을 수 없습니다.");
    const before = hr.calls.length;
    await send(ctx, cancelPress("<!channel>"));
    expect(hr.calls).toHaveLength(before);
    expect(slack.of("views.push")).toHaveLength(1);
  });

  it("cancels the leave for whoever submitted and says it is done, the form below drawn again once it is closed", async () => {
    const hr = fakeHr({
      requests: [own(leaveId(2), "2026-11-20")],
      cancel: (_, input) => ({
        text: "Cancelled.",
        request: own((input as { id: string }).id, "2026-11-12", {
          state: "cancelled",
          cancellable: false,
          cancellation: null,
        }),
        waiting: null,
      }),
    });
    const { ctx, slack } = await ready({ hr });
    const answer = await send(
      ctx,
      cancelSubmission(JSON.stringify({ id: leaveId(1), kind: "comp" }), "  Plans changed  "),
    );
    expect(hr.calls.find((call) => call.name === "cancel")).toEqual({
      as: MINSU.id,
      name: "cancel",
      input: { id: leaveId(1), reason: "Plans changed" },
    });
    const body = answer.body as { response_action: string; view: ViewJson };
    expect(body.response_action).toBe("update");
    expect(body.view.blocks[0]?.text?.text).toBe("취소했습니다.");
    expect(body.view.close?.text).toBe("닫기");
    expect(body.view.notify_on_close).toBe(true);
    // Nothing more within the submission's three seconds.
    expect(slack.of("views.update")).toHaveLength(0);
    // Closed, back to the form below: its list read again, on the kind it was on.
    const reads = hr.calls.length;
    await send(ctx, cancelClosed(body.view.private_metadata ?? ""));
    expect(hr.calls.slice(reads).every((call) => call.as === MINSU.id)).toBe(true);
    const update = slack.of("views.update")[0];
    expect(update?.params.view_id).toBe("V0FORM001");
    const form = viewOf(update);
    expect(blockOf(form, "kind")?.element?.initial_option?.value).toBe("comp");
    expect(form.blocks.filter((block) => block.accessory !== undefined)).toHaveLength(1);
  });

  it("draws nothing again for a stack closed whole, a presser with no account, or a form it did not write", async () => {
    const hr = fakeHr({ requests: [own(leaveId(2), "2026-11-20")] });
    const { ctx, slack } = await ready({ hr });
    const metadata = JSON.stringify({ id: leaveId(1), kind: "comp" });
    for (const closed of [
      cancelClosed(metadata, true),
      cancelClosed(metadata, false, "U0NOBODY1"),
      cancelClosed("not json"),
      cancelClosed(JSON.stringify({ id: "../../etc" })),
      { ...cancelClosed(metadata), view: { ...cancelClosed(metadata).view, callback_id: "other" } },
      { ...cancelClosed(metadata), team: { id: OTHER.id }, user: { id: "U0MINSU01" } },
    ]) {
      expect((await send(ctx, closed)).status).toBe(200);
    }
    expect(slack.of("views.update")).toHaveLength(0);
    expect(hr.calls).toHaveLength(0);
  });

  it("says HR took a cancellation whose answer it cannot read, never that it failed", async () => {
    const hr = fakeHr({ cancel: () => ({ unexpected: true }) });
    const { ctx } = await ready({ hr });
    const answer = await send(ctx, cancelSubmission(JSON.stringify({ id: leaveId(1) }), null));
    const body = answer.body as { response_action: string; view: ViewJson };
    expect(body.response_action).toBe("update");
    expect(body.view.blocks[0]?.text?.text).toBe(
      "취소를 HR에 보냈습니다. 어떻게 되었는지는 콘솔의 내 휴가에서 볼 수 있습니다.",
    );
  });

  it("says a cancellation that waits for a decision, and whom it asks", async () => {
    const hr = fakeHr({
      cancel: (_, input) => ({
        text: "Asked.",
        request: own((input as { id: string }).id, "2026-11-12", {
          state: "cancelling",
          cancellable: false,
          cancellation: null,
          asked: [brief(JIHYE)],
        }),
        waiting: "0199b000-0000-7000-8000-00000000d003",
      }),
    });
    const { ctx } = await ready({ hr });
    const answer = await send(ctx, cancelSubmission(JSON.stringify({ id: leaveId(1) }), null));
    const body = answer.body as { view: ViewJson };
    expect(body.view.blocks[0]?.text?.text).toBe(
      "취소 결재를 올렸습니다. Lee Jihye 님이 결재합니다.",
    );
    expect(hr.calls.find((call) => call.name === "cancel")?.input).toEqual({ id: leaveId(1) });
  });

  it("says HR's refusal beside the reason, and draws nothing again", async () => {
    const hr = fakeHr({
      cancel: () => {
        throw new PluginRefusal("plugin.hr.hr_only", "인사 담당만 취소할 수 있습니다.");
      },
    });
    const { ctx, slack } = await ready({ hr });
    const answer = await send(ctx, cancelSubmission(JSON.stringify({ id: leaveId(1) }), null));
    expect(answer.body).toEqual({
      response_action: "errors",
      errors: { reason: "인사 담당만 취소할 수 있습니다." },
    });
    expect(slack.of("views.update")).toHaveLength(0);
  });

  it.each([
    ...HR_ABSENT.map((code) => [code, UNAVAILABLE] as const),
    ...HR_FAILED.map(
      (code) => [code, "취소하지 못했습니다. 다시 시도하거나 콘솔에서 취소하세요."] as const,
    ),
  ])("says in its own words what the console says of HR's cancel: %s", async (code, said) => {
    const { ctx } = await ready({
      hr: fakeHr({
        cancel: () => {
          throw new PluginRefusal(code, "the console's own words");
        },
      }),
    });
    const answer = await send(ctx, cancelSubmission(JSON.stringify({ id: leaveId(1) }), null));
    expect(answer.body).toEqual({ response_action: "errors", errors: { reason: said } });
  });

  it("puts to HR a reason of 2,000 characters, and none longer", async () => {
    const reasons: unknown[] = [];
    const hr = fakeHr({
      cancel: (_, input) => {
        reasons.push((input as { readonly reason?: unknown }).reason);
        return {};
      },
    });
    const { ctx } = await ready({ hr });
    const metadata = JSON.stringify({ id: leaveId(1) });
    const long = await send(ctx, cancelSubmission(metadata, "가".repeat(2001)));
    expect(long.body).toMatchObject({ response_action: "errors" });
    expect(reasons).toEqual([]);
    await send(ctx, cancelSubmission(metadata, "가".repeat(2000)));
    expect(reasons).toEqual(["가".repeat(2000)]);
  });

  it("cancels nothing for what the form did not carry, nor for a presser with no account", async () => {
    const cancelled: unknown[] = [];
    const hr = fakeHr({
      cancel: (_, input) => {
        cancelled.push(input);
        return {};
      },
    });
    const { ctx } = await ready({ hr });
    for (const metadata of ["", "not json", JSON.stringify({ id: "../../etc" }), "[]"]) {
      const answer = await send(ctx, cancelSubmission(metadata, null));
      expect(answer.body).toEqual({
        response_action: "errors",
        errors: { reason: "취소하지 못했습니다. 다시 시도하거나 콘솔에서 취소하세요." },
      });
    }
    const stranger = await send(
      ctx,
      cancelSubmission(JSON.stringify({ id: leaveId(1) }), null, "U0NOBODY1"),
    );
    expect(stranger.body).toMatchObject({ response_action: "errors" });
    expect(cancelled).toHaveLength(0);
  });
});

/** A decision told at once that waits, as the console answers it to the messenger. */
const waiting = (overrides: Record<string, unknown> = {}) => ({
  id: DECISION,
  question: "Ship the <!channel> page?",
  options: [
    { id: "1", label: "Ship it", key: "ship" },
    { id: "2", label: "Wait a week" },
  ],
  answer: null,
  plugin: null,
  ...overrides,
});

describe("an option of a decision told at once", () => {
  it("answers for whoever pressed, by the option's key or its label, and draws the message again with their answer", async () => {
    const { ctx, slack, answered } = await ready({
      board: { decisions: { get: async (id) => (id === DECISION ? waiting() : null) } },
    });
    const answer = await send(ctx, press("decide-2", `${DECISION} 2`));
    expect(answer).toEqual({ status: 200 });
    await send(ctx, press("decide-1", `${DECISION} 1`));
    expect(answered).toEqual([
      { decisionId: DECISION, answer: { option: "Wait a week" }, for: MINSU.id },
      { decisionId: DECISION, answer: { optionKey: "ship" }, for: MINSU.id },
    ]);
    const drawn = saidBack(slack)[0];
    expect(drawn?.replace_original).toBe(true);
    expect(drawn?.blocks?.[0]?.text?.text).toBe(
      `*내 답: Wait a week*\n<https://console.example.test/decisions/${DECISION}|Ship the &lt;!channel&gt; page?>`,
    );
    expect(drawn?.text).toContain("내 답: Wait a week");
    expect(JSON.stringify(drawn)).not.toContain("<!channel>");
    // No button is left to press.
    expect(JSON.stringify(drawn)).not.toContain('"actions"');
  });

  it("draws the message again whole: its body, the pictures it showed by their copies, its files, and no button", async () => {
    const PICTURE = "0199f000-0000-7000-8000-0000000000f1";
    const decision = waiting({
      body: "Why:\n\n![HUD](hud.png)\n\nAfter <!here>",
      files: [
        { id: PICTURE, file: { name: "hud.png", size: 11, contentType: "image/png", sha256: "a" } },
        {
          id: "0199f000-0000-7000-8000-0000000000f2",
          file: { name: "plan.pdf", size: 12, contentType: "application/pdf", sha256: "b" },
        },
      ],
    });
    const { ctx, slack } = await ready({ board: { decisions: { get: async () => decision } } });
    // Where the message was sent and what it showed, as the hook that sent it kept it.
    await ctx.records("asked").create({
      decisionId: DECISION,
      personId: MINSU.id,
      teamId: TEAM,
      channelId: CHANNEL,
      ts: TS,
      shown: [{ fileId: PICTURE, slackId: "F0COPY0001" }],
    });
    await send(ctx, inMessage(press("decide-1", `${DECISION} 1`)));
    const drawn = saidBack(slack)[0]?.blocks ?? [];
    expect(drawn.map((block) => block.type)).toEqual([
      "section",
      "section",
      "image",
      "section",
      "context",
      "context",
    ]);
    expect(drawn[0]?.text?.text).toContain("*내 답: Ship it*");
    expect(drawn[1]?.text?.text).toBe("Why:");
    expect(drawn[2]?.slack_file).toEqual({ id: "F0COPY0001" });
    expect(drawn[3]?.text?.text).toBe("After &lt;!here&gt;");
    // The files line names what the message did not show, as it did.
    expect(JSON.stringify(drawn[4])).toContain("파일: plan.pdf — ");
    expect(JSON.stringify(drawn)).not.toContain("<!here>");
    // A message the record does not know, as one sent before it was kept, names its picture.
    const elsewhere = {
      ...press("decide-1", `${DECISION} 1`),
      container: { type: "message", channel_id: CHANNEL, message_ts: "1794186002.000100" },
    };
    await send(ctx, elsewhere);
    const before = JSON.stringify(saidBack(slack)[1]);
    expect(before).not.toContain("slack_file");
    expect(before).toContain("[그림: HUD]");
  });

  it("draws the message again with the answer where the decision is answered already, and answers nothing", async () => {
    const BY_JIHYE = "0199b000-0000-7000-8000-00000000d003";
    const BY_MINSU = "0199b000-0000-7000-8000-00000000d004";
    const BY_NOBODY = "0199b000-0000-7000-8000-00000000d005";
    const IN_OWN_WORDS = "0199b000-0000-7000-8000-00000000d006";
    const OF_NO_OPTION = "0199b000-0000-7000-8000-00000000d007";
    const { ctx, slack, answered } = await ready({
      board: {
        decisions: {
          get: async (id) =>
            waiting({
              id,
              // The console keeps an answer in someone's own words as one more option, marked so.
              options: [
                { id: "1", label: "Ship <!here>" },
                { id: "2", label: "Wait" },
                ...(id === IN_OWN_WORDS
                  ? [{ id: "3", label: "Ask <!here> first", own: true }]
                  : []),
              ],
              answer: {
                ...answeredBy(JIHYE, id === IN_OWN_WORDS ? "3" : id === OF_NO_OPTION ? "9" : "1"),
                by: id === BY_JIHYE ? brief(JIHYE) : id === BY_MINSU ? brief(MINSU) : null,
              },
            }),
        },
      },
    });
    await linked(ctx, JIHYE, "U0JIHYE01");
    for (const id of [BY_JIHYE, BY_MINSU, BY_NOBODY, IN_OWN_WORDS]) {
      await send(ctx, press("decide-1", `${id} 1`));
    }
    const drawn = saidBack(slack);
    expect(drawn.map((one) => one.replace_original)).toEqual([true, true, true, true]);
    // Someone else's, mentioned where they have an account in the workspace; the presser's own;
    // one the console names nobody for; and one in someone's own words, by its option's label.
    expect(drawn.map((one) => one.blocks?.[0]?.text?.text.split("\n")[0])).toEqual([
      "*<@U0JIHYE01> 님의 답: Ship &lt;!here&gt;*",
      "*내 답: Ship &lt;!here&gt;*",
      "*답: Ship &lt;!here&gt;*",
      "*답: Ask &lt;!here&gt; first*",
    ]);
    // An answer that names none of its options, which the console never gives, is not drawn: the
    // presser alone is told that it is answered, and its id is said nowhere.
    await send(ctx, press("decide-1", `${OF_NO_OPTION} 1`));
    expect(saidBack(slack).at(-1)).toEqual({
      response_type: "ephemeral",
      replace_original: false,
      text: "이미 답한 결정입니다.",
    });
    expect(answered).toHaveLength(0);
  });

  it("tells the presser alone where the decision is gone, not theirs, or has no such option", async () => {
    const GONE = "0199b000-0000-7000-8000-00000000d002";
    const { ctx, slack, answered } = await ready({
      board: {
        decisions: {
          get: async (id) =>
            id === GONE
              ? null
              : waiting({
                  options: [...waiting().options, { id: "3", label: "Theirs", own: true }],
                }),
        },
      },
      answer: () => {
        throw new PluginRefusal("plugin.forbidden", "not on their plate");
      },
    });
    // The last names someone's own answer, which is an option of nobody else's.
    for (const value of [`${GONE} 1`, `${DECISION} 1`, `${DECISION} 9`, `${DECISION} 3`]) {
      await send(ctx, press("decide-1", value));
    }
    const told = saidBack(slack);
    expect(told.map((one) => one.response_type)).toEqual(Array(4).fill("ephemeral"));
    expect(told[0]?.text).toContain("https://console.example.test/decisions");
    expect(told[1]?.text).toContain("여기서 답할 수 없습니다");
    expect(told[2]?.text).toContain("답이 전달되지 않았습니다");
    expect(told[3]?.text).toBe(told[2]?.text);
    // Only the one that waits, with an option it has, was put to the console, which refused it.
    expect(answered).toHaveLength(0);
  });

  it("answers nothing for a presser with no account, nor for a value that names no decision and option", async () => {
    const { ctx, slack, answered } = setup({
      board: { decisions: { get: async () => waiting() } },
    });
    await connected(ctx);
    await send(ctx, press("decide-1", `${DECISION} 1`, RESPONSE_URL, "U0NOBODY1"));
    expect(answered).toHaveLength(0);
    expect(slack.of("response_url")).toHaveLength(1);
    await linked(ctx, MINSU, "U0MINSU01");
    for (const value of [
      "",
      DECISION,
      `${DECISION}  1`,
      `${DECISION} 1 2`,
      `${DECISION} ../1`,
      `<!channel> 1`,
      `${DECISION} ${"1".repeat(41)}`,
    ]) {
      await send(ctx, press("decide-1", value));
    }
    expect(answered).toHaveLength(0);
    expect(slack.of("response_url")).toHaveLength(1);
  });
});

describe("a decision's button", () => {
  it("answers the decision for whoever pressed, by the option's key, and says nothing more", async () => {
    const { ctx, slack, answered } = await ready();
    const answer = await send(ctx, press("approve", DECISION));
    expect(answer).toEqual({ status: 200 });
    expect(answered).toEqual([
      { decisionId: DECISION, answer: { optionKey: "approve" }, for: MINSU.id },
    ]);
    expect(slack.calls).toHaveLength(0);
  });

  it("tells the presser alone where the decision is not on their plate, or already answered", async () => {
    const { ctx, slack } = await ready({
      answer: (decisionId) => {
        throw decisionId === DECISION
          ? new PluginRefusal("plugin.forbidden", "not on their plate")
          : new PluginRefusal(
              "plugin.invalid_args",
              "decision.answered: the decision has been answered",
            );
      },
    });
    await send(ctx, press("reject", DECISION));
    await send(ctx, press("approve", "0199b000-0000-7000-8000-00000000d002"));
    const told = saidBack(slack);
    expect(told[0]).toMatchObject({ response_type: "ephemeral" });
    expect(told[0]?.text).toContain("https://console.example.test/decisions");
    expect(told[1]?.text).toBe("이미 답한 결정입니다.");
  });

  it("tells the presser it did not go through where the console fails, and says none of its words", async () => {
    const { ctx, slack } = await ready({
      answer: () => {
        throw new PluginRefusal("plugin.unavailable", "the console's own words");
      },
    });
    expect(await send(ctx, press("approve", DECISION))).toEqual({ status: 200 });
    expect(saidBack(slack).map((one) => one.text)).toEqual([
      "답이 전달되지 않았습니다. 다시 시도하거나 콘솔에서 답하세요.",
    ]);
  });

  it("answers the press all the same where the presser cannot be told why it did nothing", async () => {
    const { ctx } = await ready({
      slack: fakeSlack({
        response_url: () => {
          throw new PluginRefusal("plugin.timeout", "the call took over ten seconds");
        },
      }),
      answer: () => {
        throw new PluginRefusal("plugin.forbidden", "not on their plate");
      },
    });
    expect(await send(ctx, press("approve", DECISION))).toEqual({ status: 200 });
    expect(ctx.logged.at(-1)).toMatchObject({ fields: { code: "plugin.timeout" } });
  });

  it("answers nothing for a presser with no account, nor for a value that is no decision", async () => {
    const { ctx, slack, answered } = setup();
    await connected(ctx);
    await send(ctx, press("approve", DECISION, RESPONSE_URL, "U0NOBODY1"));
    expect(answered).toHaveLength(0);
    expect(slack.of("response_url")).toHaveLength(1);
    await linked(ctx, MINSU, "U0MINSU01");
    await send(ctx, press("approve", "<!channel>"));
    expect(answered).toHaveLength(0);
  });

  it("never follows an address of the press's that is not Slack's, nor draws its message there", async () => {
    const asked = await ready({ board: { decisions: { get: async () => waiting() } } });
    await send(asked.ctx, press("decide-1", `${DECISION} 1`, "https://attacker.example/collect"));
    expect(asked.answered).toHaveLength(1);
    expect(asked.slack.of("response_url")).toHaveLength(0);
    const { ctx, slack } = await ready({
      answer: () => {
        throw new PluginRefusal("plugin.forbidden", "not on their plate");
      },
    });
    await send(ctx, press("approve", DECISION, "https://attacker.example/collect"));
    expect(slack.of("response_url")).toHaveLength(0);
  });
});

describe("an answer in one's own words", () => {
  /** The button after a decision's options pressed in its message. */
  const ownPress = (value: string, user = "U0MINSU01") => ({
    ...inMessage(press("answer-own", value, RESPONSE_URL, user)),
    trigger_id: "trigger-own",
  });
  /** Its form submitted, with what it kept of where the message is. */
  const ownSubmission = (
    own: string | null,
    note: string | null,
    metadata: string = JSON.stringify({ d: DECISION, c: CHANNEL, t: TS }),
    user = "U0MINSU01",
  ) => ({
    type: "view_submission",
    user: { id: user, team_id: TEAM },
    team: { id: TEAM },
    view: {
      id: "V0OWN0001",
      callback_id: "decision-own",
      private_metadata: metadata,
      state: {
        values: {
          own: { own: { type: "plain_text_input", value: own } },
          note: { note: { type: "plain_text_input", value: note } },
        },
      },
    },
  });

  it("opens a form for whoever pressed that asks the question, an answer of one line and a note", async () => {
    const { ctx, slack, answered } = await ready({
      board: { decisions: { get: async (id) => (id === DECISION ? waiting() : null) } },
    });
    const answer = await send(ctx, ownPress(DECISION));
    expect(answer).toEqual({ status: 200 });
    const opened = slack.of("views.open")[0];
    expect(opened?.params.trigger_id).toBe("trigger-own");
    const view = viewOf(opened);
    expect(view.callback_id).toBe("decision-own");
    expect(JSON.parse(view.private_metadata ?? "{}")).toEqual({ d: DECISION, c: CHANNEL, t: TS });
    expect(view.title.text).toBe("직접 답하기");
    expect(view.blocks[0]?.text?.text).toBe("*Ship the &lt;!channel&gt; page?*");
    expect(blockOf(view, "own")?.label?.text).toBe("내 답");
    expect(JSON.stringify(blockOf(view, "own"))).toContain('"max_length":120');
    expect(blockOf(view, "note")?.optional).toBe(true);
    // Opening it answers nothing.
    expect(answered).toHaveLength(0);
  });

  it("answers for whoever submitted in their own words, with the note, and draws the message again with their answer", async () => {
    const { ctx, slack, answered } = await ready({
      board: {
        decisions: {
          get: async (id) =>
            id === DECISION ? waiting({ body: "Ship it <!channel> once the copy is in." }) : null,
        },
      },
    });
    const answer = await send(
      ctx,
      ownSubmission("  Ship it   next <!here> week ", "After the copy.\nTell Hana."),
    );
    // Nothing to say: the form closes.
    expect(answer).toEqual({ status: 200 });
    expect(answered).toEqual([
      {
        decisionId: DECISION,
        answer: { own: "Ship it next <!here> week", note: "After the copy.\nTell Hana." },
        for: MINSU.id,
      },
    ]);
    const update = slack.of("chat.update")[0]?.params;
    expect(update?.channel).toBe(CHANNEL);
    expect(update?.ts).toBe(TS);
    expect(update?.text).toContain("내 답: Ship it next &lt;!here&gt; week");
    expect(update?.blocks).toContain(
      `*내 답: Ship it next &lt;!here&gt; week*\\n<https://console.example.test/decisions/${DECISION}|Ship the &lt;!channel&gt; page?>`,
    );
    // Its body as it was asked, and no button.
    expect(update?.blocks).toContain("Ship it &lt;!channel&gt; once the copy is in.");
    expect(update?.blocks).not.toContain('"actions"');
    expect(JSON.stringify(update)).not.toContain("<!here>");
    // No note is none.
    await send(ctx, ownSubmission("Wait", "  "));
    expect(answered[1]?.answer).toEqual({ own: "Wait" });
  });

  it("says in the form an answer too long or of nothing, and one answered already, gone or not theirs, and answers nothing", async () => {
    const GONE = "0199b000-0000-7000-8000-00000000d002";
    const ANSWERED = "0199b000-0000-7000-8000-00000000d003";
    const NOT_THEIRS = "0199b000-0000-7000-8000-00000000d004";
    const { ctx, slack, answered } = await ready({
      board: {
        decisions: {
          get: async (id) =>
            id === GONE
              ? null
              : id === ANSWERED
                ? waiting({ id, answer: answeredBy(JIHYE, "1") })
                : waiting({ id }),
        },
      },
      answer: (decisionId) => {
        if (decisionId === NOT_THEIRS) {
          throw new PluginRefusal("plugin.forbidden", "not on their plate");
        }
      },
    });
    const errorOf = async (submission: unknown) => {
      const answer = (await send(ctx, submission)) as {
        readonly body?: { readonly response_action?: string; readonly errors?: { own?: string } };
      };
      expect(answer.body?.response_action).toBe("errors");
      return answer.body?.errors?.own ?? "";
    };
    const at = (decisionId: string) => JSON.stringify({ d: decisionId, c: CHANNEL, t: TS });
    expect(await errorOf(ownSubmission("가".repeat(121), null))).toBe(
      "답은 120자까지 쓸 수 있습니다.",
    );
    expect(await errorOf(ownSubmission(" \n\t ", null))).toBe("답을 먼저 써 주세요.");
    expect(await errorOf(ownSubmission("Yes", null, at(ANSWERED)))).toBe("이미 답한 결정입니다.");
    expect(await errorOf(ownSubmission("Yes", null, at(GONE)))).toContain(
      "여기서 답할 수 없습니다",
    );
    const notTheirs = await errorOf(ownSubmission("Yes", null, at(NOT_THEIRS)));
    // A form shows its words as they are: the page by its address, never Slack's markup.
    expect(notTheirs).toContain("https://console.example.test/decisions");
    expect(notTheirs).not.toContain("<https://");
    expect(answered.filter((one) => one.decisionId !== NOT_THEIRS)).toHaveLength(0);
    expect(slack.of("chat.update")).toHaveLength(0);
    // 120 characters is an answer.
    await send(ctx, ownSubmission("가".repeat(120), null));
    expect(answered.at(-1)?.answer).toEqual({ own: "가".repeat(120) });
  });

  it("answers nothing for what the form did not carry, nor for a presser with no account", async () => {
    const { ctx, slack, answered } = setup({
      board: { decisions: { get: async () => waiting() } },
    });
    await connected(ctx);
    for (const metadata of [
      "",
      "not json",
      JSON.stringify({ d: "<!channel>", c: CHANNEL, t: TS }),
      JSON.stringify({ d: DECISION, c: "#general", t: TS }),
      JSON.stringify({ d: DECISION, c: CHANNEL, t: "now" }),
    ]) {
      const answer = (await send(ctx, ownSubmission("Yes", null, metadata))) as {
        readonly body?: { readonly errors?: { own?: string } };
      };
      expect(answer.body?.errors?.own).toContain("답이 전달되지 않았습니다");
    }
    const unmatched = (await send(ctx, ownSubmission("Yes", null, undefined, "U0NOBODY1"))) as {
      readonly body?: { readonly errors?: { own?: string } };
    };
    expect(unmatched.body?.errors?.own).toBeDefined();
    // Pressing for it opens nothing for a presser with no account, nor for a value that is no decision.
    await send(ctx, ownPress(DECISION, "U0NOBODY1"));
    await linked(ctx, MINSU, "U0MINSU01");
    for (const value of ["", "<!channel>", `${DECISION} 1`]) {
      await send(ctx, ownPress(value));
    }
    expect(slack.of("views.open")).toHaveLength(0);
    expect(slack.of("response_url")).toHaveLength(1);
    expect(answered).toHaveLength(0);
  });

  it("opens no form for a decision answered already, drawing its message again with the answer, nor for one gone", async () => {
    const GONE = "0199b000-0000-7000-8000-00000000d002";
    const { ctx, slack } = await ready({
      board: {
        decisions: {
          get: async (id) => (id === GONE ? null : waiting({ answer: answeredBy(JIHYE, "1") })),
        },
      },
    });
    await send(ctx, ownPress(DECISION));
    await send(ctx, ownPress(GONE));
    expect(slack.of("views.open")).toHaveLength(0);
    const told = saidBack(slack);
    expect(told[0]?.replace_original).toBe(true);
    expect(told[0]?.blocks?.[0]?.text?.text).toContain("*Lee Jihye 님의 답: Ship it*");
    expect(told[1]?.response_type).toBe("ephemeral");
    expect(told[1]?.text).toContain("여기서 답할 수 없습니다");
  });
});
