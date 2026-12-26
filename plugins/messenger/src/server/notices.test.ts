// What the console told a member of, sent on to them in Slack (ADR-0017): each of the console's
// events sent to whom the console told of it and to nobody else, never to whom it woke itself, as
// each chose here, in their language and in a workspace they have an account in, the project's
// first; once a day where they chose so; turned off from the message itself; and the choice made
// on the page and through their agent with `notify` and `notices`.
import { NOTIFICATION_KINDS } from "@skillcdn/console/api";
import {
  defineCollection,
  type PluginHookEvent,
  PluginRefusal,
  placesFile,
  z,
} from "@skillcdn/console/plugin";
import { describe, expect, it, vi } from "vitest";
import {
  type ActivityRow,
  NOTICE_CHOICES,
  NOTICE_GROUPS,
  NOTICE_KINDS,
  type NoticesView,
  type ProjectNoticesView,
} from "../shared/contracts.js";
import {
  activity,
  day,
  deliveries,
  dueDay,
  notices,
  notify,
  OWN_WORK_EVENTS,
  onOwnWork,
  projectNotices,
  slackEndpoint,
  toVersion4,
  unheard,
} from "./index.js";
import {
  answeredBy,
  blocksOf,
  brief,
  CONSOLE,
  calling,
  connected,
  consoleEvent,
  type FakePerson,
  fakeSlack,
  HANA,
  JIHYE,
  KEEPER,
  linked,
  live,
  MEMBER_JIHYE,
  MEMBER_MINSU,
  MINSU,
  NOW,
  OTHER,
  type Preview,
  previewsOf,
  type SetupOptions,
  STRANGER,
  setup,
  signedRequest,
  TEAM,
} from "./test-fakes.js";

const PROJECT = { id: "0199d000-0000-7000-8000-0000000000p1", key: "WEB" };
const DECISION = "0199b000-0000-7000-8000-00000000d009";

/** Task 12 of WEB: Jihye owns it, Minsu works on it. */
function task(overrides: Record<string, unknown> = {}) {
  return {
    id: "0199e000-0000-7000-8000-000000000012",
    number: 12,
    title: "Ship the <!channel> page",
    body: "",
    state: "in_progress",
    owner: brief(JIHYE),
    workers: [brief(MINSU)],
    ...overrides,
  };
}

/** One member the console told of an event, as it hands them over in `data.told`. */
const told = (
  person: { readonly id: string },
  kind: string,
  more: { readonly woken?: boolean; readonly followed?: boolean } = {},
) => ({
  personId: person.id,
  kind,
  woken: more.woken ?? false,
  followed: more.followed ?? false,
});
type Told = ReturnType<typeof told>;

/** An event of the console's, with whom the console told of it: nobody unless said. */
const event = (
  kind: string,
  data: Record<string, unknown>,
  whom: readonly Told[] = [],
): PluginHookEvent =>
  consoleEvent(
    kind,
    { actor: brief(HANA), agent: null, told: whom, ...data },
    { project: kind.startsWith("agent.") ? null : PROJECT },
  );

async function ready(
  options: Pick<
    SetupOptions,
    "slack" | "now" | "settings" | "people" | "capabilities" | "categories"
  > & {
    readonly task?: Record<string, unknown>;
    /** What each task is, by its number, where a test tells of several. */
    readonly tasks?: (number: number) => Record<string, unknown>;
    /** What the decision is beside its deciders: the plugin that raised it, say. */
    readonly decision?: Record<string, unknown>;
    /** A comment and a run as the console answers them by id; none unless said. */
    readonly comment?: (id: string) => unknown;
    readonly run?: (id: string) => unknown;
    /**
     * A file of a decision, with its bytes, as the console answers it, or its preview where the
     * read asks for one; none unless said. One that answers the file to both reads as a console
     * before 0.7.1 does.
     */
    readonly file?: (
      decisionId: string,
      fileId: string,
      read?: { readonly preview: number },
    ) => unknown;
    /**
     * The preview of a picture of a comment, and of one of a run, as the console draws it at a
     * size, by the comment's or the run's id and the file's; the console refuses the call unless
     * said, as one before 0.8.1 does.
     */
    readonly commentFile?: (commentId: string, fileId: string, edge: number) => Preview | null;
    readonly runFile?: (runId: string, fileId: string, edge: number) => Preview | null;
  } = {},
) {
  const {
    task: one,
    tasks,
    decision,
    comment,
    run,
    file,
    commentFile,
    runFile,
    ...around
  } = options;
  const made = setup({
    caller: MEMBER_MINSU,
    people: [
      MINSU,
      JIHYE,
      { ...HANA, managerId: null },
      {
        ...HANA,
        id: "0199a000-0000-7000-8000-0000000000a9",
        login: "bot-runner",
        name: "Runner",
        managerId: MINSU.id,
      },
    ],
    ...around,
    board: {
      tasks: {
        get: async (_project: string, number: number) =>
          task(tasks === undefined ? one : { number, ...tasks(number) }),
      },
      decisions: {
        get: async () => ({
          id: DECISION,
          decider: brief(MINSU),
          deciders: [brief(MINSU), brief(JIHYE)],
          plugin: null,
          ...decision,
        }),
        file: async (decisionId: string, fileId: string, read?: { readonly preview: number }) =>
          file?.(decisionId, fileId, read) ?? null,
      },
      comments: {
        get: async (id: string) => comment?.(id) ?? null,
        ...(commentFile === undefined ? {} : { file: previewsOf(commentFile) }),
      },
      runs: {
        get: async (id: string) => run?.(id) ?? null,
        ...(runFile === undefined ? {} : { file: previewsOf(runFile) }),
      },
      projects: { list: async () => [{ id: PROJECT.id, key: PROJECT.key, name: "Web" }] },
    },
  });
  await connected(made.ctx);
  await linked(made.ctx, MINSU, "U0MINSU01");
  await linked(made.ctx, JIHYE, "U0JIHYE01");
  return { ...made, hook: made.ctx.as(CONSOLE) };
}

/** Whom the direct messages went to, by the account opened. */
const toWhom = (slack: ReturnType<typeof fakeSlack>) =>
  slack.of("conversations.open").map((call) => call.params.users);
/** A message's blocks as Slack reads them. */
interface SlackBlock {
  readonly type: string;
  readonly block_id?: string;
  readonly text?: { readonly text: string };
  readonly elements?: readonly {
    readonly action_id?: string;
    readonly value?: string;
    readonly text?: { readonly text: string } | string;
  }[];
}
const blocksIn = (call: Parameters<typeof blocksOf>[0]) =>
  JSON.parse(blocksOf(call) || "[]") as SlackBlock[];
const wordsOf = (text: { readonly text: string } | string | undefined) =>
  typeof text === "string" ? text : (text?.text ?? "");
/** What each block of a message says: a button by its value. */
const textsOf = (call: Parameters<typeof blocksOf>[0]) =>
  blocksIn(call).map((block) =>
    block.type === "context"
      ? (block.elements ?? []).map((element) => wordsOf(element.text)).join(" ")
      : block.type === "actions"
        ? (block.elements ?? []).map((element) => element.value ?? "").join(" ")
        : wordsOf(block.text),
  );
/** What the sections of a message say: the thing it tells of, or each of a day's. */
const sectionsOf = (call: Parameters<typeof blocksOf>[0]) =>
  blocksIn(call)
    .filter((block) => block.type === "section")
    .map((block) => wordsOf(block.text));

/** A Slack that opens no conversation, or none with the account named, while it is failing. */
function troubled(account?: string) {
  const state = { failing: true };
  const slack = fakeSlack({
    "conversations.open": (params) =>
      state.failing && (account === undefined || params.users === account)
        ? { ok: false, error: "fatal_error" }
        : { ok: true, channel: { id: `D0${params.users}` } },
  });
  return { slack, state };
}

/** Every workspace taken away, as Slack or an administrator leaves them. */
async function takenAway(ctx: Awaited<ReturnType<typeof ready>>["ctx"]): Promise<void> {
  for (const connection of ctx.all("connections")) {
    await ctx.as(CONSOLE).records("connections").update(connection.id, { state: "removed" });
  }
}

const BOTH = [told(JIHYE, "assigned"), told(MINSU, "assigned")];

describe("a task's events", () => {
  it("sends an event on to whom the console told of it, in their language, with its address and a button that turns the kind off", async () => {
    const { hook, slack, ctx } = await ready();
    await onOwnWork(
      hook,
      event("task.created", { taskId: task().id, number: 12, title: "x" }, BOTH),
    );
    expect(toWhom(slack).sort()).toEqual(["U0JIHYE01", "U0MINSU01"]);
    const toMinsu =
      slack.of("chat.postMessage")[
        slack.of("conversations.open").findIndex((call) => call.params.users === "U0MINSU01")
      ];
    const blocks = blocksOf(toMinsu);
    // What happened stands first, then who did it; the thing's name is the link to it.
    expect(blocks).toContain("*새로 맡은 작업* · Park Hana");
    expect(blocks).toContain(
      "<https://console.example.test/projects/WEB/tasks/12|WEB-12 Ship the &lt;!channel&gt; page>",
    );
    expect(blocks).toContain("notice-off");
    // What a person wrote is never Slack's markup.
    expect(blocks).not.toContain("<!channel>");
    // Where blocks are not read, the same in one sentence, what happened first.
    expect(toMinsu?.params.text).toBe(
      "새로 맡은 작업 · Park Hana: WEB-12 Ship the &lt;!channel&gt; page",
    );
    expect(toMinsu?.secrets[0]).toEqual({ name: "slackBotToken", key: TEAM, as: "bearer" });
    expect(ctx.all("deliveries")[0]?.data).toMatchObject({ outcome: "sent", note: "told:2" });
  });

  it("sends to nobody the console did not tell, nor to whom it woke itself", async () => {
    const { hook, slack, ctx } = await ready();
    // Jihye owns the task and Minsu works on it: the console told neither, so neither is sent it.
    await onOwnWork(hook, event("task.created", { taskId: task().id, number: 12 }, []));
    expect(slack.calls).toHaveLength(0);
    // An agent account learned of it by the console's own wake.
    await onOwnWork(
      hook,
      event("task.commented", { number: 12, excerpt: "Hi" }, [
        told(MINSU, "commented", { woken: true }),
      ]),
    );
    // A console that hands the plugin no list tells nobody through it.
    await onOwnWork(hook, {
      ...event("task.commented", { number: 12, excerpt: "Hi" }),
      data: { actor: brief(HANA), agent: null, number: 12, excerpt: "Hi" },
    });
    expect(slack.calls).toHaveLength(0);
    // Nothing was sent, and nothing is kept of what happened on the board.
    expect(ctx.all("deliveries")).toHaveLength(0);
  });

  it("reads whom the console told as data: what is no list, no entry or no kind tells nobody", async () => {
    const { hook, slack } = await ready();
    const hostile: unknown[] = [
      "everyone",
      { personId: MINSU.id, kind: "commented", woken: false },
      [null, 5, "x", { personId: MINSU.id }],
      [{ personId: MINSU.id, kind: "commented" }],
      [{ personId: { $ne: "" }, kind: "commented", woken: false }],
      [{ personId: "x".repeat(5000), kind: "commented", woken: false }],
      [{ personId: MINSU.id, kind: "commented", woken: "no" }],
      // A kind that is none of a task's says nothing of a task.
      [{ personId: MINSU.id, kind: "answered", woken: false }],
    ];
    for (const whom of hostile) {
      await onOwnWork(hook, {
        ...event("task.commented", {}),
        data: { actor: brief(HANA), agent: null, number: 12, excerpt: "Hi", told: whom },
      });
    }
    // A list longer than any console makes is read to its first hundred.
    const many = Array.from({ length: 5000 }, (_, index) =>
      told({ id: `0199f000-0000-7000-8000-${String(index).padStart(12, "0")}` }, "commented"),
    );
    await onOwnWork(
      hook,
      event("task.commented", { number: 12, excerpt: "Hi" }, [...many, told(MINSU, "commented")]),
    );
    expect(slack.calls).toHaveLength(0);
  });

  it.each([
    [99, 1],
    [100, 0],
  ])(
    "reads whom the console told to the hundredth: after %i others, sends %i",
    async (others, sent) => {
      const { hook, slack } = await ready();
      const many = Array.from({ length: others }, (_, index) =>
        told({ id: `0199f000-0000-7000-8000-${String(index).padStart(12, "0")}` }, "commented"),
      );
      await onOwnWork(
        hook,
        event("task.commented", { number: 12, excerpt: "Hi" }, [...many, told(MINSU, "commented")]),
      );
      expect(toWhom(slack)).toHaveLength(sent);
    },
  );

  it.each([
    [999, 1],
    [1000, 0],
  ])(
    "reads no list on without end: after %i entries that are none, sends %i",
    async (none, sent) => {
      const { hook, slack } = await ready();
      await onOwnWork(
        hook,
        event("task.commented", {
          number: 12,
          excerpt: "Hi",
          told: [...Array.from({ length: none }, () => null), told(MINSU, "commented")],
        }),
      );
      expect(toWhom(slack)).toHaveLength(sent);
    },
  );

  it("sends each event once, however often it is delivered", async () => {
    const { hook, slack } = await ready();
    const once = event(
      "task.moved",
      { taskId: task().id, number: 12, from: "ready", to: "in_review" },
      [told(JIHYE, "moved")],
    );
    await onOwnWork(hook, once);
    await onOwnWork(hook, { ...once, attempt: 2 });
    expect(toWhom(slack)).toEqual(["U0JIHYE01"]);
    expect(blocksOf(slack.of("chat.postMessage")[0])).toContain("*Ready → In review* · Park Hana");
  });

  it("says a comment's words under the thing, and a move the console made as nobody's", async () => {
    const { hook, slack } = await ready();
    await onOwnWork(
      hook,
      event(
        "task.commented",
        {
          taskId: task().id,
          number: 12,
          excerpt: `Looks > good & <@U0EVERYONE> ${"long ".repeat(80)}`,
        },
        [told(JIHYE, "commented")],
      ),
    );
    const comment = blocksOf(slack.of("chat.postMessage")[0]);
    expect(comment).toContain("*New comment* · Park Hana");
    expect(comment).toContain("\\n> Looks &gt; good &amp; &lt;@U0EVERYONE&gt; long");
    expect(comment).not.toContain("<@U0EVERYONE>");
    // A run the console gave up on is moved by nobody: no name, and a state it has no word for as it is.
    await onOwnWork(hook, {
      ...event("task.moved", {}),
      data: {
        actor: null,
        agent: null,
        taskId: task().id,
        number: 12,
        to: "on_hold",
        told: [told(JIHYE, "moved")],
      },
    });
    const moved = blocksOf(slack.of("chat.postMessage").at(-1));
    expect(moved).toContain("*→ on_hold*\\n");
  });

  it("says what each was told under: a task given, one ready to begin, and what changed of one", async () => {
    const { hook, slack } = await ready();
    const said = () => slack.of("chat.postMessage").map((call) => blocksOf(call));
    await onOwnWork(
      hook,
      event(
        "task.updated",
        {
          taskId: task().id,
          number: 12,
          fields: ["title", "workers", "estimate"],
          workersAdded: [JIHYE.id],
        },
        [told(JIHYE, "assigned"), told(MINSU, "changed")],
      ),
    );
    // Each field by its name, and one the words do not name left out.
    expect(said().some((blocks) => blocks.includes("*제목, 작업자 변경* · Park Hana"))).toBe(true);
    expect(said().some((blocks) => blocks.includes("*Given to you* · Park Hana"))).toBe(true);
    expect(toWhom(slack).sort()).toEqual(["U0JIHYE01", "U0MINSU01"]);
    // One event is a move to its owner and work to begin to whoever is at work on it.
    await onOwnWork(
      hook,
      event("task.moved", { number: 12, from: "idea", to: "ready" }, [
        told(MINSU, "ready"),
        told(JIHYE, "moved"),
      ]),
    );
    expect(said().some((blocks) => blocks.includes("*시작할 수 있는 작업* · Park Hana"))).toBe(
      true,
    );
    expect(said().some((blocks) => blocks.includes("*Idea → Ready* · Park Hana"))).toBe(true);
    // A change of nothing the words name is still a change.
    await onOwnWork(
      hook,
      event("task.updated", { number: 12, fields: ["estimate"] }, [told(MINSU, "changed")]),
    );
    expect(said().at(-1)).toContain("*내용 변경* · Park Hana");
  });

  it("sends a task up for review to whoever judges it, and the verdict to whoever works on it, with the words it was given with", async () => {
    const { hook, slack, ctx } = await ready();
    const said = () => blocksOf(slack.of("chat.postMessage").at(-1));
    const review = (data: Record<string, unknown>, whom: { readonly id: string }) =>
      onOwnWork(
        hook,
        event("task.moved", { taskId: task().id, number: 12, ...data }, [told(whom, "review")]),
      );
    // Up for review as a run ended: whoever judges it is told, here its owner.
    await review({ from: "in_progress", to: "in_review" }, JIHYE);
    expect(toWhom(slack)).toEqual(["U0JIHYE01"]);
    expect(said()).toContain("*Up for your review* · Park Hana");
    expect(said()).toContain("<https://console.example.test/projects/WEB/tasks/12|WEB-12 Ship");
    // The button turns off reviews, by the console's name for them.
    expect(said()).toContain('"value":"review"');
    // Given a judge while up for review: told as if it had just gone up.
    await onOwnWork(
      hook,
      event("task.updated", { number: 12, fields: ["reviewer"] }, [told(MINSU, "review")]),
    );
    expect(said()).toContain("*내 검토를 기다리는 작업* · Park Hana");
    // Sent back with what is wanted, quoted and never Slack's markup, cut where it is long.
    await review(
      {
        from: "in_review",
        to: "ready",
        verdict: "back",
        excerpt: `Fix <!here> the header ${"again ".repeat(80)}`,
      },
      MINSU,
    );
    expect(said()).toContain("*검토에서 돌아온 작업* · Park Hana");
    expect(said()).toContain("\\n> Fix &lt;!here&gt; the header again");
    expect(said()).not.toContain("<!here>");
    expect(said()).not.toContain("again ".repeat(40));
    // Passed, and out of review otherwise, the state it went to named.
    await review({ from: "in_review", to: "done", verdict: "pass" }, JIHYE);
    expect(said()).toContain("*Passed review* · Park Hana");
    await review({ from: "in_review", to: "dropped" }, JIHYE);
    expect(said()).toContain("*Out of review: Dropped* · Park Hana");
    // A state that is no word is read as data: the task's own state, at work on it here.
    await review({ from: "in_review", to: { $ne: "" } }, JIHYE);
    expect(said()).toContain("*Sent back from review* · Park Hana");
    // Turned off here, a review reaches Slack no more.
    const before = toWhom(slack).length;
    await notify.run(ctx, { off: ["review"] });
    await review({ from: "in_progress", to: "in_review" }, MINSU);
    expect(toWhom(slack)).toHaveLength(before);
  });

  it("keeps out of Slack a kind turned off here, sends a task its member turned on whatever their kinds, and lets that be turned off too", async () => {
    const { hook, slack, ctx } = await ready();
    const comment = (whom: readonly Told[]) =>
      onOwnWork(hook, event("task.commented", { number: 12, excerpt: "Hi" }, whom));
    await notify.run(ctx, { off: ["commented"] });
    await comment([told(MINSU, "commented")]);
    expect(slack.calls).toHaveLength(0);
    // The task's bell, turned on in the console: everything on it is sent, the kind off or not.
    await comment([told(MINSU, "commented", { followed: true })]);
    expect(toWhom(slack)).toEqual(["U0MINSU01"]);
    // Its button turns off the tasks turned on, which is what let it through, and not the kind.
    expect(blocksOf(slack.of("chat.postMessage")[0])).toContain('"value":"followed"');
    await notify.run(ctx, { off: ["followed"], on: ["commented"] });
    await comment([told(MINSU, "commented", { followed: true })]);
    expect(toWhom(slack)).toHaveLength(1);
    await comment([told(MINSU, "commented")]);
    expect(toWhom(slack)).toHaveLength(2);
    expect(blocksOf(slack.of("chat.postMessage")[1])).toContain('"value":"commented"');
  });

  it("tells in the workspace the project is told in where the person has an account there", async () => {
    const { hook, slack, ctx } = await ready();
    await connected(ctx, "ko", OTHER);
    await linked(ctx, MINSU, "U0MINSU02", null, OTHER.id);
    const record = ctx.all("connections").find((found) => found.data.teamId === OTHER.id);
    await ctx.records("connections").update(record?.id ?? "", { projects: [PROJECT.id] });
    await onOwnWork(hook, event("task.created", { taskId: task().id, number: 12 }, BOTH));
    const opened = slack
      .of("conversations.open")
      .map((call) => [call.params.users, call.secrets[0]?.key]);
    // Minsu in the project's workspace; Jihye, who has no account there, in the default.
    expect(opened.sort()).toEqual(
      [
        ["U0JIHYE01", TEAM],
        ["U0MINSU02", OTHER.id],
      ].sort(),
    );
  });

  it("tells nobody where Slack is not connected, nor someone with no account", async () => {
    const quiet = setup({ caller: MEMBER_MINSU, board: { tasks: { get: async () => task() } } });
    await onOwnWork(
      quiet.ctx.as(CONSOLE),
      event("task.created", { taskId: task().id, number: 12 }, BOTH),
    );
    expect(quiet.ctx.all("deliveries")[0]?.data).toMatchObject({
      outcome: "skipped",
      note: "not_connected",
    });
    const { hook, slack, ctx } = await ready();
    // The console told Hana, who has no account in Slack.
    await onOwnWork(
      hook,
      event("task.commented", { taskId: task().id, number: 12, excerpt: "Hi" }, [
        told(HANA, "commented"),
      ]),
    );
    expect(slack.calls).toHaveLength(0);
    expect(ctx.all("deliveries")[0]?.data).toMatchObject({ outcome: "skipped", note: "unreached" });
    // Neither where it is not connected is anything kept of an event that was for nobody.
    await onOwnWork(
      quiet.ctx.as(CONSOLE),
      event("task.moved", { taskId: task().id, number: 12, from: "ready", to: "done" }),
    );
    expect(quiet.ctx.all("deliveries")).toHaveLength(1);
  });

  it("keeps whom a message reached only while it has others to reach", async () => {
    const { hook, ctx } = await ready();
    await onOwnWork(hook, event("task.created", { taskId: task().id, number: 12 }, BOTH));
    const line = ctx.all("deliveries")[0]?.data;
    expect(line).toMatchObject({ outcome: "sent", note: "told:2" });
    // Whom it reached is theirs: a line says how many.
    expect(JSON.stringify(line)).not.toContain(MINSU.id);
    expect(JSON.stringify(line)).not.toContain(JIHYE.id);
  });
});

describe("a run the console ended", () => {
  const RUN = "0199c000-0000-7000-8000-00000000a001";
  const HOUR = 3_600_000;
  const PAGE = "<https://console.example.test/projects/WEB/tasks/12|WEB-12 Ship the page>";
  /** What it left is kept; and, of a task that is ready still, how to go on. */
  const LEFT_KO = "보고하고 제출한 것은 남아 있습니다.";
  const LEFT_EN = "What it reported and handed in is kept.";
  const KEPT_KO = `${LEFT_KO} 이어서 하려면 작업을 다시 맡으면 됩니다.`;
  const KEPT_EN = `${LEFT_EN} Take the task again to go on with it.`;
  /**
   * The end of a run the console had not heard from, as the console hands it over (the console's ADR-0299):
   * nobody's act, of a task named by its number, with whose run it was told under `ready`.
   */
  const ended = (whom: readonly Told[], more: Record<string, unknown> = {}): PluginHookEvent => ({
    ...event("run.ended", {}),
    data: {
      actor: null,
      agent: null,
      taskId: task().id,
      runId: RUN,
      number: 12,
      title: "Ship the page",
      status: "abandoned",
      reason: "unheard",
      told: whom,
      ...more,
    },
  });
  /** A run last heard from so long before the console ended it. */
  const heard = (hours: number) => ({
    id: RUN,
    status: "abandoned",
    lastHeardAt: new Date(NOW.getTime() - hours * HOUR).toISOString(),
    endedAt: NOW.toISOString(),
  });
  const quiet = { title: "Ship the page", state: "ready" };

  it("tells whose run it was that it is over, for how long it went unheard and how to go on, with how the task stands", async () => {
    const { hook, slack, ctx } = await ready({
      task: { ...quiet, priority: "high", dueOn: "2026-12-20", body: "## Goal\nShip it" },
      run: () => heard(13.5),
    });
    const once = ended([told(MINSU, "ready")]);
    await onOwnWork(hook, once);
    expect(toWhom(slack)).toEqual(["U0MINSU01"]);
    const sent = slack.of("chat.postMessage")[0];
    const texts = textsOf(sent);
    // What happened first, with no name, the console's act being nobody's; then the task, then
    // the whole hours from the run's last word to its end and what there is to do.
    expect(texts[0]).toBe(
      `*콘솔이 런을 끝낸 작업*\n${PAGE}\n13시간 동안 소식이 없었습니다. ${KEPT_KO}`,
    );
    // How the task stands now, and nothing of a description its reader worked from already.
    expect(texts[1]).toBe("우선순위 높음 · 마감 12월 20일 · 준비");
    expect(texts.join("\n")).not.toContain("Goal");
    // The kind it was told under is what its button turns off.
    expect(texts.at(-1)).toBe("ready");
    expect(sent?.params.text).toBe(
      `콘솔이 런을 끝낸 작업: WEB-12 Ship the page — 13시간 동안 소식이 없었습니다. ${KEPT_KO}`,
    );
    expect(ctx.all("deliveries")[0]?.data).toMatchObject({ outcome: "sent", note: "told:1" });
    // Once, however often the event is delivered.
    await onOwnWork(hook, { ...once, attempt: 2 });
    expect(toWhom(slack)).toHaveLength(1);
  });

  it("says it in the reader's language, an hour as one", async () => {
    const { hook, slack } = await ready({ task: quiet, run: () => heard(1.9) });
    await onOwnWork(hook, ended([told(JIHYE, "ready")]));
    const texts = textsOf(slack.of("chat.postMessage")[0]);
    expect(texts[0]).toBe(
      `*The console ended your run*\n${PAGE}\nIt was not heard from for an hour. ${KEPT_EN}`,
    );
    expect(texts[1]).toBe("Ready");
    const longer = await ready({ task: quiet, run: () => heard(12) });
    // Among others the console told under another kind, who are told nothing of it.
    await onOwnWork(longer.hook, ended([told(MINSU, "moved"), told(JIHYE, "ready")]));
    expect(toWhom(longer.slack)).toEqual(["U0JIHYE01"]);
    const later = textsOf(longer.slack.of("chat.postMessage")[0]);
    expect(later[0]).toContain(`It was not heard from for 12 hours. ${KEPT_EN}`);
  });

  it("says how to go on only of a task that is ready still", async () => {
    // Taken by another, or moved on, before it was read: a take would end their run, or be
    // refused. The message says how the task stands and gives no advice.
    for (const [state, stands] of [
      ["in_progress", "In progress"],
      ["in_review", "In review"],
      ["done", "Done"],
    ] as const) {
      const { hook, slack } = await ready({ task: { ...quiet, state }, run: () => heard(12) });
      await onOwnWork(hook, ended([told(JIHYE, "ready")]));
      const sent = slack.of("chat.postMessage")[0];
      const texts = textsOf(sent);
      expect(texts[0]).toBe(
        `*The console ended your run*\n${PAGE}\nIt was not heard from for 12 hours. ${LEFT_EN}`,
      );
      expect(texts[1]).toBe(stands);
      expect(sent?.params.text).not.toContain("Take the task again");
    }
  });

  it("reads the run as data: no hours where it is not answered, or its moments are none", async () => {
    const unread: unknown[] = [
      null,
      "a run",
      { lastHeardAt: "soon", endedAt: NOW.toISOString() },
      { lastHeardAt: NOW.toISOString(), endedAt: { $gt: "" } },
      // Heard from after it ended, and unheard for longer than any run is.
      heard(-3),
      heard(20_000),
    ];
    for (const run of unread) {
      const { hook, slack } = await ready({ task: quiet, run: () => run });
      await onOwnWork(hook, ended([told(MINSU, "ready")]));
      expect(textsOf(slack.of("chat.postMessage")[0])[0]).toBe(
        `*콘솔이 런을 끝낸 작업*\n${PAGE}\n너무 오래 소식이 없었습니다. ${KEPT_KO}`,
      );
    }
    // A run that is still open as it is read ended when the event says.
    const open = await ready({
      task: quiet,
      run: () => ({ ...heard(12), endedAt: null }),
    });
    await onOwnWork(open.hook, ended([told(MINSU, "ready")]));
    expect(textsOf(open.slack.of("chat.postMessage")[0])[0]).toContain("12시간 동안");
    // What names no run is not asked for, and a refusal of the console's stops no message.
    const read = vi.fn(() => {
      throw Object.assign(new Error("no"), { code: "plugin.forbidden" });
    });
    const refused = await ready({ task: quiet, run: read });
    for (const runId of [undefined, 5, { $ne: "" }, "x".repeat(5000), "../runs"]) {
      await onOwnWork(refused.hook, ended([told(MINSU, "ready")], { runId }));
    }
    expect(read).not.toHaveBeenCalled();
    await onOwnWork(refused.hook, ended([told(MINSU, "ready")]));
    expect(read).toHaveBeenCalledTimes(1);
    expect(toWhom(refused.slack)).toHaveLength(6);
    expect(blocksOf(refused.slack.of("chat.postMessage").at(-1))).toContain("너무 오래 소식이");
  });

  it("tells nobody the console did not tell under work to begin, nor whom it woke itself, and reads no run for them", async () => {
    const read = vi.fn(() => heard(13));
    const { hook, slack, ctx } = await ready({ task: quiet, run: read });
    // The end of a run is nobody's news but its member's: no other kind says anything of it.
    await onOwnWork(hook, ended([]));
    await onOwnWork(hook, ended([told(JIHYE, "moved"), told(MINSU, "assigned")]));
    // An agent account read it in the console's own signal.
    await onOwnWork(hook, ended([told(MINSU, "ready", { woken: true })]));
    // A task the event does not name by its number is none to tell of.
    await onOwnWork(hook, ended([told(MINSU, "ready")], { number: "12" }));
    expect(slack.calls).toHaveLength(0);
    expect(read).not.toHaveBeenCalled();
    expect(ctx.all("deliveries").filter((line) => line.data.outcome === "sent")).toHaveLength(0);
    // Kept out of Slack by whoever turned the kind off here.
    await notify.run(ctx, { off: ["ready"] });
    await onOwnWork(hook, ended([told(MINSU, "ready")]));
    expect(slack.calls).toHaveLength(0);
  });

  it("says a run ended otherwise, were the console to tell of one, as the work to begin it was told as", async () => {
    const read = vi.fn(() => heard(13));
    const { hook, slack } = await ready({ task: quiet, run: read });
    await onOwnWork(
      hook,
      ended([told(MINSU, "ready")], { actor: brief(HANA), status: "failed", reason: undefined }),
    );
    await onOwnWork(hook, ended([told(MINSU, "ready")], { reason: "stopped" }));
    const said = slack.of("chat.postMessage").map((call) => textsOf(call)[0]);
    expect(said).toEqual([
      `*시작할 수 있는 작업* · Park Hana\n${PAGE}`,
      `*시작할 수 있는 작업*\n${PAGE}`,
    ]);
    expect(read).not.toHaveBeenCalled();
  });

  it("keeps it for the day's message of whoever chose one, among what waits on them", async () => {
    let at = NOW;
    const titles: Record<number, string> = { 12: "Ship the page", 14: "Old notes" };
    const { hook, slack, ctx } = await ready({
      now: () => at,
      tasks: (number) => ({ title: titles[number], state: "ready" }),
      run: () => heard(13),
    });
    await notify.run(ctx, { cadence: "daily", at: "11:30" });
    await onOwnWork(hook, event("task.archived", { number: 14 }, [told(MINSU, "archived")]));
    at = new Date(at.getTime() + 60_000);
    await onOwnWork(hook, ended([told(MINSU, "ready")]));
    expect(slack.calls).toHaveLength(0);
    // In parts no language is in: why it is ready again, and for how many hours.
    expect(ctx.all("waiting").at(-1)?.data).toMatchObject({
      kind: "ready",
      what: { ref: "WEB-12", actor: null, from: "unheard", to: "ready", hours: 13 },
    });
    at = new Date(NOW.getTime() + 2 * HOUR); // 12:00 in Seoul
    await day.run(hook);
    expect(sectionsOf(slack.of("chat.postMessage").at(-1))).toEqual([
      "*오늘의 알림 2건*",
      `*콘솔이 런을 끝낸 작업*\n${PAGE}\n13시간 동안 소식이 없었습니다. ${KEPT_KO}`,
      "*보관된 작업* · Park Hana\n<https://console.example.test/projects/WEB/tasks/14|WEB-14 Old notes>",
    ]);
  });

  it("gives no advice in a day's message of a task that moved on after its run ended", async () => {
    /** The day's message of whom the console told of the end, and of what happened then. */
    const dayOf = async (after: (whom: readonly Told[]) => PluginHookEvent) => {
      let at = NOW;
      const { hook, slack, ctx } = await ready({
        now: () => at,
        task: quiet,
        run: () => heard(13),
      });
      await notify.run(ctx, { cadence: "daily", at: "11:30" });
      await onOwnWork(hook, ended([told(MINSU, "ready")]));
      at = new Date(at.getTime() + 60_000);
      await onOwnWork(hook, after([told(MINSU, after === moved ? "moved" : "commented")]));
      at = new Date(NOW.getTime() + 2 * HOUR); // 12:00 in Seoul
      await day.run(hook);
      return blocksOf(slack.of("chat.postMessage").at(-1));
    };
    const moved = (whom: readonly Told[]) =>
      event(
        "task.moved",
        { taskId: task().id, number: 12, from: "ready", to: "in_progress", actor: brief(JIHYE) },
        whom,
      );
    const commented = (whom: readonly Told[]) =>
      event("task.commented", { number: 12, excerpt: "Any news?", actor: brief(JIHYE) }, whom);
    // Taken by another since: what happened is said, each once, and that what was left is kept,
    // with no word of taking it again, which would end the run of whoever is at work on it.
    const taken = await dayOf(moved);
    expect(taken).toContain("콘솔이 런을 끝낸 작업");
    expect(taken).toContain(`13시간 동안 소식이 없었습니다. ${LEFT_KO}`);
    expect(taken).not.toContain("다시 맡으면");
    // A comment since moves nothing: the task is theirs to take again still.
    const spoken = await dayOf(commented);
    expect(spoken).toContain(`13시간 동안 소식이 없었습니다. ${KEPT_KO}`);
  });
});

describe("who did it, mentioned", () => {
  const commented = (actor: FakePerson) =>
    event("task.commented", { number: 12, excerpt: "Looks good", actor: brief(actor) }, [
      told(MINSU, "commented"),
    ]);

  it("mentions who did it where they have an account in the message's workspace, and names them in a notification", async () => {
    const { hook, slack } = await ready();
    await onOwnWork(hook, commented(JIHYE));
    const call = slack.of("chat.postMessage")[0];
    expect(blocksOf(call)).toContain("*새 댓글* · <@U0JIHYE01>");
    expect(blocksOf(call)).not.toContain("Lee Jihye");
    expect(call?.params.text).toContain("새 댓글 · Lee Jihye");
    expect(call?.params.text).not.toContain("U0JIHYE01");
  });

  it("names who did it where their account is in another workspace, or where they have none", async () => {
    const { hook, slack, ctx } = await ready();
    await linked(ctx, HANA, "U0HANA0001", null, OTHER.id);
    await onOwnWork(hook, commented(HANA));
    const call = slack.of("chat.postMessage")[0];
    expect(blocksOf(call)).toContain("*새 댓글* · Park Hana");
    expect(blocksOf(call)).not.toContain("U0HANA0001");
  });

  it("keeps who did it with a line of the day's message and mentions them in it; a line kept before names them", async () => {
    let at = NOW;
    const { hook, slack, ctx } = await ready({ now: () => at });
    await notify.run(ctx, { cadence: "daily", at: "11:30" });
    await onOwnWork(hook, commented(JIHYE));
    expect(ctx.all("waiting")[0]?.data.what).toMatchObject({
      actor: "Lee Jihye",
      actorId: JIHYE.id,
    });
    // A line of another task kept before the id was: who did it is said by name.
    await ctx.records("waiting").create(
      {
        personId: MINSU.id,
        kind: "commented",
        text: "새 댓글 · Lee Jihye: WEB-13 Write the guide",
        url: "https://console.example.test/projects/WEB/tasks/13",
        at: NOW.toISOString(),
        what: {
          ref: "WEB-13",
          title: "Write the guide",
          actor: "Lee Jihye",
          from: null,
          to: null,
          fields: [],
          excerpt: "",
        },
      },
      { owner: MINSU.id },
    );
    at = new Date(NOW.getTime() + 2 * 3_600_000);
    await day.run(hook);
    const sent = blocksOf(slack.of("chat.postMessage").at(-1));
    expect(sent).toContain(
      "*새 댓글* · <@U0JIHYE01>\\n<https://console.example.test/projects/WEB/tasks/12|",
    );
    expect(sent).toContain(
      "*새 댓글* · Lee Jihye\\n<https://console.example.test/projects/WEB/tasks/13|",
    );
  });
});

describe("the log of what was sent", () => {
  /** A line of an event told to nobody, and why. */
  const passedOver = (note: string, at: string, kind = "console:task.moved") => ({
    eventId: `${kind}${at}`,
    kind,
    thing: task().id,
    outcome: "skipped" as const,
    note,
    attempt: 1,
    at,
  });

  it("says when, what kind, how it went and why, and never whose it was or what it was about", async () => {
    const { hook, ctx } = await ready();
    await onOwnWork(hook, event("task.created", { taskId: task().id, number: 12 }, BOTH));
    await onOwnWork(
      hook,
      event("task.commented", { taskId: task().id, number: 12, excerpt: "Hi" }, [
        told(HANA, "commented"),
      ]),
    );
    const lines = (await activity.run(ctx.as(KEEPER), {})) as ActivityRow[];
    expect(lines.map((line) => line.note).sort()).toEqual(["told:2", "unreached"]);
    for (const line of lines) {
      expect(Object.keys(line).sort()).toEqual(["at", "attempt", "id", "kind", "note", "outcome"]);
    }
    const said = JSON.stringify(lines);
    for (const word of [task().id, PROJECT.id, PROJECT.key, MINSU.id, JIHYE.id, HANA.id, "Ship"]) {
      expect(said).not.toContain(word);
    }
  });

  it("lists nothing of an event that was for nobody, one kept by an earlier version among them", async () => {
    const { hook, ctx } = await ready();
    // An account the console told nobody of: a line keeps the event from being followed twice.
    await onOwnWork(hook, event("agent.state_changed", { login: "acme-otis", state: "idle" }));
    for (let minute = 0; minute < 60; minute += 1) {
      const at = `2026-11-20T09:${String(minute).padStart(2, "0")}:00.000Z`;
      await ctx.records(deliveries).create(passedOver("nobody", at));
    }
    await ctx.records(deliveries).create(passedOver("not_connected", "2026-11-19T09:00:00.000Z"));
    await ctx
      .records(deliveries)
      .create(passedOver("nobody", "2026-11-18T09:00:00.000Z", "plugin:hr:leave-requested"));
    const lines = (await activity.run(ctx.as(KEEPER), { limit: 5 })) as ActivityRow[];
    // What stands behind sixty of them is reached, and a request of leave nobody has in Slack is told.
    expect(lines.map((line) => [line.kind, line.note])).toEqual([
      ["console:task.moved", "not_connected"],
      ["plugin:hr:leave-requested", "nobody"],
    ]);
    expect((await activity.run(ctx.as(KEEPER), { limit: 1 })) as ActivityRow[]).toHaveLength(1);
  });

  it.each([
    [1999, 1],
    [2000, 0],
  ])("looks behind %i lines it does not list, and finds %i", async (unlisted, found) => {
    const { ctx } = await ready();
    const start = Date.parse("2026-11-20T09:00:00.000Z");
    for (let second = 0; second < unlisted; second += 1) {
      const at = new Date(start + second * 1000).toISOString();
      await ctx.records(deliveries).create(passedOver("nobody", at));
    }
    await ctx.records(deliveries).create(passedOver("not_connected", "2026-11-19T09:00:00.000Z"));
    expect(await activity.run(ctx.as(KEEPER), {})).toHaveLength(found);
  });
});

describe("decisions and agent accounts", () => {
  it("sends a decision to whom the console told of it, with its own address, and leaves HR's to their thread", async () => {
    const { hook, slack } = await ready();
    await onOwnWork(
      hook,
      event("decision.raised", { decisionId: DECISION, question: "Ship it?" }, [
        told(MINSU, "decision"),
        told(JIHYE, "decision"),
      ]),
    );
    expect(toWhom(slack).sort()).toEqual(["U0JIHYE01", "U0MINSU01"]);
    expect(blocksOf(slack.of("chat.postMessage")[0])).toContain(`/decisions/${DECISION}`);
    await onOwnWork(
      hook,
      event(
        "decision.addressed",
        { decisionId: DECISION, question: "Ship it?", decidersAdded: [JIHYE.id] },
        [told(JIHYE, "decision")],
      ),
    );
    expect(toWhom(slack).at(-1)).toBe("U0JIHYE01");
    // HR's own decisions are asked in the request's thread, never told here besides.
    const before = toWhom(slack).length;
    await onOwnWork(hook, {
      ...event("decision.raised", { decisionId: DECISION, question: "Leave?" }, [
        told(MINSU, "decision"),
      ]),
      plugin: "hr",
    });
    expect(toWhom(slack)).toHaveLength(before);
  });

  const buttonsOf = (blocks: readonly SlackBlock[]) =>
    (blocks.find((block) => block.block_id === "answer")?.elements ?? []).map((button) => ({
      action: button.action_id,
      value: button.value,
      text: wordsOf(button.text),
    }));
  const LONG = `Ship the <!channel> page this week? ${"It waits on the copy. ".repeat(18)}`.trim();
  const raised = (whom = [told(MINSU, "decision")]) =>
    event("decision.raised", { decisionId: DECISION, question: LONG.slice(0, 200) }, whom);

  it("asks a decision that waits whole in a message sent at once, a button for each option and the console for one's own words", async () => {
    const { hook, slack } = await ready({
      decision: {
        question: LONG,
        answer: null,
        options: [
          { id: "1", label: "Ship it", key: "ship" },
          { id: "2", label: "Wait a week" },
        ],
      },
    });
    await onOwnWork(hook, raised());
    const call = slack.of("chat.postMessage")[0];
    // The whole question, which the event and a kept line hold to 200 characters.
    expect(LONG.length).toBeGreaterThan(200);
    expect(blocksOf(call)).toContain(`${LONG.slice(-30)}>`);
    expect(blocksOf(call)).toContain("Ship the &lt;!channel&gt; page");
    expect(blocksOf(call)).not.toContain("<!channel>");
    expect(buttonsOf(blocksIn(call))).toEqual([
      { action: "decide-1", value: `${DECISION} 1`, text: "Ship it" },
      { action: "decide-2", value: `${DECISION} 2`, text: "Wait a week" },
      // An answer in one's own words, in a form the button opens: its value the decision alone.
      { action: "answer-own", value: DECISION, text: "직접 답하기" },
    ]);
    expect(blocksOf(call)).toContain(`/decisions/${DECISION}|콘솔에서 열기>`);
    // Its buttons are its answers alone: the kind is turned off on the page it links to.
    expect(blocksOf(call)).not.toContain("notice-off");
    expect(blocksIn(call).filter((block) => block.type === "actions")).toHaveLength(1);
    expect(blocksOf(call)).toContain("/plugins/messenger/notifications|");
  });

  it("lists the options in full where a button cuts one, and offers neither someone's own answer nor an option it cannot name", async () => {
    const long = "Hold it until the review of the copy is done, then ship it".padEnd(120, "!");
    const { hook, slack } = await ready({
      decision: {
        question: "Ship?",
        answer: null,
        options: [
          { id: "1", label: long },
          { id: "2", label: "No <!here>" },
          { id: "3", label: " " },
          { id: "<4>", label: "Odd" },
          { id: "5", label: "Mine", own: true },
        ],
      },
    });
    await onOwnWork(hook, raised());
    const blocks = blocksIn(slack.of("chat.postMessage")[0]);
    const buttons = buttonsOf(blocks);
    expect(buttons.map((button) => button.value)).toEqual([
      `${DECISION} 1`,
      `${DECISION} 2`,
      DECISION,
    ]);
    expect([...(buttons[0]?.text ?? "")].length).toBe(75);
    expect(buttons[0]?.text.startsWith("1. Hold it")).toBe(true);
    expect(buttons[1]?.text).toBe("2. No <!here>");
    const listed = blocks.find((block) => block.text?.text.startsWith("1. "))?.text?.text;
    expect(listed).toBe(`1. ${long}\n2. No &lt;!here&gt;`);
  });

  it("says a decision's body under its question in Slack's markup, cut at a line with the console's page to read the rest on", async () => {
    const options = [
      { id: "1", label: "Yes" },
      { id: "2", label: "No" },
    ];
    const ask = async (body: string) => {
      const { hook, slack } = await ready({
        decision: { question: "Ship?", body, answer: null, options },
      });
      await onOwnWork(hook, raised());
      const call = slack.of("chat.postMessage")[0];
      const blocks = blocksIn(call);
      const answer = blocks.findIndex((block) => block.block_id === "answer");
      return { blocks, call, answer };
    };
    const short = await ask(
      ["## 지금", "- HUD가 **화면**의 30%를 가립니다 <!channel>", "![HUD](hud-1080p.png)"].join(
        "\n",
      ),
    );
    expect(short.blocks[short.answer - 1]?.text?.text).toBe(
      "*지금*\n• HUD가 *화면*\u200B의 30%를 가립니다 &lt;!channel&gt;\n[그림: HUD]",
    );
    expect(blocksOf(short.call)).not.toContain("<!channel>");
    expect(blocksOf(short.call)).not.toContain("이어서 콘솔에서 보기");
    // The question comes first, as before.
    expect(short.blocks[0]?.text?.text).toContain(`/decisions/${DECISION}|Ship?>`);

    const long = await ask(Array.from({ length: 600 }, (_, n) => `줄 ${n}: 근거`).join("\n"));
    const cut = long.blocks[long.answer - 2]?.text?.text ?? "";
    expect(cut.length).toBeLessThanOrEqual(3000);
    expect(cut.startsWith("줄 0: 근거\n줄 1: 근거")).toBe(true);
    expect(cut.endsWith("근거\n…")).toBe(true);
    expect(JSON.stringify(long.blocks[long.answer - 1])).toContain(
      `/decisions/${DECISION}|이어서 콘솔에서 보기>`,
    );

    // No body, or one of blanks, adds nothing between the question and the buttons.
    for (const body of ["", " \n\t\n"]) {
      const none = await ask(body);
      expect(none.answer).toBe(1);
    }
  });

  it("asks as before a decision answered already, one with fewer than two options or one it cannot read, and one in the day's message", async () => {
    for (const [index, decision] of [
      {
        question: "Ship?",
        answer: answeredBy(JIHYE, "1"),
        options: [
          { id: "1", label: "Yes" },
          { id: "2", label: "No" },
        ],
      },
      { question: "Ship?", answer: null, options: [{ id: "1", label: "Yes" }] },
      { question: "Ship?", answer: null, options: "Yes or no" },
      {
        question: "Ship?",
        answer: null,
        options: Array.from({ length: 12 }, (_, n) => ({ id: String(n), label: "Yes" })),
      },
    ].entries()) {
      const { hook, slack, ctx } = await ready({ decision });
      await onOwnWork(hook, raised());
      expect(toWhom(slack)).toEqual(["U0MINSU01"]);
      expect(buttonsOf(blocksIn(slack.of("chat.postMessage")[0]))).toEqual([]);
      // A message that asks the decision whole is kept, to be drawn again once it is answered:
      // the one with a single option is, with no button; one answered or unread is not.
      expect(ctx.all("asked")).toHaveLength(index === 1 ? 1 : 0);
      // With no option to press, the button that turns the kind off is there as before.
      expect(blocksOf(slack.of("chat.postMessage")[0])).toContain('"value":"decision"');
    }
    let at = NOW;
    const { hook, slack, ctx } = await ready({
      now: () => at,
      decision: {
        question: LONG,
        body: "**The artwork** is late",
        answer: null,
        options: [
          { id: "1", label: "Yes" },
          { id: "2", label: "No" },
        ],
      },
    });
    await notify.run(ctx, { cadence: "daily", at: "11:00" });
    await onOwnWork(hook, raised());
    // 01:00 UTC is 10:00 in Seoul: the day's message goes at 11:00 there.
    at = new Date(NOW.getTime() + 60 * MINUTE);
    expect(ctx.all("waiting").map((record) => record.data.what)).toMatchObject([
      { title: LONG.slice(0, 200) },
    ]);
    expect(ctx.all("waiting")[0]?.data.what).not.toHaveProperty("choices");
    await day.run(hook);
    expect(blocksOf(slack.of("chat.postMessage")[0])).toContain("Ship the &lt;!channel&gt; page");
    expect(blocksOf(slack.of("chat.postMessage")[0])).not.toContain("decide-");
    // Nor its body, which the day's line of it never carries.
    expect(blocksOf(slack.of("chat.postMessage")[0])).not.toContain("artwork");
  });

  it("asks whole a decision with ten files, the most the console puts on one", async () => {
    const { hook, slack } = await ready({
      decision: {
        question: "Ship?",
        answer: null,
        options: [
          { id: "1", label: "Yes" },
          { id: "2", label: "No" },
        ],
        files: Array.from({ length: 10 }, (_, at) => ({
          id: `0199f000-0000-7000-8000-0000000000d${at}`,
          file: { name: `plan-${at}.pdf`, size: 12, contentType: "application/pdf", sha256: "a" },
        })),
      },
    });
    await onOwnWork(hook, raised());
    const call = slack.of("chat.postMessage")[0];
    expect(buttonsOf(blocksIn(call))).toHaveLength(3);
    expect(blocksOf(call)).toContain("plan-9.pdf");
  });

  it("reads a decision an agent account raised for its manager as the decision it is, under their agent accounts", async () => {
    const { hook, slack, ctx } = await ready();
    // The manager has decisions off in the console, which tells them of it as of their agent account.
    const raised = () =>
      onOwnWork(
        hook,
        event("decision.raised", { decisionId: DECISION, question: "Spend it?" }, [
          told(MINSU, "agent"),
        ]),
      );
    await raised();
    const blocks = blocksOf(slack.of("chat.postMessage")[0]);
    expect(blocks).toContain("*내 답을 기다리는 결정* · Park Hana");
    expect(blocks).toContain(`/decisions/${DECISION}|Spend it?>`);
    // The button turns off what let it through: their agent accounts.
    expect(blocks).toContain('"value":"agent"');
    await notify.run(ctx, { off: ["agent"] });
    await raised();
    expect(toWhom(slack)).toHaveLength(1);
  });

  it("sends the answer to a decision to whoever raised it, the option quoted, and leaves HR's to its thread", async () => {
    const answered = [told(MINSU, "answered")];
    const answer = { decisionId: DECISION, question: "Ship it?", option: "Yes, <!here> ship" };
    const { hook, slack } = await ready();
    await onOwnWork(hook, event("decision.answered", answer, answered));
    expect(toWhom(slack)).toEqual(["U0MINSU01"]);
    const blocks = blocksOf(slack.of("chat.postMessage")[0]);
    expect(blocks).toContain("*내 질문에 답변* · Park Hana");
    expect(blocks).toContain(`/decisions/${DECISION}|Ship it?>`);
    expect(blocks).toContain("\\n> Yes, &lt;!here&gt; ship");
    // A kind that is none of an answer's says nothing of one.
    await onOwnWork(hook, event("decision.answered", answer, [told(JIHYE, "decision")]));
    expect(toWhom(slack)).toHaveLength(1);
    // An answer names whoever carried it, so the decision is read for the plugin that raised it.
    const ofHr = await ready({ decision: { plugin: "hr" } });
    await onOwnWork(ofHr.hook, event("decision.answered", answer, answered));
    expect(ofHr.slack.calls).toHaveLength(0);
  });

  it("draws each message that asked a decision again once it is answered, wherever that was, and keeps nothing of it after", async () => {
    let answer: unknown = null;
    const { hook, slack, ctx } = await ready({
      decision: {
        question: "Ship <!channel>?",
        body: "Why <!here>",
        options: [
          { id: "1", label: "Yes" },
          { id: "2", label: "No" },
        ],
        get answer() {
          return answer;
        },
      },
    });
    // A decision about a task, whose events name the task beside it, as the console's do.
    const about = { decisionId: DECISION, taskId: task().id, number: 12 };
    await onOwnWork(
      hook,
      event("decision.raised", { ...about, question: "Ship?" }, [
        told(MINSU, "decision"),
        told(JIHYE, "decision"),
      ]),
    );
    const sent = slack.of("chat.postMessage");
    // Where each message is, by its conversation and its moment, kept for whom it asks.
    expect(live(ctx, "asked").map((record) => record.data)).toEqual(
      ["U0MINSU01", "U0JIHYE01"].map((_, at) => ({
        decisionId: DECISION,
        personId: at === 0 ? MINSU.id : JIHYE.id,
        teamId: TEAM,
        channelId: sent[at]?.params.channel,
        ts: expect.stringMatching(/^\d+\.\d+$/),
        shown: [],
      })),
    );
    // Answered on the console by Jihye, which tells nobody here: both messages are drawn again.
    answer = answeredBy(JIHYE, "1");
    const answered = event("decision.answered", { ...about, question: "Ship?", option: "Yes" });
    await onOwnWork(hook, answered);
    const updates = slack.of("chat.update").map((call) => call.params);
    expect(updates.map((update) => update.channel)).toEqual(
      sent.map((call) => call.params.channel),
    );
    // Minsu reads whose answer it is, Jihye, in her language, that it is hers; the question and
    // the body as they were.
    expect(updates[0]?.blocks).toContain(
      `*<@U0JIHYE01> 님의 답: Yes*\\n<https://console.example.test/decisions/${DECISION}|Ship &lt;!channel&gt;?>`,
    );
    expect(updates[0]?.text).toContain("Lee Jihye 님의 답: Yes");
    expect(updates[1]?.blocks).toContain("*Your answer: Yes*");
    for (const update of updates) {
      expect(update.blocks).toContain("Why &lt;!here&gt;");
      expect(update.blocks).not.toContain('"actions"');
      expect(JSON.stringify(update)).not.toMatch(/<!(here|channel)>/);
    }
    expect(live(ctx, "asked")).toEqual([]);
    // Delivered again, it draws nothing more.
    await onOwnWork(hook, answered);
    expect(slack.of("chat.update")).toHaveLength(2);
  });

  it("says an answer in someone's own words as the option the console made of it, and never an id that is no option's", async () => {
    let answer: unknown = null;
    let own: { id: string; label: string; own: true }[] = [];
    const { hook, slack, ctx } = await ready({
      decision: {
        question: "Ship?",
        get options() {
          return [{ id: "1", label: "Yes" }, { id: "2", label: "No" }, ...own];
        },
        get answer() {
          return answer;
        },
      },
    });
    await onOwnWork(
      hook,
      event("decision.raised", { decisionId: DECISION }, [told(MINSU, "decision")]),
    );
    // An id of none of its options, which the console never answers: nothing is drawn of it, and
    // the message stays as it is for a press to say that it is answered.
    answer = answeredBy(JIHYE, "7");
    await onOwnWork(hook, event("decision.answered", { decisionId: DECISION, option: "Yes" }));
    expect(slack.of("chat.update")).toHaveLength(0);
    expect(live(ctx, "asked")).toHaveLength(1);
    // Jihye's own answer, which the console keeps as one more option, marked as hers.
    own = [{ id: "3", label: "Neither: ask <!here> first", own: true }];
    answer = answeredBy(JIHYE, "3");
    await onOwnWork(
      hook,
      event("decision.answered", { decisionId: DECISION, option: own[0]?.label }),
    );
    const drawn = slack.of("chat.update").map((call) => call.params);
    expect(drawn).toHaveLength(1);
    expect(drawn[0]?.blocks).toContain("*<@U0JIHYE01> 님의 답: Neither: ask &lt;!here&gt; first*");
    expect(drawn[0]?.blocks).not.toContain('"actions"');
    expect(live(ctx, "asked")).toEqual([]);
  });

  it("leaves a message as it is where its workspace is gone or Slack will not change it, and puts its record away", async () => {
    let answer: unknown = null;
    const slack = fakeSlack({
      "chat.update": () => ({ ok: false, error: "message_not_found" }),
    });
    const { hook, ctx } = await ready({
      slack,
      decision: {
        question: "Ship?",
        options: [
          { id: "1", label: "Yes" },
          { id: "2", label: "No" },
        ],
        get answer() {
          return answer;
        },
      },
    });
    await onOwnWork(
      hook,
      event("decision.raised", { decisionId: DECISION }, [told(MINSU, "decision")]),
    );
    // A message of a workspace taken away since.
    await ctx.records("asked").create({
      decisionId: DECISION,
      personId: JIHYE.id,
      teamId: OTHER.id,
      channelId: "D0ELSEWHERE",
      ts: "1794186000.000100",
      shown: [],
    });
    answer = answeredBy(MINSU, "1");
    await onOwnWork(hook, event("decision.answered", { decisionId: DECISION, option: "Yes" }));
    // Asked once, of the workspace still there; neither is kept after.
    expect(slack.of("chat.update").map((call) => call.params.channel)).toEqual([
      slack.of("chat.postMessage")[0]?.params.channel,
    ]);
    expect(ctx.all("asked").every((record) => record.archivedAt !== null)).toBe(true);
  });

  it.each([
    [
      "Slack asks to wait",
      () => ({ status: 429, headers: { "retry-after": "5" }, body: {} }),
      { code: "rate_limited", data: { retryAfterMs: 5000 } },
      "rate_limited",
    ],
    [
      "the console ends the call",
      () => {
        throw new PluginRefusal("plugin.timeout", "the call took over ten seconds");
      },
      { code: "plugin.timeout" },
      "console:plugin.timeout",
    ],
  ])(
    "keeps the record of a message put off where %s, and draws it at the next try, no other twice",
    async (_when, fails, error, note) => {
      let answer: unknown = null;
      let failing = true;
      const slack = fakeSlack({
        "conversations.open": (params) => ({ ok: true, channel: { id: `D0${params.users}` } }),
        "chat.update": (params) =>
          failing && params.channel === "D0U0JIHYE01" ? fails() : { ok: true },
      });
      const { hook, ctx } = await ready({
        slack,
        decision: {
          question: "Ship?",
          options: [
            { id: "1", label: "Yes" },
            { id: "2", label: "No" },
          ],
          get answer() {
            return answer;
          },
        },
      });
      await onOwnWork(
        hook,
        event("decision.raised", { decisionId: DECISION }, [
          told(MINSU, "decision"),
          told(JIHYE, "decision"),
        ]),
      );
      answer = answeredBy(HANA, "1");
      const once = event("decision.answered", { decisionId: DECISION, option: "Yes" });
      const lineOf = () =>
        ctx.all("deliveries").find((record) => record.data.eventId === once.id)?.data;
      // The console is handed the failure, to deliver the event again.
      await expect(onOwnWork(hook, once)).rejects.toMatchObject(error);
      expect(lineOf()).toMatchObject({ outcome: "failed", note });
      // Minsu's is drawn and put away; Jihye's, put off, is kept.
      expect(live(ctx, "asked").map((record) => record.data.personId)).toEqual([JIHYE.id]);
      failing = false;
      await onOwnWork(hook, { ...once, attempt: 2 });
      expect(slack.of("chat.update").map((call) => call.params.channel)).toEqual([
        "D0U0MINSU01",
        "D0U0JIHYE01",
        "D0U0JIHYE01",
      ]);
      expect(live(ctx, "asked")).toEqual([]);
      expect(lineOf()).toMatchObject({ outcome: "skipped", note: "nobody", attempt: 2 });
    },
  );

  it("sends a manager that their agent account stopped, and ran again, and nothing of a run that goes on", async () => {
    const { hook, slack } = await ready();
    const manager = [told(MINSU, "agent")];
    await onOwnWork(
      hook,
      event(
        "agent.state_changed",
        {
          login: "bot-runner",
          handle: "runner",
          state: "failed",
          was: "running",
          detail: "out of credit",
        },
        manager,
      ),
    );
    expect(toWhom(slack)).toEqual(["U0MINSU01"]);
    expect(blocksOf(slack.of("chat.postMessage")[0])).toContain("runner");
    expect(blocksOf(slack.of("chat.postMessage")[0])).toContain("out of credit");
    await onOwnWork(
      hook,
      event(
        "agent.state_changed",
        { login: "bot-runner", state: "running", was: "failed" },
        manager,
      ),
    );
    await onOwnWork(
      hook,
      event(
        "agent.state_changed",
        { login: "bot-runner", state: "running", was: "unheard" },
        manager,
      ),
    );
    expect(toWhom(slack)).toHaveLength(2);
    // The account reports to Minsu, and the console told nobody: they have the kind off there.
    const stopped = { login: "bot-runner", state: "stopped", was: "running" };
    await onOwnWork(hook, event("agent.state_changed", stopped));
    // A manager that is an agent account itself was woken by the console.
    await onOwnWork(
      hook,
      event("agent.state_changed", stopped, [told(MINSU, "agent", { woken: true })]),
    );
    expect(toWhom(slack)).toHaveLength(2);
  });

  it("sends a manager that their agent account's sign-in ends soon, with the day, and to nobody else", async () => {
    const { hook, slack, ctx } = await ready();
    const ends = { login: "bot-runner", handle: "runner", until: "2026-11-27T00:00:00.000Z" };
    const first = event("agent.sign_in_ending", ends, [told(MINSU, "agent")]);
    await onOwnWork(hook, first);
    expect(toWhom(slack)).toEqual(["U0MINSU01"]);
    const said = blocksOf(slack.of("chat.postMessage")[0]);
    expect(said).toContain("에이전트 계정이 곧 제품 로그인이 끝난다고 알렸습니다");
    expect(said).toContain("runner");
    expect(said).toContain("계정이 스스로 로그인을 새로 하고");
    // The day as Slack writes it to each reader, with the workspace's clock where it cannot.
    expect(said).toContain("<!date^1795737600^");
    expect(said).toContain("2026-11-27 09:00 (Asia/Seoul)");
    // Once, however often it is delivered.
    await onOwnWork(hook, { ...first, attempt: 2 });
    expect(toWhom(slack)).toHaveLength(1);
    // A day that is none says what the account does, and no day.
    await onOwnWork(
      hook,
      event("agent.sign_in_ending", { login: "bot-runner", until: "never" }, [
        told(MINSU, "agent"),
      ]),
    );
    expect(blocksOf(slack.of("chat.postMessage")[1])).not.toContain("<!date");
    // Nobody the console told, an account nobody knows, and one the console woke: nothing.
    await onOwnWork(hook, event("agent.sign_in_ending", ends));
    await onOwnWork(
      hook,
      event("agent.sign_in_ending", { login: "nobody-here" }, [told(MINSU, "agent")]),
    );
    await onOwnWork(
      hook,
      event("agent.sign_in_ending", ends, [told(MINSU, "agent", { woken: true })]),
    );
    expect(toWhom(slack)).toHaveLength(2);
    // Kept nowhere: the account's silences and limits are its state's alone.
    expect(ctx.all("silences")).toEqual([]);
    expect(ctx.all("limits")).toEqual([]);
  });
});

const MINUTE = 60_000;
/** Whom the console tells of the runner: Minsu, whom it reports to. */
const MANAGER = [told(MINSU, "agent")];

/** A clock a test moves, the runner's state said at its time, and the job run at it. */
const RUNNER = {
  ...HANA,
  id: "0199a000-0000-7000-8000-0000000000a9",
  login: "bot-runner",
  name: "Runner",
  managerId: MINSU.id,
};
async function watched(options: Pick<SetupOptions, "slack" | "people"> = {}) {
  let at = NOW;
  const made = await ready({ now: () => at, ...options });
  return {
    ...made,
    after: (minutes: number) => {
      at = new Date(at.getTime() + minutes * MINUTE);
    },
    /** A moment so many minutes on, as the console writes one. */
    moment: (minutes: number) => new Date(at.getTime() + minutes * MINUTE).toISOString(),
    stands: (
      state: string,
      was: string,
      more: Record<string, unknown> = {},
      whom: readonly Told[] = MANAGER,
    ) =>
      onOwnWork(made.hook, {
        ...event("agent.state_changed", { login: "bot-runner", state, was, ...more }, whom),
        at: at.toISOString(),
      }),
    look: () => unheard.run(made.hook),
    silences: () => live(made.ctx, "silences"),
    limits: () => live(made.ctx, "limits"),
  };
}

describe("an agent account unheard", () => {
  it("tells the manager once after half an hour, with what to look at, and once when it is back for ten minutes", async () => {
    const { slack, after, stands, look, silences } = await watched();
    await stands("unheard", "running");
    await look();
    after(29);
    await look();
    expect(toWhom(slack)).toEqual([]);
    after(1);
    await look();
    expect(toWhom(slack)).toEqual(["U0MINSU01"]);
    const told = blocksOf(slack.of("chat.postMessage")[0]);
    expect(told).toContain("에이전트 계정이 30분 넘게 응답이 없습니다");
    expect(told).toContain("Runner");
    expect(told).toContain("머신이 켜져 있고 깨어 있는지");
    // Once: the hours it stays silent say nothing more.
    after(600);
    await look();
    expect(toWhom(slack)).toHaveLength(1);
    await stands("running", "unheard");
    after(9);
    await look();
    expect(toWhom(slack)).toHaveLength(1);
    after(1);
    await look();
    expect(toWhom(slack)).toHaveLength(2);
    const back = blocksOf(slack.of("chat.postMessage")[1]);
    expect(back).toContain("에이전트 계정이 다시 돌아갑니다");
    expect(back).not.toContain("머신이");
    expect(silences()).toEqual([]);
    after(600);
    await look();
    expect(toWhom(slack)).toHaveLength(2);
  });

  it("says nothing of an account that blinks, before its manager was told or after", async () => {
    const { slack, after, stands, look, silences } = await watched();
    // Gone for twenty minutes and back: nobody is told, and the next silence counts anew.
    await stands("unheard", "running");
    after(20);
    await stands("running", "unheard");
    expect(silences()).toEqual([]);
    after(5);
    await stands("unheard", "running");
    after(20);
    await look();
    expect(toWhom(slack)).toEqual([]);
    after(10);
    await look();
    expect(toWhom(slack)).toHaveLength(1);
    // Asleep, its machine wakes for a few minutes each hour: the manager hears nothing of it.
    for (let hour = 0; hour < 3; hour += 1) {
      after(55);
      await stands("running", "unheard");
      await look();
      after(5);
      await stands("unheard", "running");
      await look();
    }
    expect(toWhom(slack)).toHaveLength(1);
    expect(silences()).toHaveLength(1);
  });

  it("leaves an account that stopped or failed meanwhile to that message, and a repeated delivery changes nothing", async () => {
    const { slack, ctx, after, stands, look, silences } = await watched();
    await stands("unheard", "running");
    const kept = silences()[0]?.data;
    after(3);
    await onOwnWork(ctx.as(CONSOLE), {
      ...event("agent.state_changed", { login: "bot-runner", state: "unheard", was: "running" }),
      attempt: 2,
    });
    expect(silences().map((record) => record.data)).toEqual([kept]);
    after(40);
    await look();
    await stands("failed", "unheard");
    expect(toWhom(slack)).toHaveLength(2);
    expect(silences()).toEqual([]);
    after(60);
    await look();
    expect(toWhom(slack)).toHaveLength(2);
    // An account nobody knows, and a state that is no text, keep nothing.
    await onOwnWork(
      ctx.as(CONSOLE),
      event("agent.state_changed", { login: "x".repeat(5000), state: "unheard", was: null }),
    );
    await onOwnWork(
      ctx.as(CONSOLE),
      event("agent.state_changed", { login: "bot-runner", state: { $ne: "" }, was: [] }),
    );
    expect(silences()).toEqual([]);
  });

  it("tells as the manager chose: in the day's message, or nothing of a kind turned off", async () => {
    const { slack, ctx, after, stands, look, silences } = await watched();
    await notify.run(ctx, { cadence: "daily", at: "23:00" });
    await stands("unheard", "running");
    after(30);
    await look();
    expect(toWhom(slack)).toEqual([]);
    expect(ctx.all("waiting").map((record) => record.data)).toMatchObject([
      { personId: MINSU.id, kind: "agent", what: { title: "Runner", to: "unheard" } },
    ]);
    expect(String(ctx.all("waiting")[0]?.data.text)).toContain("머신이 켜져 있고");
    await notify.run(ctx, { cadence: "now", off: ["agent"] });
    await stands("running", "unheard");
    after(10);
    await look();
    expect(silences()).toEqual([]);
    expect(ctx.all("waiting")).toHaveLength(1);
    await stands("unheard", "running");
    after(30);
    await look();
    // Counted as told, so that turning the kind on again brings nothing old.
    expect(silences()[0]?.data.toldAt).not.toBeNull();
    expect(slack.of("chat.postMessage")).toHaveLength(0);
  });

  it("tries again at the next run what Slack did not take, and follows an account while Slack is not connected", async () => {
    const { slack, state } = troubled();
    const { ctx, after, stands, look, silences } = await watched({ slack });
    await stands("unheard", "running");
    after(30);
    await look();
    expect(slack.of("chat.postMessage")).toHaveLength(0);
    expect(silences()[0]?.data.toldAt).toBeNull();
    state.failing = false;
    after(5);
    await look();
    expect(slack.of("chat.postMessage")).toHaveLength(1);
    // The workspace taken away: nothing is sent, and the account coming back is still followed.
    await takenAway(ctx);
    await stands("running", "unheard");
    expect(silences()[0]?.data.backAt).not.toBeNull();
    after(10);
    await look();
    expect(slack.of("chat.postMessage")).toHaveLength(1);
    expect(silences()).toHaveLength(1);
  });

  it("tells whom the console told when the silence began and when it ended, and nobody where it told nobody", async () => {
    const { slack, ctx, after, stands, look, silences } = await watched();
    // The console told Jihye of the silence, and Minsu, whom the account reports to since, of its end.
    await stands("unheard", "running", {}, [told(JIHYE, "agent")]);
    expect(silences()[0]?.data.tell).toEqual([JIHYE.id]);
    after(30);
    await look();
    expect(toWhom(slack)).toEqual(["U0JIHYE01"]);
    await stands("running", "unheard");
    after(10);
    await look();
    expect(toWhom(slack)).toEqual(["U0JIHYE01", "U0MINSU01"]);
    expect(silences()).toEqual([]);
    // Nobody told, their manager having the kind off in the console or being an agent account
    // the console woke: counted as told, and nothing sent.
    await stands("unheard", "running", {}, [told(MINSU, "agent", { woken: true })]);
    after(30);
    await look();
    expect(silences()[0]?.data).toMatchObject({ tell: [] });
    expect(silences()[0]?.data.toldAt).not.toBeNull();
    await stands("running", "unheard", {}, []);
    after(10);
    await look();
    expect(toWhom(slack)).toHaveLength(2);
    expect(silences()).toEqual([]);
    // An account that left since is put away when its silence comes due, and nobody told.
    await ctx
      .as(CONSOLE)
      .records("silences")
      .create({
        personId: "0199a000-0000-7000-8000-0000000000ff",
        since: NOW.toISOString(),
        toldAt: null,
        backAt: null,
        tell: [MINSU.id],
      });
    after(600);
    await look();
    expect(toWhom(slack)).toHaveLength(2);
    expect(silences()).toEqual([]);
  });
});

describe("an agent account stopped by its usage limit", () => {
  /** What the console says of an account its product's usage limit stopped, with the moment it resets where one is named. */
  const limit = (until?: unknown) => ({
    detail: "usage_limit",
    ...(until === undefined ? {} : { until }),
  });
  const RESETS = "한도가 풀리면 스스로 돌아옵니다:";
  const UNKNOWN = "한도가 언제 풀리는지 제품이 알려 주지 않았습니다";
  const BACK = "에이전트 계정이 다시 돌아갑니다";

  it("tells the manager once, with when the limit resets, and once when the account has run again for ten minutes", async () => {
    const { slack, after, moment, stands, look, limits } = await watched();
    // 01:00 UTC is 10:00 in Seoul: the limit resets five hours on, at 15:00 there.
    const until = moment(300);
    await stands("failed", "running", { handle: "runner", ...limit(until) });
    expect(toWhom(slack)).toEqual(["U0MINSU01"]);
    const told = slack.of("chat.postMessage")[0];
    expect(blocksOf(told)).toContain("에이전트 계정이 사용량 한도에 닿아 멈췄습니다");
    expect(blocksOf(told)).toContain("runner");
    // The moment is Slack's to write, to each reader in their own zone; the workspace's clock where it does not.
    expect(blocksOf(told)).toContain(
      `${RESETS} <!date^${Date.parse(until) / 1000}^{date_short_pretty} {time}|2026-11-09 15:00 (Asia/Seoul)>`,
    );
    // The console's word for why is said in the person's words, never quoted.
    expect(blocksOf(told)).not.toContain("usage_limit");
    // A notification reads no markup: the clock, and the zone it is of.
    expect(told?.params.text).toContain(`${RESETS} 2026-11-09 15:00 (Asia/Seoul)`);
    expect(told?.params.text).not.toContain("date^");
    expect(limits().map((record) => record.data)).toMatchObject([{ until, backAt: null }]);
    // Once: the hours the limit stands say nothing more.
    after(299);
    await look();
    expect(toWhom(slack)).toHaveLength(1);
    after(2);
    await stands("running", "failed", { detail: "resumed" });
    after(9);
    await look();
    expect(toWhom(slack)).toHaveLength(1);
    after(1);
    await look();
    expect(toWhom(slack)).toHaveLength(2);
    const back = blocksOf(slack.of("chat.postMessage")[1]);
    expect(back).toContain(BACK);
    expect(back).toContain("Runner");
    expect(back).not.toContain("한도");
    expect(limits()).toEqual([]);
    after(600);
    await look();
    expect(toWhom(slack)).toHaveLength(2);
  });

  it("says the window the limit stands in where the console names one, in the manager's words", async () => {
    const { slack, after, moment, stands } = await watched();
    const until = moment(300);
    await stands("failed", "running", { ...limit(until), window: "5-hour" });
    const told = slack.of("chat.postMessage")[0];
    expect(blocksOf(told)).toContain(
      `5시간 한도가 풀리면 스스로 돌아옵니다: <!date^${Date.parse(until) / 1000}^`,
    );
    expect(told?.params.text).toContain("5시간 한도가 풀리면 스스로 돌아옵니다: 2026-11-09 15:00");
    // The week's, a moment later than the manager was told: the window the limit stands in now.
    after(2);
    await stands("running", "failed");
    after(1);
    await stands("failed", "running", { ...limit(moment(3 * 1440)), window: "weekly" });
    expect(blocksOf(slack.of("chat.postMessage")[1])).toContain("주간 한도가 풀리면");
    expect(toWhom(slack)).toHaveLength(2);
    // A window of one model's, named as it comes, with no moment said.
    const other = await watched();
    await other.stands("failed", "running", { ...limit(), window: "weekly fable" });
    expect(blocksOf(other.slack.of("chat.postMessage")[0])).toContain(
      "주간 fable 한도가 언제 풀리는지 제품이 알려 주지 않았습니다",
    );
  });

  it("says the limit alone where no window is named, or none it can read", async () => {
    for (const window of [undefined, "", "  ", 42, { name: "5-hour" }, "w".repeat(41)]) {
      const { slack, moment, stands } = await watched();
      await stands("failed", "running", { ...limit(moment(300)), window });
      const said = blocksOf(slack.of("chat.postMessage")[0]);
      expect(said).toContain(`${RESETS} <!date^`);
      expect(said).not.toContain("w".repeat(41));
    }
    // A name is data: escaped for Slack, on one line, kept with the line for the day's message.
    const { slack, ctx, moment, stands } = await watched();
    await stands("failed", "running", {
      ...limit(moment(300)),
      window: `<!channel>${String.fromCodePoint(10)}weekly`,
    });
    const said = blocksOf(slack.of("chat.postMessage")[0]);
    expect(said).toContain("&lt;!channel&gt; weekly 한도가 풀리면");
    expect(said).not.toContain("<!channel>");
    await notify.run(ctx, { cadence: "daily", at: "11:00" });
    await stands("running", "failed");
    await stands("failed", "running", { ...limit(moment(600)), window: "5-hour" });
    expect(ctx.all("waiting").map((record) => record.data.what)).toMatchObject([
      { to: "usage_limit", window: "5-hour" },
    ]);
  });

  it("says the window in English to a manager who reads English", async () => {
    const whom = [told(JIHYE, "agent")];
    const { slack, moment, stands } = await watched();
    await stands("failed", "running", { ...limit(moment(300)), window: "5-hour" }, whom);
    expect(blocksOf(slack.of("chat.postMessage")[0])).toContain(
      "It comes back by itself when its 5-hour limit resets: <!date^",
    );
    const other = await watched();
    await other.stands("failed", "running", { ...limit(), window: "weekly" }, whom);
    expect(blocksOf(other.slack.of("chat.postMessage")[0])).toContain(
      "Its product did not say when its weekly limit resets.",
    );
  });

  it("says nothing more of a limit met again within the ten minutes, but a reset that moved later", async () => {
    const { slack, after, moment, stands, look, limits } = await watched();
    await stands("failed", "running", limit(moment(60)));
    // Back at the reset, a few minutes at work, and stopped again, a few times over.
    after(61);
    await stands("running", "failed");
    after(3);
    await stands("failed", "running", limit(moment(15)));
    await look();
    after(16);
    await stands("running", "failed");
    after(4);
    // A product that names no moment this time: the manager keeps the one they have.
    await stands("failed", "running", limit());
    after(20);
    await look();
    expect(toWhom(slack)).toHaveLength(1);
    expect(limits()).toHaveLength(1);
    // The next window of the allowance, five hours on: the manager would wait for a moment long past.
    await stands("running", "failed");
    after(2);
    const later = moment(300);
    await stands("failed", "running", limit(later));
    expect(toWhom(slack)).toHaveLength(2);
    expect(blocksOf(slack.of("chat.postMessage")[1])).toContain(
      `<!date^${Date.parse(later) / 1000}^`,
    );
    expect(limits().map((record) => record.data)).toMatchObject([{ until: later, backAt: null }]);
    after(301);
    await stands("running", "failed");
    after(10);
    await look();
    // One return for the whole of it.
    expect(toWhom(slack)).toHaveLength(3);
    expect(blocksOf(slack.of("chat.postMessage")[2])).toContain(BACK);
    expect(limits()).toEqual([]);
  });

  it.each([
    [29, 1],
    [30, 2],
  ])(
    "of a reset that moved %i minutes later, says %i messages in all",
    async (minutes, messages) => {
      const { slack, moment, stands } = await watched();
      await stands("failed", "running", limit(moment(60)));
      await stands("failed", "running", limit(moment(60 + minutes)));
      expect(toWhom(slack)).toHaveLength(messages);
    },
  );

  it("says the limit once to the manager of an account whose machine sleeps through it, and its return once", async () => {
    const { slack, after, moment, stands, look, limits, silences } = await watched();
    const until = moment(300);
    await stands("failed", "running", limit(until));
    // The machine goes to sleep: the silence is told as any is, once it lasted.
    after(20);
    await stands("unheard", "failed");
    after(30);
    await look();
    expect(toWhom(slack)).toHaveLength(2);
    expect(blocksOf(slack.of("chat.postMessage")[1])).toContain("30분 넘게 응답이 없습니다");
    // It wakes for a few minutes each hour and says its limit again: nobody hears of it twice.
    for (let hour = 0; hour < 3; hour += 1) {
      after(55);
      await stands("failed", "unheard", limit(until));
      await look();
      after(5);
      await stands("unheard", "failed");
      await look();
    }
    expect(toWhom(slack)).toHaveLength(2);
    expect(silences()).toHaveLength(1);
    expect(limits()).toHaveLength(1);
    // Awake after the reset, the runner brings the agent back: one message says it runs again.
    after(90);
    await stands("running", "unheard");
    after(5);
    // Unheard for a moment within the ten minutes: not known to run, and counted anew.
    await stands("unheard", "running");
    after(5);
    await look();
    await stands("running", "unheard");
    after(9);
    await look();
    expect(toWhom(slack)).toHaveLength(2);
    after(1);
    await look();
    expect(toWhom(slack)).toHaveLength(3);
    expect(blocksOf(slack.of("chat.postMessage")[2])).toContain(BACK);
    expect(silences()).toEqual([]);
    expect(limits()).toEqual([]);
    // Awake but still within its limit for ten minutes: the silence is over, and nothing runs yet.
    await stands("failed", "running", limit(moment(300)));
    await stands("unheard", "failed");
    after(30);
    await look();
    await stands("failed", "unheard", limit(moment(270)));
    after(10);
    await look();
    expect(toWhom(slack)).toHaveLength(5);
    expect(silences()).toEqual([]);
    expect(limits()).toHaveLength(1);
  });

  it("leaves an account that stopped or failed otherwise to that message, and a console that names no limit as it was", async () => {
    const { slack, after, moment, stands, look, limits } = await watched();
    await stands("failed", "running", limit(moment(300)));
    // A supervisor stops it meanwhile: told as it comes, and so is its running again.
    after(5);
    await stands("stopped", "failed", { detail: "stop" });
    expect(toWhom(slack)).toHaveLength(2);
    expect(limits()).toEqual([]);
    await stands("running", "stopped");
    expect(toWhom(slack)).toHaveLength(3);
    // A reason that is no usage limit, and no moment: said as a failure is.
    await stands("failed", "running", { detail: "crashed" });
    expect(toWhom(slack)).toHaveLength(4);
    const failed = blocksOf(slack.of("chat.postMessage")[3]);
    expect(failed).toContain("에이전트 계정이 실패했습니다");
    expect(failed).toContain("crashed");
    expect(limits()).toEqual([]);
    await stands("running", "failed");
    expect(toWhom(slack)).toHaveLength(5);
    after(60);
    await look();
    expect(toWhom(slack)).toHaveLength(5);
  });

  it("reads the moment as data: none where it is no instant or is past, and a delivery repeated changes nothing", async () => {
    const past = new Date(NOW.getTime() - MINUTE).toISOString();
    for (const until of ["3am", 1794204000, { $gt: "" }, "9".repeat(5000), past, null, undefined]) {
      const { slack, stands, limits } = await watched();
      await stands("failed", "running", limit(until));
      const told = blocksOf(slack.of("chat.postMessage")[0]);
      expect(told, String(until)).toContain(UNKNOWN);
      expect(told, String(until)).not.toContain("date^");
      expect(limits().map((record) => record.data.until)).toEqual([null]);
    }
    const { slack, ctx, hook, moment, stands, limits } = await watched();
    // A name that is markup rings nobody, beside a moment that is Slack's own.
    const once = event(
      "agent.state_changed",
      {
        login: "bot-runner",
        handle: "<!channel>",
        state: "failed",
        was: "running",
        ...limit(moment(300)),
      },
      MANAGER,
    );
    await onOwnWork(hook, once);
    await onOwnWork(hook, { ...once, attempt: 2 });
    expect(toWhom(slack)).toHaveLength(1);
    expect(blocksOf(slack.of("chat.postMessage")[0])).toContain("&lt;!channel&gt;");
    expect(blocksOf(slack.of("chat.postMessage")[0])).not.toContain("<!channel>");
    expect(limits()).toHaveLength(1);
    // A reason that is no text is no limit, and an account nobody knows keeps nothing.
    await stands("failed", "running", { detail: { $ne: "" }, until: moment(300) });
    expect(limits()).toEqual([]);
    await onOwnWork(
      ctx.as(CONSOLE),
      event("agent.state_changed", {
        login: "x".repeat(5000),
        state: "failed",
        was: "running",
        ...limit(moment(300)),
      }),
    );
    expect(limits()).toEqual([]);
  });

  it("tells as the manager chose: in the day's message with the moment, or nothing of a kind turned off", async () => {
    const { slack, ctx, hook, after, moment, stands, look, limits } = await watched();
    await notify.run(ctx, { cadence: "daily", at: "11:00" });
    const until = moment(300);
    await stands("failed", "running", limit(until));
    expect(toWhom(slack)).toEqual([]);
    expect(ctx.all("waiting").map((record) => record.data)).toMatchObject([
      { personId: MINSU.id, kind: "agent", what: { title: "Runner", to: "usage_limit", until } },
    ]);
    expect(String(ctx.all("waiting")[0]?.data.text)).toContain("2026-11-09 15:00 (Asia/Seoul)");
    after(60);
    await day.run(hook);
    expect(blocksOf(slack.of("chat.postMessage")[0])).toContain(
      `${RESETS} <!date^${Date.parse(until) / 1000}^`,
    );
    // The kind turned off: counted as told, so that turning it on again brings nothing old.
    await notify.run(ctx, { cadence: "now", off: ["agent"] });
    await stands("running", "failed");
    after(10);
    await look();
    expect(limits()).toEqual([]);
    await stands("failed", "running", limit(moment(300)));
    expect(limits()).toHaveLength(1);
    await notify.run(ctx, { on: ["agent"] });
    await stands("unheard", "failed");
    await stands("failed", "unheard", limit(moment(300)));
    expect(slack.of("chat.postMessage")).toHaveLength(1);
  });

  it("tells at the next try what Slack did not take, and keeps nothing of a limit nobody could be told", async () => {
    const { slack, state } = troubled();
    const { ctx, hook, after, moment, stands, look, limits } = await watched({ slack });
    const once = event(
      "agent.state_changed",
      { login: "bot-runner", state: "failed", was: "running", ...limit(moment(300)) },
      MANAGER,
    );
    await expect(onOwnWork(hook, once)).rejects.toBeDefined();
    // Kept once its manager was told: the try after tells them.
    expect(limits()).toEqual([]);
    state.failing = false;
    await onOwnWork(hook, { ...once, attempt: 2 });
    expect(slack.of("chat.postMessage")).toHaveLength(1);
    expect(limits()).toHaveLength(1);
    await stands("running", "failed");
    after(10);
    state.failing = true;
    await look();
    expect(limits()).toHaveLength(1);
    state.failing = false;
    after(5);
    await look();
    expect(slack.of("chat.postMessage")).toHaveLength(2);
    expect(limits()).toEqual([]);
    // The workspace taken away: a limit is kept by nobody, and told when it is said again after.
    await takenAway(ctx);
    await stands("failed", "running", limit(moment(300)));
    expect(limits()).toEqual([]);
    expect(slack.of("chat.postMessage")).toHaveLength(2);
  });

  it("keeps a limit the console told nobody of, tells nobody of its return, and puts away an account that left", async () => {
    const { slack, ctx, after, moment, stands, look, limits } = await watched();
    // The manager has the kind off in the console: the limit stands all the same.
    await stands("failed", "running", limit(moment(300)), []);
    expect(toWhom(slack)).toEqual([]);
    expect(limits()).toHaveLength(1);
    // They turn it on meanwhile: the same limit said again is the one that stands, and no news.
    await stands("failed", "running", limit(moment(300)));
    expect(toWhom(slack)).toEqual([]);
    await stands("running", "failed", {}, []);
    after(10);
    await look();
    expect(toWhom(slack)).toEqual([]);
    expect(limits()).toEqual([]);
    // An account that left since is put away when its return comes due, and nobody told.
    await ctx
      .as(CONSOLE)
      .records("limits")
      .create({
        personId: "0199a000-0000-7000-8000-0000000000ff",
        since: NOW.toISOString(),
        until: null,
        backAt: NOW.toISOString(),
        tell: [MINSU.id],
      });
    after(10);
    await look();
    expect(toWhom(slack)).toEqual([]);
    expect(limits()).toEqual([]);
  });
});

describe("the message of the day", () => {
  it("keeps the lines of whoever chose a day's message, and sends them once at their time", async () => {
    const { hook, slack, ctx } = await ready();
    // 01:00 UTC is 10:00 in Seoul.
    await notify.run(ctx, { cadence: "daily", at: "11:30" });
    await onOwnWork(hook, event("task.created", { taskId: task().id, number: 12 }, BOTH));
    await onOwnWork(
      hook,
      event("task.moved", { taskId: task().id, number: 12, to: "done" }, [told(JIHYE, "moved")]),
    );
    expect(toWhom(slack)).toEqual(["U0JIHYE01", "U0JIHYE01"]);
    expect(ctx.all("waiting").map((record) => record.data.personId)).toEqual([MINSU.id]);
    expect(((await notices.run(ctx, {})) as NoticesView).waiting).toBe(1);
    await day.run(hook);
    expect(toWhom(slack)).toHaveLength(2);
    await notify.run(ctx, { at: "09:00" });
    await day.run(hook);
    expect(toWhom(slack)).toHaveLength(3);
    expect(blocksOf(slack.of("chat.postMessage").at(-1))).toContain("오늘의 알림 1건");
    expect(ctx.all("waiting").every((record) => record.archivedAt !== null)).toBe(true);
    await onOwnWork(
      hook,
      event("task.created", { taskId: task().id, number: 12 }, [told(MINSU, "assigned")]),
    );
    await day.run(hook);
    // Once a day: the next line waits for tomorrow.
    expect(toWhom(slack).filter((who) => who === "U0MINSU01")).toHaveLength(1);
  });

  const WEB = "https://console.example.test/projects/WEB/tasks";

  it("says each thing once with everything that happened to it, what waits on the person first", async () => {
    let at = NOW;
    const titles: Record<number, string> = {
      12: "Ship the page",
      13: "Write the guide",
      14: "Fix the build",
    };
    const { hook, slack, ctx } = await ready({
      now: () => at,
      tasks: (number) => ({ title: titles[number], owner: brief(MINSU), workers: [] }),
    });
    await notify.run(ctx, { cadence: "daily", at: "11:30" });
    const tell = async (kind: string, data: Record<string, unknown>, under: string) => {
      at = new Date(at.getTime() + 60_000);
      await onOwnWork(hook, event(kind, data, [told(MINSU, under)]));
    };
    // Task 12 as an agent works one in a day: given, taken, given again, put up for a look.
    await tell("task.created", { number: 12 }, "assigned");
    await tell("task.moved", { number: 12, from: "ready", to: "in_progress" }, "moved");
    await tell(
      "task.updated",
      { number: 12, fields: ["workers"], workersAdded: [MINSU.id] },
      "assigned",
    );
    await tell("task.moved", { number: 12, from: "in_progress", to: "in_review" }, "moved");
    // Task 13 commented twice and changed between; task 14 put away; a decision raised last.
    await tell("task.commented", { number: 13, excerpt: "First thoughts" }, "commented");
    await tell("task.updated", { number: 13, fields: ["title", "dueOn"] }, "changed");
    await tell("task.commented", { number: 13, excerpt: "Second thoughts" }, "commented");
    await tell("task.archived", { number: 14 }, "archived");
    await tell("decision.raised", { decisionId: DECISION, question: "Ship it?" }, "decision");
    expect(ctx.all("waiting")).toHaveLength(9);
    at = new Date(NOW.getTime() + 2 * 3_600_000); // 12:00 in Seoul
    await day.run(hook);
    const sent = slack.of("chat.postMessage").at(-1);
    expect(sectionsOf(sent)).toEqual([
      "*오늘의 알림 4건*",
      `*내 답을 기다리는 결정* · Park Hana\n<https://console.example.test/decisions/${DECISION}|Ship it?>`,
      `*새로 맡은 작업 · 준비 → 진행 중 → 검토 중* · Park Hana\n<${WEB}/12|WEB-12 Ship the page>`,
      `*보관된 작업* · Park Hana\n<${WEB}/14|WEB-14 Fix the build>`,
      `*제목, 마감일 변경 · 새 댓글 2건* · Park Hana\n<${WEB}/13|WEB-13 Write the guide>\n> First thoughts\n> Second thoughts`,
    ]);
    expect(sent?.params.text).toBe("오늘의 알림 4건");
    expect(ctx.all("waiting").every((record) => record.archivedAt !== null)).toBe(true);
  });

  it("puts a task up for the person's verdict, or back from one, among what waits on them", async () => {
    let at = NOW;
    const titles: Record<number, string> = {
      15: "Review the copy",
      16: "Fix the header",
      17: "Old notes",
    };
    const { hook, slack, ctx } = await ready({
      now: () => at,
      tasks: (number) => ({ title: titles[number], owner: brief(MINSU), workers: [] }),
    });
    await notify.run(ctx, { cadence: "daily", at: "11:30" });
    const tell = async (data: Record<string, unknown>, under: string, kind = "task.moved") => {
      at = new Date(at.getTime() + 60_000);
      await onOwnWork(hook, event(kind, data, [told(MINSU, under)]));
    };
    await tell({ number: 17 }, "archived", "task.archived");
    await tell({ number: 15, from: "in_progress", to: "in_review" }, "review");
    await tell(
      { number: 16, from: "in_review", to: "ready", verdict: "back", excerpt: "Bigger, please" },
      "review",
    );
    at = new Date(NOW.getTime() + 2 * 3_600_000); // 12:00 in Seoul
    await day.run(hook);
    expect(sectionsOf(slack.of("chat.postMessage").at(-1))).toEqual([
      "*오늘의 알림 3건*",
      `*검토에서 돌아온 작업* · Park Hana\n<${WEB}/16|WEB-16 Fix the header>\n> Bigger, please`,
      `*내 검토를 기다리는 작업* · Park Hana\n<${WEB}/15|WEB-15 Review the copy>`,
      `*보관된 작업* · Park Hana\n<${WEB}/17|WEB-17 Old notes>`,
    ]);
  });

  it.each([
    [["ready", "in_progress", "in_review"], "아이디어 → 준비 → 진행 중 → 검토 중"],
    [["ready", "in_progress", "in_review", "done"], "아이디어 → … → 완료"],
  ])(
    "names four states a task went through, and the first and the last of more: %j",
    async (states, said) => {
      let at = NOW;
      const { hook, slack, ctx } = await ready({ now: () => at });
      await notify.run(ctx, { cadence: "daily", at: "11:30" });
      let from = "idea";
      for (const to of states) {
        at = new Date(at.getTime() + 60_000);
        await onOwnWork(
          hook,
          event("task.moved", { number: 12, from, to }, [told(MINSU, "moved")]),
        );
        from = to;
      }
      at = new Date(NOW.getTime() + 2 * 3_600_000);
      await day.run(hook);
      expect(sectionsOf(slack.of("chat.postMessage").at(-1))[1]).toContain(`*${said}* · Park Hana`);
    },
  );

  it("keeps a day's lines for the next run where its message did not go, and sends the others theirs", async () => {
    let at = NOW;
    const { slack, state } = troubled("U0MINSU01");
    const { hook, ctx } = await ready({ slack, now: () => at });
    await notify.run(ctx, { cadence: "daily", at: "11:30" });
    await notify.run(ctx.as(MEMBER_JIHYE), { cadence: "daily", at: "11:30" });
    await onOwnWork(hook, event("task.created", { taskId: task().id, number: 12 }, BOTH));
    at = new Date(NOW.getTime() + 2 * 3_600_000);
    await day.run(hook);
    const channels = () => slack.of("chat.postMessage").map((call) => call.params.channel);
    expect(channels()).toEqual(["D0U0JIHYE01"]);
    expect(live(ctx, "waiting").map((record) => record.data.personId)).toEqual([MINSU.id]);
    state.failing = false;
    at = new Date(at.getTime() + 5 * 60_000);
    await day.run(hook);
    expect(channels()).toEqual(["D0U0JIHYE01", "D0U0MINSU01"]);
    expect(live(ctx, "waiting")).toHaveLength(0);
  });

  it("counts what is past twenty things, and cuts no thing short", async () => {
    let at = NOW;
    const { hook, slack, ctx } = await ready({
      now: () => at,
      tasks: () => ({ title: "긴 제목 ".repeat(60), owner: brief(MINSU), workers: [] }),
    });
    await notify.run(ctx, { cadence: "daily", at: "11:30" });
    for (let number = 1; number <= 23; number += 1) {
      at = new Date(at.getTime() + 1000);
      await onOwnWork(
        hook,
        event("task.commented", { number, excerpt: "가".repeat(300) }, [told(MINSU, "commented")]),
      );
    }
    at = new Date(NOW.getTime() + 2 * 3_600_000);
    await day.run(hook);
    const sent = slack.of("chat.postMessage").at(-1);
    const sections = sectionsOf(sent);
    expect(sections).toHaveLength(21);
    expect(sections[0]).toBe("*오늘의 알림 23건*");
    // Each thing whole, its link closed and its quote ended, far inside what Slack takes of a block.
    for (const text of sections.slice(1)) {
      expect(text.length).toBeLessThan(1000);
      expect(text).toMatch(/^\*새 댓글\* · Park Hana\n<https:[^|>]+\|WEB-\d+ [^>]+…>\n> 가+…$/);
    }
    expect(blocksOf(sent)).toContain("나머지 3건은 콘솔에서 보세요.");
    expect(ctx.all("waiting").every((record) => record.archivedAt !== null)).toBe(true);
  });

  it("keeps a line whose title and comment are all characters of two units, as an emoji is", async () => {
    let at = NOW;
    const rocket = String.fromCodePoint(0x1f680);
    const party = String.fromCodePoint(0x1f389);
    const { hook, slack, ctx } = await ready({
      now: () => at,
      tasks: () => ({ title: rocket.repeat(400), owner: brief(MINSU), workers: [] }),
    });
    await notify.run(ctx, { cadence: "daily", at: "11:30" });
    await onOwnWork(
      hook,
      event("task.commented", { number: 12, excerpt: party.repeat(400) }, [
        told(MINSU, "commented"),
      ]),
    );
    // Held to a count of characters, which a record's schema counts in units, two to each of these.
    expect(ctx.all("waiting")).toHaveLength(1);
    at = new Date(NOW.getTime() + 2 * 3_600_000);
    await day.run(hook);
    const said = sectionsOf(slack.of("chat.postMessage").at(-1))[1] ?? "";
    expect(said.startsWith(`*새 댓글* · Park Hana\n<${WEB}/12|WEB-12 ${rocket}`)).toBe(true);
    expect(said.endsWith(`${party}…`)).toBe(true);
  });

  it("sends a line kept by the version before, which has its sentence alone, as it was said", async () => {
    let at = NOW;
    const { hook, slack, ctx } = await ready({ now: () => at });
    await notify.run(ctx, { cadence: "daily", at: "11:30" });
    await ctx.records("waiting").create(
      {
        personId: MINSU.id,
        kind: "moved",
        text: "Park Hana moved WEB-12 Ship the <page> to Done.",
        url: `${WEB}/12`,
        at: NOW.toISOString(),
      },
      { owner: MINSU.id },
    );
    await onOwnWork(hook, event("task.created", { number: 12 }, [told(MINSU, "assigned")]));
    at = new Date(NOW.getTime() + 2 * 3_600_000);
    await day.run(hook);
    expect(sectionsOf(slack.of("chat.postMessage").at(-1))).toEqual([
      "*오늘의 알림 2건*",
      `*새로 맡은 작업* · Park Hana\n<${WEB}/12|WEB-12 Ship the &lt;!channel&gt; page>`,
      `Park Hana moved WEB-12 Ship the &lt;page&gt; to Done. (<${WEB}/12|콘솔에서 열기>)`,
    ]);
  });

  it("runs every five minutes, the least a job may, sends at the first run past the minute, and writes nothing before", async () => {
    expect(day.every).toBe("PT5M");
    let at = NOW;
    const minutes = (count: number) => new Date(NOW.getTime() + count * 60_000);
    const { hook, slack, ctx } = await ready({ now: () => at });
    // Chosen at 10:00 in Seoul for 11:30.
    await notify.run(ctx, { cadence: "daily", at: "11:30" });
    await onOwnWork(hook, event("task.created", { number: 12 }, [told(MINSU, "assigned")]));
    const kept = () => JSON.stringify([ctx.all("preferences"), ctx.all("waiting")]);
    const before = kept();
    const calls = slack.calls.length;
    at = minutes(89); // 11:29
    await day.run(hook);
    expect(slack.calls).toHaveLength(calls);
    expect(kept()).toBe(before);
    at = minutes(91); // 11:31
    await day.run(hook);
    expect(toWhom(slack).at(-1)).toBe("U0MINSU01");
    expect(ctx.all("preferences")[0]?.data.sentOn).toBe("2026-11-09");
  });
});

describe("the day due", () => {
  it("is today once its time has come in the zone, else yesterday", () => {
    // 01:00 UTC is 10:00 in Seoul.
    expect(dueDay(NOW, "Asia/Seoul", "09:00")).toBe("2026-11-09");
    expect(dueDay(NOW, "Asia/Seoul", "23:45")).toBe("2026-11-08");
    expect(dueDay(NOW, "UTC", "00:30")).toBe("2026-11-09");
    // A zone the runtime does not know is read as UTC.
    expect(dueDay(NOW, "Nowhere/Else", "02:00")).toBe("2026-11-08");
  });

  it("sends a time later than the job's last run of the day early the next, and counts a day with nothing waiting", async () => {
    let at = NOW;
    const hours = (count: number) => new Date(NOW.getTime() + count * 3_600_000);
    const { hook, slack, ctx } = await ready({ now: () => at });
    const toMinsu = () => toWhom(slack).filter((who) => who === "U0MINSU01").length;
    // Chosen at 10:00 in Seoul for 23:45: today's time has not come, and no run of the job is at it.
    await notify.run(ctx, { cadence: "daily", at: "23:45" });
    await onOwnWork(
      hook,
      event("task.created", { taskId: task().id, number: 12 }, [told(MINSU, "assigned")]),
    );
    at = hours(13.5); // 23:30
    await day.run(hook);
    expect(toMinsu()).toBe(0);
    at = hours(14.25); // 00:15 the next day: yesterday's 23:45 has come
    await day.run(hook);
    expect(toMinsu()).toBe(1);
    // That evening nothing waits, and the day counts as sent all the same.
    at = hours(38.25); // 00:15 the day after
    await day.run(hook);
    expect(ctx.all("preferences")[0]?.data.sentOn).toBe("2026-11-10");
    // So a line kept the next afternoon waits for that night's time.
    at = hours(44); // 15:00
    await onOwnWork(
      hook,
      event("task.created", { taskId: task().id, number: 12 }, [told(MINSU, "assigned")]),
    );
    await day.run(hook);
    expect(toMinsu()).toBe(1);
    at = hours(62.25); // 00:15 the day after
    await day.run(hook);
    expect(toMinsu()).toBe(2);
  });
});

describe("a delivery tried again", () => {
  it("tells nobody twice where telling someone failed after another was told", async () => {
    const { slack, state } = troubled("U0MINSU01");
    const { ctx, hook } = await ready({ slack });
    const once = event("task.created", { taskId: task().id, number: 12 }, BOTH);
    await expect(onOwnWork(hook, once)).rejects.toBeDefined();
    const failed = ctx.all("deliveries")[0]?.data as { outcome: string; told: string[] };
    expect(failed.outcome).toBe("failed");
    expect(failed.told).toEqual([`${JIHYE.id}:assigned`]);
    state.failing = false;
    await onOwnWork(hook, { ...once, attempt: 2 });
    // Jihye was told on the first try alone; Minsu on the second.
    expect(slack.of("chat.postMessage").map((call) => call.params.channel)).toEqual([
      "D0U0JIHYE01",
      "D0U0MINSU01",
    ]);
    expect(ctx.all("deliveries")[0]?.data).toMatchObject({ outcome: "sent", note: "told:2" });
  });

  it.each([
    [
      "the console ends the call",
      () => {
        throw new PluginRefusal("plugin.timeout", "the call took over ten seconds");
      },
      { code: "plugin.timeout" },
      "console:plugin.timeout",
    ],
    [
      "Slack asks to wait",
      () => ({ status: 429, headers: { "retry-after": "7" }, body: {} }),
      { code: "rate_limited", data: { retryAfterMs: 7000 } },
      "rate_limited",
    ],
    [
      "Slack refuses",
      () => ({ ok: false, error: "invalid_auth" }),
      { code: "invalid_auth" },
      "slack:invalid_auth",
    ],
  ])(
    "hands the console the failure, says it on the line and tells nobody twice, where %s",
    async (_when, fails, error, note) => {
      let failing = true;
      const slack = fakeSlack({
        "conversations.open": (params) => ({ ok: true, channel: { id: `D0${params.users}` } }),
        "chat.postMessage": (params) =>
          failing && params.channel === "D0U0MINSU01"
            ? fails()
            : { ok: true, channel: params.channel, ts: "1794186999.000100" },
      });
      const { ctx, hook } = await ready({ slack });
      const once = event("task.created", { taskId: task().id, number: 12 }, BOTH);
      await expect(onOwnWork(hook, once)).rejects.toMatchObject(error);
      expect(ctx.all("deliveries")[0]?.data).toMatchObject({
        outcome: "failed",
        note,
        told: [`${JIHYE.id}:assigned`],
      });
      failing = false;
      slack.calls.length = 0;
      await onOwnWork(hook, { ...once, attempt: 2 });
      expect(slack.of("chat.postMessage").map((call) => call.params.channel)).toEqual([
        "D0U0MINSU01",
      ]);
      expect(ctx.all("deliveries")).toHaveLength(1);
      expect(ctx.all("deliveries")[0]?.data).toMatchObject({ outcome: "sent", note: "told:2" });
    },
  );

  it("tells none of a hundred twice where the last of them failed", async () => {
    const people = Array.from({ length: 100 }, (_, at) => ({
      ...HANA,
      id: `0199a000-0000-7000-8000-000000001${String(at).padStart(3, "0")}`,
      login: `member${at}`,
    }));
    const { slack, state } = troubled("U0MEMBER99");
    const { ctx, hook } = await ready({ slack, people });
    for (const [at, person] of people.entries()) {
      await linked(ctx, person, `U0MEMBER${at}`);
    }
    const once = event(
      "task.archived",
      { number: 12 },
      people.map((person) => told(person, "archived")),
    );
    await expect(onOwnWork(hook, once)).rejects.toBeDefined();
    expect(slack.of("chat.postMessage")).toHaveLength(99);
    state.failing = false;
    await onOwnWork(hook, { ...once, attempt: 2 });
    expect(slack.of("chat.postMessage")).toHaveLength(100);
  });
});

describe("a comment that names its reader", () => {
  const COMMENT = "0199c000-0000-7000-8000-0000000000c1";

  it("sends it on to whom the console told under it, the words quoted, whatever they are to the task", async () => {
    const { hook, slack } = await ready({
      comment: () => ({
        id: COMMENT,
        body: "@minsu can you look at the second step?\n\nIt fails.",
      }),
    });
    await onOwnWork(
      hook,
      event(
        "task.commented",
        {
          taskId: task().id,
          number: 12,
          commentId: COMMENT,
          excerpt: "@minsu can you look at the second step?",
          mentioned: [MINSU.id],
        },
        [told(MINSU, "mentioned"), told(JIHYE, "commented")],
      ),
    );
    const sent = slack.of("chat.postMessage");
    const toMinsu = sent[toWhom(slack).indexOf("U0MINSU01")];
    const toJihye = sent[toWhom(slack).indexOf("U0JIHYE01")];
    expect(sectionsOf(toMinsu)[0]).toBe(
      "*나를 부른 댓글* · Park Hana\n<https://console.example.test/projects/WEB/tasks/12|WEB-12 Ship the &lt;!channel&gt; page>",
    );
    // The comment read whole stands under the line, as a comment's does.
    expect(blocksOf(toMinsu)).toContain("@minsu can you look at the second step?");
    expect(blocksOf(toMinsu)).toContain("It fails.");
    // The button turns off the kind the console told under, and no other.
    expect(textsOf(toMinsu).at(-1)).toBe("mentioned");
    expect(toMinsu?.params.text).toBe(
      "나를 부른 댓글 · Park Hana: WEB-12 Ship the &lt;!channel&gt; page — @minsu can you look at the second step?",
    );
    // Whoever is told of the same comment as theirs reads it as a comment.
    expect(sectionsOf(toJihye)[0]).toContain("*New comment* · Park Hana");
    expect(textsOf(toJihye).at(-1)).toBe("commented");
  });

  it("tags whoever its words name where they have an account in the message's workspace, and leaves the rest as written", async () => {
    const body = "@minsu, ask @Lee  Jihye or @hana. `@minsu` is code, and @minsu again";
    const mentions = [
      {
        id: MINSU.id,
        login: "minsu",
        name: "Kim Minsu",
        handle: null,
        as: "minsu",
        at: [0, body.lastIndexOf("@minsu")],
      },
      {
        id: JIHYE.id,
        login: "jihye",
        name: "Lee Jihye",
        handle: null,
        as: "Lee Jihye",
        at: [body.indexOf("@Lee")],
      },
      {
        id: HANA.id,
        login: "hana",
        name: "Park Hana",
        handle: null,
        as: "hana",
        at: [body.indexOf("@hana")],
      },
    ];
    const { hook, slack } = await ready({ comment: () => ({ id: COMMENT, body, mentions }) });
    const named = event(
      "task.commented",
      { taskId: task().id, number: 12, commentId: COMMENT, excerpt: body },
      [told(MINSU, "mentioned")],
    );
    await onOwnWork(hook, named);
    const call = slack.of("chat.postMessage")[0];
    expect(textsOf(call)[1]).toBe(
      "<@U0MINSU01>, ask <@U0JIHYE01> or @hana. `@minsu` is code, and <@U0MINSU01> again",
    );
    // A notification says who, and never a tag's markup.
    expect(call?.params.text).toContain("@minsu, ask @Lee Jihye");
    expect(call?.params.text).not.toContain("<@");
  });

  it.each<[string, unknown]>([
    ["no list", "everyone"],
    ["a place that is not where its words are", [{ id: MINSU.id, as: "minsu", at: [3] }]],
    ["words that are not there", [{ id: MINSU.id, as: "min.u", at: [0] }]],
    ["an id that is none", [{ id: "<!channel>", as: "minsu", at: [0] }]],
    ["a place past its end", [{ id: MINSU.id, as: "minsu", at: [9_000] }]],
    ["a place that is no number", [{ id: MINSU.id, as: "minsu", at: ["0"] }]],
  ])("says a comment as it was written where whom it names is %s", async (_what, mentions) => {
    const { hook, slack } = await ready({
      comment: () => ({ id: COMMENT, body: "@minsu look", mentions }),
    });
    await onOwnWork(
      hook,
      event("task.commented", { taskId: task().id, number: 12, commentId: COMMENT }, [
        told(MINSU, "mentioned"),
      ]),
    );
    expect(textsOf(slack.of("chat.postMessage")[0])[1]).toBe("@minsu look");
  });

  it("says the words of a verdict that name someone the same way", async () => {
    const { hook, slack } = await ready({
      comment: () => ({ id: COMMENT, body: "Passed. @jihye please announce it." }),
    });
    await onOwnWork(
      hook,
      event(
        "task.moved",
        {
          taskId: task().id,
          number: 12,
          from: "in_review",
          to: "done",
          commentId: COMMENT,
          excerpt: "Passed. @jihye please announce it.",
        },
        [told(JIHYE, "mentioned")],
      ),
    );
    const message = slack.of("chat.postMessage")[0];
    expect(sectionsOf(message)[0]).toContain("*A comment names you* · Park Hana");
    expect(blocksOf(message)).toContain("Passed. @jihye please announce it.");
  });

  it("is kept out of Slack by its own choice alone, and counted in the day's message", async () => {
    let at = NOW;
    const { hook, slack, ctx } = await ready({ now: () => at });
    const named = (excerpt: string) =>
      event("task.commented", { taskId: task().id, number: 12, excerpt }, [
        told(MINSU, "mentioned"),
      ]);
    await notify.run(ctx, { off: ["commented"] });
    await onOwnWork(hook, named("@minsu one"));
    expect(toWhom(slack)).toEqual(["U0MINSU01"]);
    await notify.run(ctx, { off: ["mentioned"] });
    await onOwnWork(hook, named("@minsu two"));
    expect(toWhom(slack)).toHaveLength(1);
    await notify.run(ctx, { on: ["mentioned"], cadence: "daily", at: "11:30" });
    await onOwnWork(hook, named("@minsu three"));
    await onOwnWork(hook, named("@minsu four"));
    at = new Date(NOW.getTime() + 2 * 3_600_000);
    await day.run(hook);
    expect(sectionsOf(slack.of("chat.postMessage").at(-1))[1]).toBe(
      "*나를 부른 댓글 2건* · Park Hana\n<https://console.example.test/projects/WEB/tasks/12|WEB-12 Ship the &lt;!channel&gt; page>\n> @minsu three\n> @minsu four",
    );
  });
});

describe("a kind the messenger has no words for", () => {
  it.each([
    ["task.commented", { excerpt: "Hi" }, "*New comment* · Park Hana", "commented"],
    ["task.moved", { from: "ready", to: "done" }, "*Ready → Done* · Park Hana", "moved"],
    ["task.updated", { fields: ["title"] }, "*Changed: the title* · Park Hana", "changed"],
    ["task.archived", {}, "*Put away* · Park Hana", "archived"],
  ])("sends a %s on as what happened, turned off as that", async (kind, data, says, turnsOff) => {
    const { hook, slack } = await ready();
    await onOwnWork(
      hook,
      event(kind, { taskId: task().id, number: 12, ...data }, [told(JIHYE, "watched")]),
    );
    const message = slack.of("chat.postMessage")[0];
    expect(sectionsOf(message)[0]).toContain(says);
    expect(textsOf(message).at(-1)).toBe(turnsOff);
  });

  it.each([
    ["task.created", { number: 12 }],
    ["run.ended", { number: 12, reason: "unheard" }],
    ["decision.raised", { decisionId: DECISION, question: "Ship it?" }],
    ["decision.answered", { decisionId: DECISION, question: "Ship it?", option: "Yes" }],
    ["agent.state_changed", { login: "bot-runner", state: "stopped" }],
  ])(
    "sends a %s on to nobody: what it says is what its reader is to the thing",
    async (kind, data) => {
      const { hook, slack } = await ready();
      await onOwnWork(hook, event(kind, data, [told(JIHYE, "watched")]));
      expect(slack.calls).toHaveLength(0);
    },
  );
});

describe("what a plugin has to say to members", () => {
  const notified = (
    notice: unknown,
    whom: readonly Told[],
    plugin: string | null = "hr",
  ): PluginHookEvent =>
    consoleEvent(
      "plugin.notified",
      { actor: null, agent: null, key: plugin, notice, members: whom.length, told: whom },
      { plugin },
    );
  const LINK = {
    key: "link",
    name: { en: "Link your account", ko: "계정을 연결하세요" },
    page: "account",
    command: "link",
  };

  it("sends it on to whom the console told of it, named in their language, with its page", async () => {
    const { hook, slack, ctx } = await ready();
    await onOwnWork(hook, notified(LINK, [told(MINSU, "plugin"), told(JIHYE, "plugin")]));
    const sent = slack.of("chat.postMessage");
    const toMinsu = sent[toWhom(slack).indexOf("U0MINSU01")];
    const toJihye = sent[toWhom(slack).indexOf("U0JIHYE01")];
    expect(sectionsOf(toMinsu)[0]).toBe(
      "*플러그인 hr의 알림*\n<https://console.example.test/plugins/hr/account|계정을 연결하세요>",
    );
    expect(sectionsOf(toJihye)[0]).toBe(
      "*From the plugin hr*\n<https://console.example.test/plugins/hr/account|Link your account>",
    );
    expect(toJihye?.params.text).toBe("From the plugin hr: Link your account");
    expect(textsOf(toMinsu).at(-1)).toBe("plugin");
    expect(ctx.all("deliveries")[0]?.data).toMatchObject({
      kind: "console:plugin.notified",
      outcome: "sent",
      note: "told:2",
    });
  });

  it("leads to the front page for one that is only read, and names it in English or as it has it where the reader's language is not there", async () => {
    const { hook, slack } = await ready();
    await onOwnWork(
      hook,
      notified({ key: "moved", name: { en: "The office moved" } }, [told(MINSU, "plugin")]),
    );
    await onOwnWork(
      hook,
      notified({ key: "moved", name: { ja: "引っ越しました" } }, [told(MINSU, "plugin")]),
    );
    const [first, second] = slack.of("chat.postMessage").map((call) => sectionsOf(call)[0]);
    expect(first).toBe("*플러그인 hr의 알림*\n<https://console.example.test/|The office moved>");
    expect(second).toBe("*플러그인 hr의 알림*\n<https://console.example.test/|引っ越しました>");
  });

  it("tells nobody the console did not tell under it, nor whom it woke itself, and keeps out what is turned off", async () => {
    const { hook, slack, ctx } = await ready();
    await notify.run(ctx, { off: ["plugin"] });
    await onOwnWork(
      hook,
      notified(LINK, [
        told(MINSU, "plugin"),
        told(JIHYE, "plugin", { woken: true }),
        told(HANA, "plugin"),
      ]),
    );
    // A kind that is none of a notice's says nothing of one.
    await onOwnWork(hook, notified(LINK, [told(JIHYE, "commented")]));
    expect(slack.calls).toHaveLength(0);
  });

  it("keeps it for the day's message in the reader's language", async () => {
    let at = NOW;
    const { hook, slack, ctx } = await ready({ now: () => at });
    await notify.run(ctx, { cadence: "daily", at: "11:30" });
    await onOwnWork(hook, notified(LINK, [told(MINSU, "plugin")]));
    expect(ctx.all("waiting")[0]?.data).toMatchObject({
      kind: "plugin",
      text: "플러그인 hr의 알림: 계정을 연결하세요",
      what: { title: "계정을 연결하세요", from: "hr" },
    });
    at = new Date(NOW.getTime() + 2 * 3_600_000);
    await day.run(hook);
    expect(sectionsOf(slack.of("chat.postMessage").at(-1))[1]).toBe(
      "*플러그인 hr의 알림*\n<https://console.example.test/plugins/hr/account|계정을 연결하세요>",
    );
  });

  it.each([
    ["no notice", undefined, "hr"],
    ["a notice that is no object", "link", "hr"],
    ["a notice without a name", { key: "link" }, "hr"],
    ["a name that is no word", { key: "link", name: { en: 5 } }, "hr"],
    ["a name of nothing", { key: "link", name: { en: "  " } }, "hr"],
    ["a name longer than any", { key: "link", name: { en: "x".repeat(1001) } }, "hr"],
    ["no plugin", LINK, null],
    ["a plugin whose key is an address", LINK, "hr/../../settings"],
  ])("reads the notice as data: %s tells nobody", async (_case, notice, plugin) => {
    const { hook, slack } = await ready();
    await onOwnWork(hook, notified(notice, [told(JIHYE, "plugin")], plugin));
    expect(slack.calls).toHaveLength(0);
  });

  it("puts in an address nothing but a key: a page that is none leads to the front page, and a name is never markup", async () => {
    const { hook, slack } = await ready();
    await onOwnWork(
      hook,
      notified(
        { key: "link", name: { en: "<!channel> look" }, page: "../../settings?x=<@U0EVERYONE>" },
        [told(JIHYE, "plugin")],
      ),
    );
    expect(sectionsOf(slack.of("chat.postMessage")[0])[0]).toBe(
      "*From the plugin hr*\n<https://console.example.test/|&lt;!channel&gt; look>",
    );
  });
});

describe("how who is in is checked", () => {
  const directory = (
    data: Record<string, unknown>,
    whom: readonly Told[],
    actor: FakePerson | null = null,
  ): PluginHookEvent =>
    consoleEvent("workspace.directory_changed", {
      actor: actor === null ? null : brief(actor),
      agent: null,
      told: whom,
      ...data,
    });
  const SETTINGS = "https://console.example.test/settings";

  it.each([
    [
      { host: "gh", directory: "failing", detail: "unreachable" },
      `*Who is in is not checked: not read for hours*\n<${SETTINGS}|The organization at GitHub>\nWhoever left it since is still in. The workspace's settings say why it is not read.`,
    ],
    [
      { host: "google", directory: "failing", detail: "revoked" },
      `*Who is in is not checked: the grant to read it was taken back*\n<${SETTINGS}|The Google Workspace directory>\nWhoever left it since is still in. Connect it again on the workspace's settings.`,
    ],
    [
      { host: "google", directory: "unconnected" },
      `*Who is in is checked at sign-in alone: not connected*\n<${SETTINGS}|The Google Workspace directory>\nWhoever leaves the Workspace is still in until they sign in. Connect it on the workspace's settings.`,
    ],
    [
      { host: "gh", directory: "read" },
      `*Read again: who is in is checked*\n<${SETTINGS}|The organization at GitHub>`,
    ],
    // What a later console says of a directory, and of one, is said plainly.
    [
      { host: "okta", directory: "paused" },
      `*The check of who is in changed*\n<${SETTINGS}|The directory of who is in>`,
    ],
  ])("sends an administrator how it stands: %o", async (data, says) => {
    const { hook, slack } = await ready();
    await onOwnWork(hook, directory(data, [told(JIHYE, "workspace")]));
    const message = slack.of("chat.postMessage")[0];
    expect(sectionsOf(message)[0]).toBe(says);
    expect(textsOf(message).at(-1)).toBe("workspace");
  });

  it("says it in the reader's language, with whoever connected it", async () => {
    const { hook, slack } = await ready();
    await onOwnWork(
      hook,
      directory({ host: "google", directory: "connected" }, [told(MINSU, "workspace")], HANA),
    );
    expect(sectionsOf(slack.of("chat.postMessage")[0])[0]).toBe(
      `*연결됨: 구성원을 확인합니다* · Park Hana\n<${SETTINGS}|Google Workspace 디렉터리>`,
    );
  });

  it("tells nobody the console did not tell under it, and nothing of an event that says no state", async () => {
    const { hook, slack } = await ready();
    await onOwnWork(
      hook,
      directory({ host: "gh", directory: "failing" }, [
        told(JIHYE, "workspace", { woken: true }),
        told(MINSU, "agent"),
      ]),
    );
    for (const state of [undefined, 5, "", { $ne: "" }]) {
      await onOwnWork(
        hook,
        directory({ host: "gh", directory: state }, [told(JIHYE, "workspace")]),
      );
    }
    expect(slack.calls).toHaveLength(0);
  });

  it("stands with what is wrong in the day's message, each directory a thing of its own", async () => {
    let at = NOW;
    const { hook, slack, ctx } = await ready({ now: () => at });
    await notify.run(ctx, { cadence: "daily", at: "11:30" });
    await onOwnWork(
      hook,
      event("task.archived", { taskId: task().id, number: 12 }, [told(MINSU, "archived")]),
    );
    await onOwnWork(
      hook,
      directory({ host: "gh", directory: "failing" }, [told(MINSU, "workspace")]),
    );
    await onOwnWork(
      hook,
      directory({ host: "google", directory: "unconnected" }, [told(MINSU, "workspace")]),
    );
    await onOwnWork(hook, directory({ host: "gh", directory: "read" }, [told(MINSU, "workspace")]));
    at = new Date(NOW.getTime() + 2 * 3_600_000);
    await day.run(hook);
    const sections = sectionsOf(slack.of("chat.postMessage").at(-1));
    expect(sections[0]).toBe("*오늘의 알림 3건*");
    // The organization's, read again since, says how it stands now, and nothing to do.
    expect(sections.slice(1, 3).sort()).toEqual(
      [
        `*다시 읽음: 구성원을 확인합니다*\n<${SETTINGS}|GitHub 조직>`,
        `*구성원을 로그인할 때만 확인: 연결되지 않음*\n<${SETTINGS}|Google Workspace 디렉터리>\nWorkspace에서 나간 사람이 다음 로그인 전까지 콘솔에 남습니다. 워크스페이스 설정에서 연결하세요.`,
      ].sort(),
    );
    expect(sections[3]).toContain("*보관된 작업*");
  });

  it("answers whether the caller administers, by which the page shows the choice of it", async () => {
    const admin = await ready();
    const view = (await notices.run(
      admin.ctx.as(calling({ ...MINSU, role: "admin" }, ["member"])),
      {},
    )) as NoticesView;
    expect(view.administrator).toBe(true);
    // A member is answered that they do not, and the page leaves the choice out.
    const member = (await notices.run(admin.ctx.as(MEMBER_MINSU), {})) as NoticesView;
    expect(member.administrator).toBe(false);
  });
});

describe("the kinds", () => {
  it("are the console's own, each by its name and in its order", () => {
    // What the console tells a member under is what they choose by here: a kind it adds is one
    // the messenger has no words for until this list has it.
    expect([...NOTICE_KINDS]).toEqual([...NOTIFICATION_KINDS]);
    // The two events of no project that members are told of are heard, as the boards' are.
    expect(OWN_WORK_EVENTS).toEqual(
      expect.arrayContaining(["plugin.notified", "workspace.directory_changed"]),
    );
  });

  it("stand in one group of the page each, with the tasks a member turned on", () => {
    // Saving the page names every choice on or off, so one that stood in no group would be turned
    // off by it, and one that stood in two would be both.
    const grouped = Object.values(NOTICE_GROUPS).flat();
    expect([...grouped].sort()).toEqual([...NOTICE_CHOICES].sort());
  });
});

/**
 * What a person who chose nothing in the console is told of (the console's ADR-0215): their agent accounts,
 * the decisions addressed to them, the tasks up for their verdict or back from one, a comment
 * that names them, what a plugin has to say to them and, an administrator, the check of who is in.
 */
const PERSON_KINDS = {
  assigned: false,
  ready: false,
  review: true,
  moved: false,
  changed: false,
  mentioned: true,
  commented: false,
  archived: false,
  decision: true,
  answered: false,
  agent: true,
  plugin: true,
  workspace: true,
};

describe("notify and notices", () => {
  it("answers everything the console tells to whoever never chose, and what they keep out of Slack since", async () => {
    const { ctx } = await ready();
    const before = (await notices.run(ctx, {})) as NoticesView;
    expect(before).toMatchObject({
      chosen: false,
      cadence: "now",
      at: "09:00",
      timeZone: "Asia/Seoul",
      accounts: [{ teamId: TEAM, teamName: "Acme" }],
    });
    // The console's kinds by its own names, and the tasks turned on beside them: all sent on.
    expect(before.kinds).toEqual({
      assigned: true,
      ready: true,
      review: true,
      moved: true,
      changed: true,
      mentioned: true,
      commented: true,
      archived: true,
      decision: true,
      answered: true,
      agent: true,
      plugin: true,
      workspace: true,
      followed: true,
    });
    // The group of what the console tells an administrator alone is shown to one, and Minsu is none.
    expect(before.administrator).toBe(false);
    const said = await notify.run(ctx, { off: ["followed", "moved"] });
    // The answer reads back what is kept out, for an agent that chose it.
    expect(said.text).toBe(
      "콘솔이 알려 주는 것을 그때그때 Slack으로 보냅니다. 보내지 않는 것: 상태 변경, 직접 활성화한 작업.",
    );
    const after = (await notices.run(ctx, {})) as NoticesView;
    expect(after).toMatchObject({ chosen: true, kinds: { moved: false, followed: false } });
    expect(after.kinds.commented).toBe(true);
    // The record keeps what is off and nothing of who is told, which is the console's.
    expect(ctx.all("preferences")[0]?.data).toEqual({
      personId: MINSU.id,
      off: ["moved", "followed"],
      cadence: "now",
      at: "09:00",
      sentOn: null,
      // Which messenger, where they have an account in two: never chosen.
      to: null,
    });
    await notify.run(ctx, { on: ["moved"] });
    expect(((await notices.run(ctx, {})) as NoticesView).kinds).toMatchObject({
      moved: true,
      followed: false,
    });
    const reset = await notify.run(ctx, { reset: true });
    expect(reset.text).toContain("보내지 않는 것: 없음.");
    expect(((await notices.run(ctx, {})) as NoticesView).kinds.followed).toBe(true);
  });

  it("says what is off in the console, where nothing of it comes, and keeps the choice made here", async () => {
    const { ctx } = await ready({
      settings: async () => ({
        kinds: { ...PERSON_KINDS, commented: true },
        defaults: PERSON_KINDS,
        projectsOff: [{ key: "web", name: "Web" }],
        ownAgents: false,
      }),
    });
    const before = (await notices.run(ctx, {})) as NoticesView;
    expect(before.console).toEqual({
      kinds: { ...PERSON_KINDS, commented: true },
      projectsOff: [{ key: "web", name: "Web" }],
      ownAgents: false,
    });
    // What is chosen here stands whatever the console's says, for when it is on there again.
    expect(before.kinds.moved).toBe(true);
    expect(before.agentAccount).toBe(false);
    const off = await notify.run(ctx, { off: ["moved"] });
    expect(off.text).not.toContain("비활성화되어 있어");
    // Turned on here, a kind that is off there comes no more than before: the answer says so.
    const on = await notify.run(ctx, { on: ["moved", "commented", "followed"] });
    expect(on.text).toContain(
      "콘솔에서 비활성화되어 있어 오지 않는 것: 상태 변경. 콘솔 알림 설정이나 console notify로 활성화하세요.",
    );
    expect((on.data as NoticesView).kinds).toMatchObject({ moved: true, commented: true });
    expect(ctx.all("preferences")[0]?.data.off).toEqual([]);
  });

  it("answers as it did where the console does not say what is off there", async () => {
    for (const settings of [
      undefined,
      async () => {
        throw Object.assign(new Error("down"), { code: "plugin.unavailable" });
      },
    ]) {
      const { ctx } = await ready(settings === undefined ? {} : { settings });
      const view = (await notices.run(ctx, {})) as NoticesView;
      expect(view.console).toBe(null);
      expect(view.kinds.moved).toBe(true);
      const on = await notify.run(ctx, { on: ["moved"] });
      expect(on.text).not.toContain("비활성화되어 있어");
    }
  });

  it("tells an agent account that nothing is sent to it, the console waking it itself", async () => {
    const { ctx } = await ready({
      people: [{ ...MINSU, kind: "agent" }, JIHYE],
      settings: async () => ({
        kinds: PERSON_KINDS,
        defaults: PERSON_KINDS,
        projectsOff: [],
        ownAgents: false,
      }),
    });
    expect(((await notices.run(ctx, {})) as NoticesView).agentAccount).toBe(true);
    const said = await notify.run(ctx, { on: ["moved"] });
    expect(said.text).toContain("에이전트 계정에는 메신저로 보내지 않습니다.");
  });

  it("refuses a time that is none, a kind both on and off, the console itself, and whoever holds no role", async () => {
    const { ctx } = await ready();
    for (const at of ["9:00", "24:00", "09:60", "nine"]) {
      await expect(notify.run(ctx, { at })).rejects.toMatchObject({ code: "at" });
    }
    await expect(notify.run(ctx, { on: ["moved"], off: ["moved"] })).rejects.toMatchObject({
      code: "both",
    });
    await expect(notify.run(ctx.as(CONSOLE), {})).rejects.toMatchObject({ code: "no_person" });
    await expect(notices.run(ctx.as(STRANGER), {})).rejects.toMatchObject({ code: "forbidden" });
  });

  it("says which workspace a project is told in, to a member and never to the console itself", async () => {
    const { ctx } = await ready();
    const project = { id: PROJECT.id, key: PROJECT.key, name: "Web" };
    const view = (await projectNotices.run(ctx, { key: project })) as ProjectNoticesView;
    expect(view).toEqual({
      project,
      workspace: { teamId: TEAM, teamName: "Acme", default: true },
    });
    await expect(projectNotices.run(ctx.as(CONSOLE), { key: project })).rejects.toMatchObject({
      code: "no_person",
    });
  });
});

describe("a choice kept before data version 4", () => {
  /** A collection as it is kept, whatever shape its records had. */
  const loose = (name: string) => defineCollection(name, { schema: z.looseObject({}) });
  /** What 0.6 kept of Minsu: every kind on or off, a project turned off, their own agents counted. */
  const before = {
    personId: MINSU.id,
    kinds: {
      assigned: true,
      moved: false,
      changed: false,
      commented: true,
      archived: false,
      decisions: false,
      agents: true,
    },
    mutedProjects: [PROJECT.id],
    cadence: "daily",
    at: "08:30",
    ownAgents: true,
    sentOn: "2026-11-08",
  };

  it("is read as it stands: what they turned off stays off, and the rest follows the console", async () => {
    const { ctx, hook, slack } = await ready();
    await ctx.records(loose("preferences")).create(before, { owner: MINSU.id });
    const view = (await notices.run(ctx, {})) as NoticesView;
    // Moves and decisions they turned off themselves; changes and tasks put away were off for
    // whoever never chose, and are no choice of theirs.
    expect(view).toMatchObject({ chosen: true, cadence: "daily", at: "08:30" });
    expect(view.kinds).toMatchObject({
      moved: false,
      decision: false,
      changed: true,
      archived: true,
      ready: true,
      agent: true,
      followed: true,
    });
    await onOwnWork(hook, event("task.moved", { number: 12, to: "done" }, [told(MINSU, "moved")]));
    expect(ctx.all("waiting")).toHaveLength(0);
    // A choice made since brings the record to the shape of now, what was off still off.
    await notify.run(ctx, { cadence: "now" });
    expect(ctx.all("preferences")[0]?.data).toEqual({
      personId: MINSU.id,
      off: ["moved", "decision"],
      cadence: "now",
      at: "08:30",
      sentOn: "2026-11-08",
      to: null,
    });
    expect(slack.calls).toHaveLength(0);
  });

  it("is brought to the shape of now by the upgrade, once, with the lines waiting for a day's message", async () => {
    const { ctx, hook } = await ready();
    await ctx.records(loose("preferences")).create(before, { owner: MINSU.id });
    const line = (kind: string) =>
      ctx.records(loose("waiting")).create(
        {
          personId: MINSU.id,
          kind,
          text: "A line",
          url: null,
          at: NOW.toISOString(),
          what: {
            ref: null,
            title: "Runner",
            actor: null,
            from: null,
            to: "failed",
            fields: [],
            excerpt: "",
          },
        },
        { owner: MINSU.id },
      );
    await line("agents");
    await line("decisions");
    await line("commented");
    await line("everything");
    for (let run = 0; run < 2; run += 1) {
      await toVersion4(hook);
      expect(ctx.all("preferences").map((record) => record.data)).toEqual([
        {
          personId: MINSU.id,
          off: ["moved", "decision"],
          cadence: "daily",
          at: "08:30",
          sentOn: "2026-11-08",
        },
      ]);
      // Each line by the console's name for its kind; one of no kind is put away.
      expect(live(ctx, "waiting").map((record) => record.data.kind)).toEqual([
        "agent",
        "decision",
        "commented",
      ]);
    }
  });
});

describe("the button of a message", () => {
  it("turns the kind off for whoever pressed, and says so to them alone", async () => {
    const { ctx, slack } = await ready();
    const press = {
      type: "block_actions",
      user: { id: "U0MINSU01", team_id: TEAM },
      team: { id: TEAM },
      response_url: "https://hooks.slack.com/actions/T0TEST01/1/abc",
      actions: [{ action_id: "notice-off", value: "commented" }],
    };
    await slackEndpoint.run(ctx, signedRequest(press));
    expect(((await notices.run(ctx, {})) as NoticesView).kinds.commented).toBe(false);
    const said = slack.of("response_url")[0]?.json as { text: string; response_type: string };
    expect(said.response_type).toBe("ephemeral");
    // Off for Slack alone, which the words say: the console's own list still has it.
    expect(said.text).toContain("이제 댓글 알림을 여기로 보내지 않습니다.");
    // A value that is no kind changes nothing and says nothing.
    await slackEndpoint.run(
      ctx,
      signedRequest({ ...press, actions: [{ action_id: "notice-off", value: "everything" }] }),
    );
    expect(slack.of("response_url")).toHaveLength(1);
    // A message sent before data version 4 names its kind as it was called then.
    await slackEndpoint.run(
      ctx,
      signedRequest({ ...press, actions: [{ action_id: "notice-off", value: "agents" }] }),
    );
    expect(((await notices.run(ctx, {})) as NoticesView).kinds).toMatchObject({
      agent: false,
      commented: false,
      moved: true,
    });
  });
});

describe("what a message sent at once says beyond its line", () => {
  const updated = (changes: unknown, whom = [told(MINSU, "changed")]) =>
    event(
      "task.updated",
      { taskId: task().id, number: 12, fields: ["dueOn", "priority", "workers", "body"], changes },
      whom,
    );

  it("says what each field of a task was and became, whoever was put on it or taken off, and the lines its description changed by", async () => {
    const { hook, slack } = await ready({ categories: [{ key: "design", name: "디자인" }] });
    await onOwnWork(
      hook,
      updated({
        dueOn: { from: "2026-12-20", to: "2027-01-03" },
        priority: { from: "normal", to: "urgent" },
        category: { from: null, to: "design" },
        reviewer: { from: null, to: JIHYE.id },
        title: { from: "Old <!here>", to: "Ship the page" },
        workers: { added: [JIHYE.id], removed: [MINSU.id] },
        body: {
          diff: "--- a\n+++ b\n@@ -1,3 +1,3 @@\n keep\n-the old <!channel> line\n+the new ```line``` & more\n   +  indented",
          added: 1,
          removed: 1,
        },
      }),
    );
    const texts = textsOf(slack.of("chat.postMessage")[0]);
    // The line first, as before, the fields it changed by their names.
    expect(texts[0]).toContain("*마감일, 우선순위, 작업자, 설명 변경* · Park Hana");
    expect(texts[1]).toBe(
      [
        "*제목*: Old &lt;!here&gt; → Ship the page",
        "*우선순위*: 보통 → 긴급",
        "*마감*: 12월 20일 → 2027년 1월 3일",
        "*카테고리*: 없음 → 디자인",
        "*검토자*: 없음 → <@U0JIHYE01>",
        "*작업자*: +<@U0JIHYE01>, −<@U0MINSU01>",
      ].join("\n"),
    );
    // The lines taken out and put in, in a block of code that nothing written ends early.
    expect(texts[2]).toBe(
      "```\n-the old &lt;!channel&gt; line\n+the new ˋˋˋlineˋˋˋ &amp; more\n```",
    );
    expect(JSON.stringify(texts)).not.toContain("<!channel>");
    expect(JSON.stringify(texts)).not.toContain("<!here>");
  });

  it("shows eight changed lines at most, and says how many more with the console's page", async () => {
    const { hook, slack } = await ready();
    const lines = Array.from({ length: 30 }, (_, n) => `+line ${n}`);
    await onOwnWork(hook, updated({ body: { diff: lines.join("\n"), added: 30, removed: 0 } }));
    const texts = textsOf(slack.of("chat.postMessage")[0]);
    const diff = texts.find((text) => text.startsWith("```")) ?? "";
    expect(diff.split("\n").filter((line) => line.startsWith("+"))).toHaveLength(8);
    expect(texts).toContainEqual(
      expect.stringContaining(
        "외 22줄 — <https://console.example.test/projects/WEB/tasks/12|콘솔에서 열기>",
      ),
    );
    // A thousand characters at most, however long its lines.
    const { hook: hook2, slack: slack2 } = await ready();
    const long = Array.from({ length: 8 }, (_, n) => `+${String(n).repeat(199)}`);
    await onOwnWork(hook2, updated({ body: { diff: long.join("\n"), added: 8, removed: 0 } }));
    const cut = textsOf(slack2.of("chat.postMessage")[0]).find((text) => text.startsWith("```"));
    expect((cut ?? "").length).toBeLessThanOrEqual(1000 + 8);
  });

  it("ends the block of a diff whose characters are longer as Slack writes them", async () => {
    const { hook, slack } = await ready();
    const lines = Array.from({ length: 5 }, () => `+${"&".repeat(198)}`);
    await onOwnWork(hook, updated({ body: { diff: lines.join("\n"), added: 5, removed: 0 } }));
    const texts = textsOf(slack.of("chat.postMessage")[0]);
    const diff = texts.find((text) => text.startsWith("```"));
    expect(diff?.endsWith("```")).toBe(true);
    // Nothing Slack would read as an entity is cut in two.
    expect((diff ?? "").replaceAll("&amp;", "")).not.toContain("&");
    // The lines that fit the block, whole, and the rest counted under it.
    expect(diff?.split("\n")).toEqual([
      "```",
      ...lines.slice(0, 3).map((line) => line.replaceAll("&", "&amp;")),
      "```",
    ]);
    expect(texts).toContainEqual(expect.stringContaining("외 2줄"));
  });

  it("says the fields alone where the console says nothing of what they were, or says it in a shape it cannot read", async () => {
    for (const changes of [
      undefined,
      "everything",
      { dueOn: "2026-12-24" },
      { body: { diff: 7 } },
    ]) {
      const { hook, slack } = await ready();
      await onOwnWork(hook, updated(changes));
      const texts = textsOf(slack.of("chat.postMessage")[0]);
      expect(texts[0]).toContain("*마감일, 우선순위, 작업자, 설명 변경*");
      expect(texts.some((text) => text.includes("→") || text.startsWith("```"))).toBe(false);
    }
  });

  it("names five of whoever was put on a task or taken off, and counts the rest", async () => {
    const people = Array.from({ length: 6 }, (_, at) => ({
      ...HANA,
      id: `0199a000-0000-7000-8000-00000000010${at}`,
      login: `member${at}`,
      name: `Member ${at}`,
    }));
    const { hook, slack } = await ready({ people: [MINSU, JIHYE, HANA, ...people] });
    const ids = people.map((person) => person.id);
    await onOwnWork(hook, updated({ workers: { added: ids.slice(0, 5), removed: [] } }));
    await onOwnWork(hook, updated({ workers: { added: [], removed: ids } }));
    const [five, six] = slack.of("chat.postMessage").map((call) => textsOf(call)[1]);
    expect(five).toBe("*작업자*: +Member 0, +Member 1, +Member 2, +Member 3, +Member 4");
    expect(six).toBe("*작업자*: −Member 0, −Member 1, −Member 2, −Member 3, −Member 4 (+1)");
  });

  it("says a comment's first lines in Slack's markup, read whole, in place of its first line", async () => {
    const COMMENT = "0199f000-0000-7000-8000-0000000000c1";
    const words = [
      "**Looks good** <!channel>",
      "",
      ...Array.from({ length: 9 }, (_, n) => `- point ${n}`),
    ].join("\n");
    const { hook, slack } = await ready({
      comment: (id) =>
        id === COMMENT ? { id, body: words, author: brief(HANA), files: [] } : null,
    });
    const commented = (commentId: unknown) =>
      onOwnWork(
        hook,
        event(
          "task.commented",
          { taskId: task().id, number: 12, commentId, excerpt: "Looks good" },
          [told(MINSU, "commented")],
        ),
      );
    await commented(COMMENT);
    const texts = textsOf(slack.of("chat.postMessage")[0]);
    expect(texts[0]).not.toContain("> Looks good");
    expect(texts[1]).toBe(
      "*Looks good* &lt;!channel&gt;\n\n• point 0\n• point 1\n• point 2\n• point 3\n• point 4\n…",
    );
    expect(texts[2]).toContain("|이어서 콘솔에서 보기>");
    // A comment it cannot read, or an id of no shape, is quoted by its first line as before.
    for (const id of ["0199f000-0000-7000-8000-0000000000c2", "<!channel>", 12]) {
      await commented(id);
      const kept = textsOf(slack.of("chat.postMessage").at(-1));
      expect(kept[0]).toContain("\n> Looks good");
      expect(kept).toHaveLength(3);
    }
  });

  it.each([
    ["six lines", Array(6).fill("줄").join("\n"), false],
    ["a seventh", Array(7).fill("줄").join("\n"), true],
    ["600 characters", "가".repeat(600), false],
    ["one more", "가".repeat(601), true],
  ])(
    "says a comment of %s with the rest on the console only where there is more",
    async (_what, body, more) => {
      const { hook, slack } = await ready({ comment: (id) => ({ id, body }) });
      await onOwnWork(
        hook,
        event(
          "task.commented",
          { number: 12, commentId: "0199f000-0000-7000-8000-0000000000c1", excerpt: "줄" },
          [told(MINSU, "commented")],
        ),
      );
      const texts = textsOf(slack.of("chat.postMessage")[0]);
      expect(texts[1] === body).toBe(!more);
      expect(texts.join("\n").includes("이어서 콘솔에서 보기")).toBe(more);
    },
  );

  it("says the closing words of the run that put a task up for review, and the words of a verdict", async () => {
    const RUN = "0199f000-0000-7000-8000-0000000000a1";
    const COMMENT = "0199f000-0000-7000-8000-0000000000c3";
    const { hook, slack } = await ready({
      run: (id) => (id === RUN ? { id, summary: "Done: the page ships.\nTests pass." } : null),
      comment: (id) => (id === COMMENT ? { id, body: "Fix the *header* first." } : null),
    });
    const moved = (data: Record<string, unknown>) =>
      onOwnWork(
        hook,
        event("task.moved", { taskId: task().id, number: 12, ...data }, [told(MINSU, "review")]),
      );
    await moved({ from: "in_progress", to: "in_review", runId: RUN, excerpt: "Done" });
    expect(textsOf(slack.of("chat.postMessage")[0])[1]).toBe("Done: the page ships.\nTests pass.");
    // A run it cannot read leaves the first words the event quotes.
    await moved({
      from: "in_progress",
      to: "in_review",
      runId: "0199f000-0000-7000-8000-0000000000a2",
      excerpt: "Done, see PR",
    });
    expect(textsOf(slack.of("chat.postMessage")[1])[1]).toBe("Done, see PR");
    await moved({
      from: "in_review",
      to: "in_progress",
      commentId: COMMENT,
      excerpt: "Fix the header first.",
    });
    const verdict = textsOf(slack.of("chat.postMessage")[2]);
    expect(verdict[0]).toContain("*검토에서 돌아온 작업*");
    expect(verdict[0]).not.toContain("> Fix");
    expect(verdict[1]).toBe("Fix the _header_ first.");
  });

  it("says a task given or ready with its priority where it is not normal, its due day, its state and its description's first lines", async () => {
    const { hook, slack } = await ready({
      task: {
        priority: "high",
        dueOn: "2026-12-20",
        state: "ready",
        body: "## Goal\nShip it\nThen\nTell\nEveryone\nAfter",
      },
    });
    await onOwnWork(
      hook,
      event("task.created", { taskId: task().id, number: 12 }, [told(MINSU, "assigned")]),
    );
    const texts = textsOf(slack.of("chat.postMessage")[0]);
    expect(texts[1]).toBe("우선순위 높음 · 마감 12월 20일 · 준비");
    expect(texts[2]).toBe("*Goal*\nShip it\nThen\nTell\n…");
    const plain = await ready({
      task: { priority: "normal", dueOn: null, state: "ready", body: "" },
    });
    await onOwnWork(
      plain.hook,
      event("task.moved", { taskId: task().id, number: 12, from: "idea", to: "ready" }, [
        told(JIHYE, "ready"),
      ]),
    );
    const ready2 = textsOf(plain.slack.of("chat.postMessage")[0]);
    expect(ready2[1]).toBe("Ready");
    expect(ready2.join("\n")).not.toContain("Goal");
  });

  it("says an answer's note under the option, and nothing of it in the day's message", async () => {
    let at = NOW;
    const { hook, slack, ctx } = await ready({
      now: () => at,
      decision: {
        answer: answeredBy(JIHYE, "1", "Only after <!here> the copy.\nTell Hana."),
      },
    });
    const answered = event(
      "decision.answered",
      { decisionId: DECISION, question: "Ship it?", option: "Ship it" },
      [told(MINSU, "answered")],
    );
    await onOwnWork(hook, answered);
    const texts = textsOf(slack.of("chat.postMessage")[0]);
    expect(texts[0]).toContain("\n> Ship it");
    expect(texts[1]).toBe("*메모*\n> Only after &lt;!here&gt; the copy.\n> Tell Hana.");
    await notify.run(ctx, { cadence: "daily", at: "11:00" });
    await onOwnWork(hook, { ...answered, id: "console:9001" });
    expect(JSON.stringify(ctx.all("waiting"))).not.toContain("Tell Hana");
    at = new Date(NOW.getTime() + 60 * MINUTE);
    await day.run(hook);
    expect(blocksOf(slack.of("chat.postMessage").at(-1))).not.toContain("Tell Hana");
  });

  it.each([
    ["one\ntwo\nthree\nfour", "one\n> two\n> three\n> four"],
    ["one\ntwo\nthree\nfour\nfive", "one\n> two\n> three\n> four\n> …"],
  ])("says four lines of an answer's note: %j", async (note, said) => {
    const { hook, slack } = await ready({
      decision: {
        question: "Ship?",
        options: [{ id: "1", label: "Yes" }],
        answer: answeredBy(HANA, "1", note),
      },
    });
    await onOwnWork(
      hook,
      event("decision.answered", { decisionId: DECISION, question: "Ship?", option: "Yes" }, [
        told(MINSU, "answered"),
      ]),
    );
    expect(textsOf(slack.of("chat.postMessage")[0])[1]).toBe(`*메모*\n> ${said}`);
  });

  it("reads nothing more where nobody is sent the message at once", async () => {
    const read: string[] = [];
    const { hook, ctx } = await ready({
      comment: (id) => {
        read.push(id);
        return { id, body: "words" };
      },
    });
    await notify.run(ctx, { cadence: "daily", at: "11:00" });
    await onOwnWork(
      hook,
      event(
        "task.commented",
        { taskId: task().id, number: 12, commentId: "0199f000-0000-7000-8000-0000000000c4" },
        [told(MINSU, "commented")],
      ),
    );
    expect(read).toEqual([]);
  });
});

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
/** What an administrator consented to, the pictures sent to Slack among it. */
const WITH_PICTURES = [
  "people:read",
  "people:read:all",
  "board:read",
  "events:console",
  "notifications:read",
  "outbound:slack.com",
  "outbound:hooks.slack.com",
  "outbound:files.slack.com",
];
/** A context whose time runs out as a test says: its signal the test's, the rest as it is. */
const ending = <Context extends object>(context: Context, signal: AbortSignal): Context =>
  new Proxy(context, {
    get: (target, key) => (key === "signal" ? signal : Reflect.get(target, key, target)),
  });
/** What Slack answers a message that shows a copy, `refusals` times before it shows it. */
const refusing = (refusals: number) => {
  let left = refusals;
  return fakeSlack({
    "chat.postMessage": (params) => {
      if ((params.blocks ?? "").includes("slack_file") && left > 0) {
        left -= 1;
        return { ok: false, error: "invalid_blocks" };
      }
      return { ok: true, channel: params.channel, ts: "1794186999.000100" };
    },
  });
};
/** Runs a hook with every wait it makes passed at once; answers the waits, in milliseconds. */
const waitsOf = async (run: () => Promise<unknown>): Promise<number[]> => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  const set = vi.spyOn(globalThis, "setTimeout");
  try {
    let ended = false;
    const running = run().finally(() => {
      ended = true;
    });
    while (!ended) {
      await vi.advanceTimersByTimeAsync(250);
    }
    await running;
    return set.mock.calls.map(([, ms]) => Number(ms));
  } finally {
    set.mockRestore();
    vi.useRealTimers();
  }
};

describe("a decision's files and pictures", () => {
  const PDF = new TextEncoder().encode("%PDF-1.7 ...");
  const FILES = [
    {
      id: "0199f000-0000-7000-8000-0000000000f1",
      file: { name: "hud.png", size: 11, contentType: "image/png", sha256: "a" },
    },
    {
      id: "0199f000-0000-7000-8000-0000000000f2",
      file: { name: "plan <!here>.pdf", size: 12, contentType: "application/pdf", sha256: "b" },
    },
    {
      id: "0199f000-0000-7000-8000-0000000000f3",
      file: { name: "fake.png", size: 12, contentType: "image/png", sha256: "c" },
    },
  ];
  const decision = {
    question: "Ship?",
    body: "See ![HUD](hud.png)",
    answer: null,
    options: [
      { id: "1", label: "Yes" },
      { id: "2", label: "No" },
    ],
    files: FILES,
  };
  const bytesOf = (_decisionId: string, fileId: string) => {
    const found = FILES.find((one) => one.id === fileId);
    if (found === undefined) {
      return null;
    }
    const bytes = found.file.name === "hud.png" ? PNG : PDF;
    return { id: fileId, ...found.file, bytes };
  };
  /** The decision asked of its deciders: Minsu alone unless said. */
  const raised = (deciders: readonly FakePerson[] = [MINSU]) =>
    event(
      "decision.raised",
      { decisionId: DECISION, question: "Ship?" },
      deciders.map((person) => told(person, "decision")),
    );

  it("shows its pictures in the message that asks it, from a copy in the workspace shared nowhere, where the capability is on", async () => {
    const { hook, slack, ctx } = await ready({
      decision,
      file: bytesOf,
      capabilities: WITH_PICTURES,
    });
    await onOwnWork(hook, raised());
    // The one PNG by its bytes is copied first, never a file that only says it is one.
    const order = slack.calls.map((call) => call.method);
    expect(order.indexOf("files.completeUploadExternal")).toBeLessThan(
      order.indexOf("chat.postMessage"),
    );
    expect(slack.of("files.getUploadURLExternal").map((call) => call.params)).toEqual([
      { filename: "hud.png", length: "11", alt_txt: "hud.png" },
    ]);
    expect(slack.of("upload").map((call) => [call.url, call.params.bytes])).toEqual([
      ["https://files.slack.com/upload/v1/A1001", "11"],
    ]);
    // Completed into no conversation: the copy is shared nowhere, and no message of its own goes.
    expect(slack.of("files.completeUploadExternal").map((call) => call.params)).toEqual([
      { files: JSON.stringify([{ id: "F0FILE1001", title: "hud.png" }]) },
    ]);
    expect(slack.of("chat.postMessage")).toHaveLength(1);
    const blocks = JSON.parse(blocksOf(slack.of("chat.postMessage")[0])) as Record<
      string,
      unknown
    >[];
    expect(blocks.filter((block) => block.type === "image")).toEqual([
      {
        type: "image",
        slack_file: { id: "F0FILE1001" },
        alt_text: "hud.png",
        title: { type: "plain_text", text: "hud.png" },
      },
    ]);
    // Within the message, after its body and before its buttons; the files it does not show named.
    expect(blocks.map((block) => block.type)).toEqual([
      "section",
      "section",
      "image",
      "actions",
      "context",
      "context",
    ]);
    const message = blocksOf(slack.of("chat.postMessage")[0]);
    expect(message).toContain("See [그림: HUD]");
    expect(message).toContain("파일: plan &lt;!here&gt;.pdf, fake.png — ");
    expect(message).not.toContain("파일: hud.png");
    expect(message).not.toContain("<!here>");
    expect(ctx.all("deliveries")[0]?.data.outcome).toBe("sent");
  });

  it("keeps the copies a message showed, and shows them again in it once the decision is answered", async () => {
    let answer: unknown = null;
    const { hook, slack, ctx } = await ready({
      decision: {
        ...decision,
        get answer() {
          return answer;
        },
      },
      file: bytesOf,
      capabilities: WITH_PICTURES,
    });
    await onOwnWork(hook, raised());
    expect(ctx.all("asked").map((record) => record.data.shown)).toEqual([
      [{ fileId: FILES[0]?.id, slackId: "F0FILE1001" }],
    ]);
    answer = answeredBy(MINSU, "2");
    await onOwnWork(hook, event("decision.answered", { decisionId: DECISION, option: "No" }));
    // The same copy, read already: nothing is sent to Slack again but the message.
    expect(slack.of("files.getUploadURLExternal")).toHaveLength(1);
    const blocks = JSON.parse(slack.of("chat.update")[0]?.params.blocks ?? "[]") as Record<
      string,
      unknown
    >[];
    expect(blocks.map((block) => block.type)).toEqual([
      "section",
      "section",
      "image",
      "context",
      "context",
    ]);
    expect(blocks[2]).toMatchObject({ slack_file: { id: "F0FILE1001" } });
    expect(JSON.stringify(blocks)).toContain("*내 답: No*");
    expect(JSON.stringify(blocks)).toContain("파일: plan &lt;!here&gt;.pdf, fake.png — ");
  });

  it("puts a picture that is a line of the body alone in that line's place, by its file's name or id", async () => {
    const { hook, slack } = await ready({
      decision: {
        ...decision,
        body: [
          "Before",
          "",
          "![The HUD](hud.png)",
          "",
          "  - after, indented",
          `![Again](/api/v1/projects/game/files/${FILES[0]?.id}?x=1#y)`,
          "![Broken](%E0%A4%A)",
        ].join("\n"),
      },
      file: bytesOf,
      capabilities: WITH_PICTURES,
    });
    await onOwnWork(hook, raised());
    const blocks = JSON.parse(blocksOf(slack.of("chat.postMessage")[0])) as {
      type: string;
      text?: { text: string };
      alt_text?: string;
    }[];
    // Shown once, where the body first puts it, between the body's sections; named where it
    // comes again, and a source that is not a file's named as any other.
    expect(blocks.slice(1, 4)).toEqual([
      { type: "section", text: { type: "mrkdwn", text: "Before" } },
      {
        type: "image",
        slack_file: { id: "F0FILE1001" },
        alt_text: "The HUD",
        title: { type: "plain_text", text: "hud.png" },
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: "    ◦ after, indented\n[그림: Again]\n[그림: Broken]",
        },
      },
    ]);
    expect(blocks.filter((block) => block.type === "image")).toHaveLength(1);
  });

  it("shows after the body a picture whose line is where the body is cut", async () => {
    // The line would be past the 2,900 characters a message says of a body: it is no line of
    // the message, and the picture is not lost for having been placed.
    const { hook, slack } = await ready({
      decision: { ...decision, body: `${"a".repeat(2880)}\n\n![The HUD](hud.png)` },
      file: bytesOf,
      capabilities: WITH_PICTURES,
    });
    await onOwnWork(hook, raised());
    const blocks = JSON.parse(blocksOf(slack.of("chat.postMessage")[0])) as Record<
      string,
      unknown
    >[];
    expect(blocks.slice(1, 4)).toEqual([
      { type: "section", text: { type: "mrkdwn", text: `${"a".repeat(2880)}\n…` } },
      {
        type: "image",
        slack_file: { id: "F0FILE1001" },
        alt_text: "hud.png",
        title: { type: "plain_text", text: "hud.png" },
      },
      expect.objectContaining({ type: "context" }),
    ]);
    expect(blocksOf(slack.of("chat.postMessage")[0])).not.toContain("파일: hud.png");
  });

  it("copies a picture once for every reader in the workspace, and shows it to each", async () => {
    const { hook, slack } = await ready({
      decision,
      file: bytesOf,
      capabilities: WITH_PICTURES,
    });
    await onOwnWork(hook, raised([MINSU, JIHYE]));
    expect(toWhom(slack).sort()).toEqual(["U0JIHYE01", "U0MINSU01"]);
    expect(slack.of("files.getUploadURLExternal")).toHaveLength(1);
    expect(slack.of("files.completeUploadExternal")).toHaveLength(1);
    for (const call of slack.of("chat.postMessage")) {
      expect(blocksOf(call)).toContain('"slack_file":{"id":"F0FILE1001"}');
    }
  });

  it("shows a picture in its message once Slack has read the copy, asking again a moment later each time Slack refuses it", async () => {
    // Slack reads a copy for a moment after it is given it, and refuses a message that shows it
    // until then: the message goes in one piece all the same, with no message of pictures after it.
    const { hook, slack, ctx } = await ready({
      decision,
      file: bytesOf,
      capabilities: WITH_PICTURES,
      slack: refusing(2),
    });
    const waits = await waitsOf(() => onOwnWork(hook, raised([MINSU, JIHYE])));
    expect(waits).toEqual([1000, 2000]);
    // Refused twice, shown the third time; the second reader is shown the copy read by then.
    const posted = slack.of("chat.postMessage");
    expect(posted).toHaveLength(4);
    for (const call of posted.slice(2)) {
      expect(blocksOf(call)).toContain('"slack_file":{"id":"F0FILE1001"}');
      expect(blocksOf(call)).toContain(": plan &lt;!here&gt;.pdf, fake.png —");
    }
    expect(slack.of("files.getUploadURLExternal")).toHaveLength(1);
    expect(
      slack
        .of("files.completeUploadExternal")
        .filter((call) => call.params.channel_id !== undefined),
    ).toHaveLength(0);
    expect(ctx.all("deliveries")[0]?.data.outcome).toBe("sent");
    expect(JSON.stringify(ctx.logged)).not.toContain("not shown in its message");
  });

  it("sends the message as before and its pictures after it, where Slack will not show a copy in it after seven seconds", async () => {
    const { hook, slack, ctx } = await ready({
      decision,
      file: bytesOf,
      capabilities: WITH_PICTURES,
      slack: refusing(Number.POSITIVE_INFINITY),
    });
    const waits = await waitsOf(() => onOwnWork(hook, raised([MINSU, JIHYE])));
    expect(waits).toEqual([1000, 2000, 4000]);
    // Refused four times in the workspace: the second reader is sent no copy to be refused again,
    // and waits for none.
    const posted = slack.of("chat.postMessage");
    expect(posted).toHaveLength(6);
    expect(posted.slice(0, 4).every((call) => blocksOf(call).includes("slack_file"))).toBe(true);
    expect(blocksOf(posted[5])).not.toContain("slack_file");
    const message = blocksOf(posted[4]);
    expect(message).not.toContain("slack_file");
    expect(message).toContain("파일: hud.png, plan &lt;!here&gt;.pdf, fake.png");
    // The pictures in a message of their own after each, in the same conversation.
    const shared = slack
      .of("files.completeUploadExternal")
      .filter((call) => call.params.channel_id !== undefined);
    expect(shared.map((call) => call.params.channel_id)).toEqual([
      posted[4]?.params.channel,
      posted[5]?.params.channel,
    ]);
    // The pictures alone, with no words of their own.
    expect(shared[0]?.params.initial_comment).toBeUndefined();
    // Neither message shows a copy, so neither is kept with one to show again.
    expect(ctx.all("asked").map((record) => record.data.shown)).toEqual([[], []]);
    expect(ctx.all("deliveries")[0]?.data.outcome).toBe("sent");
    expect(JSON.stringify(ctx.logged)).toContain(
      "a decision's pictures were not shown in its message",
    );
  });

  it("asks once, and leaves to the next try, a message Slack refuses for another reason than its pictures", async () => {
    let refused = true;
    const { hook, slack, ctx } = await ready({
      decision,
      file: bytesOf,
      capabilities: WITH_PICTURES,
      slack: fakeSlack({
        "chat.postMessage": (params) =>
          refused
            ? { ok: false, error: "fatal_error" }
            : { ok: true, channel: params.channel, ts: "1794186999.000100" },
      }),
    });
    const once = raised();
    const waits = await waitsOf(() =>
      expect(onOwnWork(hook, once)).rejects.toMatchObject({ code: "fatal_error" }),
    );
    expect(waits).toEqual([]);
    expect(slack.of("chat.postMessage")).toHaveLength(1);
    expect(ctx.all("asked")).toHaveLength(0);
    refused = false;
    await onOwnWork(hook, { ...once, attempt: 2 });
    const posted = slack.of("chat.postMessage");
    expect(posted).toHaveLength(2);
    expect(blocksOf(posted[1])).toContain("slack_file");
  });

  it("waits for Slack no longer once the hook's time runs short: the message goes without its pictures at once", async () => {
    const controller = new AbortController();
    const { hook, slack } = await ready({
      decision,
      file: bytesOf,
      capabilities: WITH_PICTURES,
      slack: fakeSlack({
        "chat.postMessage": (params) => {
          if ((params.blocks ?? "").includes("slack_file")) {
            // The hook's time runs out while Slack refuses the copy.
            controller.abort();
            return { ok: false, error: "invalid_blocks" };
          }
          return { ok: true, channel: params.channel, ts: "1794186999.000100" };
        },
      }),
    });
    const waits = await waitsOf(() => onOwnWork(ending(hook, controller.signal), raised()));
    expect(waits).toEqual([]);
    const posted = slack.of("chat.postMessage");
    expect(posted).toHaveLength(2);
    expect(blocksOf(posted[1])).toContain("파일: hud.png, plan &lt;!here&gt;.pdf, fake.png");
    // Nothing more goes after the message once the time is up: the picture stays named in it.
    expect(
      slack
        .of("files.completeUploadExternal")
        .filter((call) => call.params.channel_id !== undefined),
    ).toHaveLength(0);
  });

  it.each([
    // What the console answers a plugin whose call carries more than it takes, or takes too long.
    ["plugin.too_many", "the body of ctx.fetch is over 10485760 bytes"],
    ["plugin.timeout", "the call took over ten seconds"],
  ])(
    "names a picture that could not be copied, and tries it no second time after the message: %s",
    async (code, words) => {
      const { hook, slack, ctx } = await ready({
        decision,
        file: bytesOf,
        capabilities: WITH_PICTURES,
        slack: fakeSlack({
          upload: () => {
            throw new PluginRefusal(code, words);
          },
        }),
      });
      await onOwnWork(hook, raised());
      expect(slack.of("chat.postMessage")).toHaveLength(1);
      const message = blocksOf(slack.of("chat.postMessage")[0]);
      expect(message).not.toContain("slack_file");
      expect(message).toContain("파일: hud.png, plan &lt;!here&gt;.pdf, fake.png");
      expect(slack.of("upload")).toHaveLength(1);
      expect(slack.of("files.completeUploadExternal")).toHaveLength(0);
      expect(JSON.stringify(ctx.logged)).toContain(code);
      expect(ctx.all("deliveries")[0]?.data.outcome).toBe("sent");
    },
  );

  it("sends the preview the console draws of a picture, not its own bytes, named as the preview is", async () => {
    // A preview of a large PNG, drawn as a JPEG at 1600 on its longer side.
    const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 9, 9, 9]);
    const reads: string[] = [];
    const { hook, slack } = await ready({
      decision,
      file: (decisionId, fileId, read) => {
        reads.push(`${fileId.slice(-2)}:${read?.preview ?? "file"}`);
        if (read === undefined) {
          return bytesOf(decisionId, fileId);
        }
        // The console draws a preview of a PNG or a JPEG by its bytes, and of nothing else.
        return fileId === FILES[0]?.id
          ? { contentType: "image/jpeg", width: 1600, height: 1000, bytes: JPEG }
          : null;
      },
      capabilities: WITH_PICTURES,
    });
    await onOwnWork(hook, raised());
    // The picture is asked for as its preview at 1600 and never read whole; a file that only
    // says it is a picture, of which no preview is drawn, is read as itself and sent nowhere.
    expect(reads).toEqual(["f1:1600", "f3:1600", "f3:file"]);
    expect(slack.of("files.getUploadURLExternal").map((call) => call.params)).toEqual([
      { filename: "hud.jpg", length: String(JPEG.length), alt_txt: "hud.png" },
    ]);
    expect(slack.of("upload").map((call) => call.params.bytes)).toEqual([String(JPEG.length)]);
    // Shown under the name the decision gives it, which the console's page shows.
    expect(slack.of("files.completeUploadExternal").map((call) => call.params)).toEqual([
      { files: JSON.stringify([{ id: "F0FILE1001", title: "hud.png" }]) },
    ]);
    expect(blocksOf(slack.of("chat.postMessage")[0])).toContain('"slack_file":{"id":"F0FILE1001"}');
  });

  it("sends a picture's own bytes where the console draws no preview of it: a GIF, or one it is too busy to draw", async () => {
    const GIF = new TextEncoder().encode("GIF89a\u0001\u0000\u0001\u0000");
    const files = [
      {
        id: "0199f000-0000-7000-8000-0000000000f5",
        file: { name: "moving.png", size: 10, contentType: "image/png", sha256: "e" },
      },
      ...FILES.slice(0, 1),
    ];
    const { hook, slack } = await ready({
      decision: { ...decision, files },
      file: (decisionId, fileId, read) => {
        if (read !== undefined) {
          return null;
        }
        return fileId === files[0]?.id
          ? { id: fileId, ...files[0].file, bytes: GIF }
          : bytesOf(decisionId, fileId);
      },
      capabilities: WITH_PICTURES,
    });
    await onOwnWork(hook, raised());
    // Each shown in the message from its own bytes, the GIF named as a GIF whatever it says.
    expect(
      slack
        .of("files.getUploadURLExternal")
        .map((call) => [call.params.filename, call.params.length]),
    ).toEqual([
      ["moving.gif", String(GIF.length)],
      ["hud.png", "11"],
    ]);
    const message = blocksOf(slack.of("chat.postMessage")[0]);
    expect(message).toContain('"slack_file":{"id":"F0FILE1001"}');
    expect(message).toContain('"slack_file":{"id":"F0FILE1002"}');
    expect(slack.of("files.completeUploadExternal").map((call) => call.params)).toEqual([
      { files: JSON.stringify([{ id: "F0FILE1001", title: "moving.png" }]) },
      { files: JSON.stringify([{ id: "F0FILE1002", title: "hud.png" }]) },
    ]);
  });

  const WEBP = {
    id: "0199f000-0000-7000-8000-0000000000f4",
    file: { name: "shot.webp", size: 16, contentType: "image/webp", sha256: "d" },
  };
  /** A decision whose one picture is a WebP, of which the console draws no preview: it is read as itself. */
  const withWebp = {
    decision: { ...decision, body: "![Shot](shot.webp)", files: [WEBP] },
    file: (_decisionId: string, fileId: string, read?: { readonly preview: number }) =>
      read === undefined && fileId === WEBP.id
        ? {
            id: fileId,
            ...WEBP.file,
            bytes: new TextEncoder().encode("RIFF\u0000\u0000\u0000\u0000WEBPVP8 "),
          }
        : null,
    capabilities: WITH_PICTURES,
  };

  it("sends a WebP after the message, which an image block does not show", async () => {
    const { hook, slack } = await ready(withWebp);
    await onOwnWork(hook, raised());
    const message = blocksOf(slack.of("chat.postMessage")[0]);
    expect(message).not.toContain("slack_file");
    expect(message).toContain("[그림: Shot]");
    expect(message).toContain("파일: shot.webp");
    const shared = slack.of("files.completeUploadExternal");
    expect(shared).toHaveLength(1);
    // The pictures alone, with no words of their own.
    expect(shared[0]?.params.initial_comment).toBeUndefined();
  });

  it("sends the pictures that follow to nobody more once the hook's time runs out, every message sent", async () => {
    const controller = new AbortController();
    const { hook, slack, ctx } = await ready({
      ...withWebp,
      slack: fakeSlack({
        "files.completeUploadExternal": () => {
          controller.abort();
          return { ok: true, files: [] };
        },
      }),
    });
    await onOwnWork(ending(hook, controller.signal), raised([MINSU, JIHYE]));
    expect(toWhom(slack)).toEqual(["U0MINSU01", "U0JIHYE01"]);
    expect(slack.of("chat.postMessage")).toHaveLength(2);
    expect(slack.of("files.completeUploadExternal")).toHaveLength(1);
    // Kept as sent before the pictures went, so that no try after sends a message again.
    expect(ctx.all("deliveries")[0]?.data).toMatchObject({ outcome: "sent", note: "told:2" });
  });

  it("sends no picture where the capability is off, an upload address that is not Slack's, nor to a workspace that refused one", async () => {
    const off = await ready({ decision, file: bytesOf });
    await onOwnWork(off.hook, raised());
    expect(off.slack.of("files.getUploadURLExternal")).toHaveLength(0);
    expect(blocksOf(off.slack.of("chat.postMessage")[0])).toContain("파일: hud.png");

    for (const upload_url of [
      "https://files.example.test/upload",
      "https://files.slack.com.evil.example/upload/v1/A1001",
      "http://files.slack.com/upload/v1/A1001",
      "not an address",
    ]) {
      const elsewhere = await ready({
        decision,
        file: bytesOf,
        capabilities: WITH_PICTURES,
        slack: fakeSlack({
          "files.getUploadURLExternal": () => ({ ok: true, upload_url, file_id: "F0FILE9" }),
        }),
      });
      await onOwnWork(elsewhere.hook, raised());
      expect(
        elsewhere.slack.calls.filter((call) => !call.url.startsWith("https://slack.com/api/")),
        upload_url,
      ).toEqual([]);
      expect(elsewhere.slack.of("files.completeUploadExternal"), upload_url).toHaveLength(0);
    }

    const refused = await ready({
      decision,
      file: bytesOf,
      capabilities: WITH_PICTURES,
      slack: fakeSlack({
        "files.getUploadURLExternal": () => ({ ok: false, error: "missing_scope" }),
      }),
    });
    await onOwnWork(refused.hook, raised([MINSU, JIHYE]));
    // Both are sent the message; the workspace is asked once, and the event stands as sent.
    expect(toWhom(refused.slack).sort()).toEqual(["U0JIHYE01", "U0MINSU01"]);
    expect(refused.slack.of("files.getUploadURLExternal")).toHaveLength(1);
    expect(refused.ctx.all("deliveries")[0]?.data.outcome).toBe("sent");
  });

  it("sends nothing more once the hook's time runs short, and nothing twice when the event comes again", async () => {
    const { hook, slack, ctx } = await ready({
      decision,
      file: bytesOf,
      capabilities: WITH_PICTURES,
    });
    const first = raised();
    await onOwnWork(ending(hook, AbortSignal.abort()), first);
    expect(toWhom(slack)).toEqual(["U0MINSU01"]);
    expect(slack.of("files.getUploadURLExternal")).toHaveLength(0);
    await onOwnWork(hook, { ...first, attempt: 2 });
    expect(toWhom(slack)).toEqual(["U0MINSU01"]);
    expect(slack.of("files.getUploadURLExternal")).toHaveLength(0);
    expect(ctx.all("deliveries")).toHaveLength(1);
  });

  it("asks a decision with fewer than two options to press with its body, and no button but the one that turns its kind off", async () => {
    const { hook, slack } = await ready({
      decision: { ...decision, options: [{ id: "1", label: "Yes" }], files: [] },
    });
    await onOwnWork(hook, raised());
    const message = blocksOf(slack.of("chat.postMessage")[0]);
    expect(message).toContain("See [그림: HUD]");
    expect(message).not.toContain("answer-own");
    expect(message).not.toContain("decide-");
    expect(message).toContain('"value":"decision"');
  });
});

describe("the pictures of a comment, a verdict and a run's closing words", () => {
  const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 9, 9, 9]);
  const COMMENT = "0199f000-0000-7000-8000-0000000000c5";
  const RUN = "0199f000-0000-7000-8000-0000000000a5";
  /** A file as the console lists it with a comment, and with what a run handed in. */
  const listed = (end: string, name: string, contentType = "image/png") => ({
    id: `0199f000-0000-7000-8000-${end.padStart(12, "0")}`,
    file: { name, size: 11, contentType, sha256: end },
  });
  const SHOT = listed("e1", "shot.png");
  const CHART = listed("e2", "chart.jpg", "image/jpeg");
  const NOTES = listed("e3", "notes.pdf", "application/pdf");
  const AS_PNG: Preview = { contentType: "image/png", width: 1600, height: 900, bytes: PNG };
  const AS_JPEG: Preview = { contentType: "image/jpeg", width: 1600, height: 900, bytes: JPEG };
  const idOf = (one: unknown) => (one as { readonly id?: unknown } | null)?.id;
  const nameOf = (one: unknown) =>
    (one as { readonly file?: { readonly name?: unknown } | null } | null)?.file?.name;

  /**
   * A console that keeps one comment and one run, and answers their pictures as its contract
   * says: the preview of a file that is the comment's or the run's own, of a run's only where
   * its closing words place it, and none where the test says it draws none. `reads` is what was
   * asked of it, by where the picture is, the end of the file's id and the size.
   */
  const kept = (
    words: {
      readonly comment?: { readonly body: string; readonly files: readonly unknown[] };
      readonly run?: { readonly summary: string; readonly artifacts: readonly unknown[] };
    },
    drawn: (fileId: string) => Preview | null = (fileId) =>
      fileId === CHART.id ? AS_JPEG : AS_PNG,
  ) => {
    const reads: string[] = [];
    return {
      reads,
      capabilities: WITH_PICTURES,
      comment: (id: string) =>
        id === COMMENT && words.comment !== undefined
          ? { id, author: brief(HANA), ...words.comment }
          : null,
      run: (id: string) => (id === RUN && words.run !== undefined ? { id, ...words.run } : null),
      commentFile: (commentId: string, fileId: string, edge: number) => {
        reads.push(`comment:${fileId.slice(-2)}:${edge}`);
        const own =
          commentId === COMMENT && words.comment?.files.some((one) => idOf(one) === fileId);
        return own === true ? drawn(fileId) : null;
      },
      runFile: (runId: string, fileId: string, edge: number) => {
        reads.push(`run:${fileId.slice(-2)}:${edge}`);
        const own =
          runId === RUN ? words.run?.artifacts.find((one) => idOf(one) === fileId) : undefined;
        const name = nameOf(own);
        return typeof name === "string" && placesFile(words.run?.summary ?? "", name)
          ? drawn(fileId)
          : null;
      },
    };
  };
  /** The test's setup around such a console, and what was asked of it. */
  const readyWith = async (
    board: ReturnType<typeof kept>,
    more: Parameters<typeof ready>[0] = {},
  ) => {
    const { reads, ...options } = board;
    return { ...(await ready({ ...options, ...more })), reads };
  };

  const commented = (whom: readonly FakePerson[] = [MINSU]) =>
    event(
      "task.commented",
      { taskId: task().id, number: 12, commentId: COMMENT, excerpt: "Before" },
      whom.map((person) => told(person, "commented")),
    );
  /** A verdict given with words: the task out of review, the words a comment. */
  const judged = () =>
    event(
      "task.moved",
      {
        taskId: task().id,
        number: 12,
        from: "in_review",
        to: "in_progress",
        commentId: COMMENT,
        excerpt: "Before",
      },
      [told(MINSU, "review")],
    );
  /** A task put up for review by a run that ended with closing words. */
  const handedIn = () =>
    event(
      "task.moved",
      { taskId: task().id, number: 12, from: "in_progress", to: "in_review", runId: RUN },
      [told(MINSU, "review")],
    );
  type Drawn = Record<string, unknown> & { readonly type: string };
  const drawnIn = (call: Parameters<typeof blocksOf>[0]) =>
    JSON.parse(blocksOf(call) || "[]") as Drawn[];
  /** The image block of a copy in Slack, as a message shows it. */
  const image = (slackId: string, name: string, words = name) => ({
    type: "image",
    slack_file: { id: slackId },
    alt_text: words,
    title: { type: "plain_text", text: name },
  });
  const words = (text: string) => ({ type: "section", text: { type: "mrkdwn", text } });
  /** The copies handed to Slack that went into a conversation, as the pictures that follow do. */
  const followed = (slack: ReturnType<typeof fakeSlack>) =>
    slack.of("files.completeUploadExternal").filter((call) => call.params.channel_id !== undefined);

  const BODY = [
    "Before",
    "",
    "![The shot](shot.png)",
    "",
    "After, see ![chart](chart.jpg) and [the notes](notes.pdf)",
  ].join("\n");
  const said = { comment: { body: BODY, files: [SHOT, CHART, NOTES] } };
  /** The same words as a message says them where it shows no picture, as before, to Minsu and to Jihye. */
  const NAMED = "Before\n\n[그림: The shot]\n\nAfter, see [그림: chart] and the notes";
  const NAMED_EN = "Before\n\n[Picture: The shot]\n\nAfter, see [Picture: chart] and the notes";

  it.each([
    ["a comment", commented],
    ["a verdict given with words", judged],
  ])(
    "shows the pictures of %s in the message, from the console's previews: one in place of its line, one after the words",
    async (_what, happened) => {
      const { hook, slack, ctx, reads } = await readyWith(kept(said));
      await onOwnWork(hook, happened());
      // Each picture asked for as its preview at 1600, and a file that is no picture not at all.
      expect(reads).toEqual(["comment:e1:1600", "comment:e2:1600"]);
      // The previews' own bytes, named as they are, copied before the message into no conversation.
      expect(slack.of("files.getUploadURLExternal").map((call) => call.params)).toEqual([
        { filename: "shot.png", length: String(PNG.length), alt_txt: "shot.png" },
        { filename: "chart.jpg", length: String(JPEG.length), alt_txt: "chart.jpg" },
      ]);
      expect(slack.of("upload").map((call) => call.params.bytes)).toEqual([
        String(PNG.length),
        String(JPEG.length),
      ]);
      expect(slack.of("files.completeUploadExternal").map((call) => call.params)).toEqual([
        { files: JSON.stringify([{ id: "F0FILE1001", title: "shot.png" }]) },
        { files: JSON.stringify([{ id: "F0FILE1002", title: "chart.jpg" }]) },
      ]);
      const order = slack.calls.map((call) => call.method);
      expect(order.lastIndexOf("files.completeUploadExternal")).toBeLessThan(
        order.indexOf("chat.postMessage"),
      );
      // One message: the line, the words around the picture that is a line alone, the one the
      // words name within a line after them, then the page that chooses and the button.
      expect(slack.of("chat.postMessage")).toHaveLength(1);
      expect(drawnIn(slack.of("chat.postMessage")[0]).slice(1)).toEqual([
        words("Before"),
        image("F0FILE1001", "shot.png", "The shot"),
        words("After, see [그림: chart] and the notes"),
        image("F0FILE1002", "chart.jpg"),
        expect.objectContaining({ type: "context" }),
        expect.objectContaining({ type: "actions", block_id: "notice" }),
      ]);
      // No record of the message is kept, which is a decision's, and nothing follows it.
      expect(ctx.all("asked")).toHaveLength(0);
      expect(ctx.all("deliveries")[0]?.data).toMatchObject({ outcome: "sent", note: "told:1" });
      expect(ctx.logged.filter((line) => line.level !== "info")).toEqual([]);
    },
  );

  it("shows the pictures a run's closing words place, and asks for none they do not place", async () => {
    const artifact = (file: ReturnType<typeof listed>) => ({
      ...file,
      kind: "file",
      url: null,
      label: null,
      createdAt: NOW.toISOString(),
    });
    const { hook, slack, reads } = await readyWith(
      kept({
        run: {
          summary: "Done.\n\n![After](./shot.png)\n\nMade `chart.jpg` too.",
          artifacts: [
            // A link it handed in, a picture its words do not name, the one they place, and one
            // they name without placing it, which the console would answer no picture of.
            {
              id: "0199f000-0000-7000-8000-0000000000e9",
              kind: "link",
              url: "https://git.example.test/pr/7",
              label: "shot.png",
              file: null,
              createdAt: NOW.toISOString(),
            },
            artifact(listed("e8", "unnamed.png")),
            artifact(SHOT),
            artifact(CHART),
          ],
        },
      }),
    );
    await onOwnWork(hook, handedIn());
    expect(reads).toEqual(["run:e1:1600"]);
    expect(slack.of("files.getUploadURLExternal").map((call) => call.params.filename)).toEqual([
      "shot.png",
    ]);
    expect(drawnIn(slack.of("chat.postMessage")[0]).slice(1, 4)).toEqual([
      words("Done."),
      image("F0FILE1001", "shot.png", "After"),
      words("Made `chart.jpg` too."),
    ]);
    expect(followed(slack)).toHaveLength(0);
  });

  it("shows in its place a picture the console's page placed by a name with a space, a mark and a number sign", async () => {
    // As the page writes the name of a file pasted with what was written: in angle brackets, a
    // backslash before `<`, `>`, `\\` and `&`.
    const pasted = listed("e4", "R&D shot #2.png");
    const { hook, slack, reads } = await readyWith(
      kept({
        comment: { body: "Before\n\n![](<R\\&D shot #2.png>)\n\nAfter", files: [pasted] },
      }),
    );
    await onOwnWork(hook, commented());
    expect(reads).toEqual(["comment:e4:1600"]);
    expect(drawnIn(slack.of("chat.postMessage")[0]).slice(1, 4)).toEqual([
      words("Before"),
      image("F0FILE1001", "R&D shot #2.png"),
      words("After"),
    ]);
  });

  it("copies a picture once for every reader in the workspace, and shows it to each", async () => {
    const { hook, slack, reads } = await readyWith(kept(said));
    await onOwnWork(hook, commented([MINSU, JIHYE]));
    expect(toWhom(slack).sort()).toEqual(["U0JIHYE01", "U0MINSU01"]);
    expect(reads).toHaveLength(2);
    expect(slack.of("files.getUploadURLExternal")).toHaveLength(2);
    for (const call of slack.of("chat.postMessage")) {
      expect(blocksOf(call)).toContain('"slack_file":{"id":"F0FILE1001"}');
      expect(blocksOf(call)).toContain('"slack_file":{"id":"F0FILE1002"}');
    }
  });

  it("shows after the words a picture they place past the lines a message says, before the way to the rest", async () => {
    const lines = Array.from({ length: 7 }, (_, at) => `line ${at + 1}`);
    const { hook, slack } = await readyWith(
      kept({ comment: { body: [...lines, "![Late](shot.png)"].join("\n"), files: [SHOT] } }),
    );
    await onOwnWork(hook, commented());
    expect(drawnIn(slack.of("chat.postMessage")[0]).slice(1, 4)).toEqual([
      words(`${lines.slice(0, 6).join("\n")}\n…`),
      image("F0FILE1001", "shot.png"),
      expect.objectContaining({ type: "context" }),
    ]);
    expect(blocksOf(slack.of("chat.postMessage")[0])).toContain("|이어서 콘솔에서 보기>");
  });

  it("shows after the words a picture whose line is where the words are cut", async () => {
    // Six hundred characters are said: the picture's line would be past them, so it is no line
    // of the message, and the picture is not lost for having been placed.
    const { hook, slack } = await readyWith(
      kept({ comment: { body: `${"가".repeat(590)}\n\n![Cut](shot.png)`, files: [SHOT] } }),
    );
    await onOwnWork(hook, commented());
    expect(drawnIn(slack.of("chat.postMessage")[0]).slice(1, 3)).toEqual([
      words(`${"가".repeat(590)}\n…`),
      image("F0FILE1001", "shot.png"),
    ]);
  });

  it("names a picture the console draws no preview of, a GIF or a WebP, and sends nothing of it", async () => {
    const GIF = listed("e4", "moving.gif", "image/gif");
    const WEBP = listed("e5", "shot.webp", "image/webp");
    const { hook, slack, ctx, reads } = await readyWith(
      kept(
        { comment: { body: "![Moving](moving.gif)\n![Shot](shot.webp)", files: [GIF, WEBP] } },
        () => null,
      ),
    );
    await onOwnWork(hook, commented());
    // Asked for as a preview once each, and never as the file itself, which the console refuses.
    expect(reads).toEqual(["comment:e4:1600", "comment:e5:1600"]);
    expect(slack.calls.filter((call) => call.method.startsWith("files."))).toEqual([]);
    expect(slack.of("upload")).toEqual([]);
    expect(drawnIn(slack.of("chat.postMessage")[0])[1]).toEqual(
      words("[그림: Moving]\n[그림: Shot]"),
    );
    expect(ctx.logged.filter((line) => line.level !== "info")).toEqual([]);
    expect(ctx.all("deliveries")[0]?.data.outcome).toBe("sent");
  });

  it("says the words as before, and reads and sends no picture, where the capability is off", async () => {
    const { hook, slack, reads } = await readyWith(kept(said), { capabilities: undefined });
    await onOwnWork(hook, commented());
    expect(reads).toEqual([]);
    expect(slack.calls.filter((call) => call.method !== "conversations.open")).toHaveLength(1);
    expect(drawnIn(slack.of("chat.postMessage")[0])[1]).toEqual(words(NAMED));
  });

  it("says the words as before in a workspace whose installation may not take files, asked once", async () => {
    const { hook, slack, ctx } = await readyWith(kept(said), {
      slack: fakeSlack({
        "files.getUploadURLExternal": () => ({ ok: false, error: "missing_scope" }),
      }),
    });
    await onOwnWork(hook, commented([MINSU, JIHYE]));
    expect(slack.of("files.getUploadURLExternal")).toHaveLength(1);
    expect(slack.of("chat.postMessage").map((call) => drawnIn(call)[1])).toEqual([
      words(NAMED),
      words(NAMED_EN),
    ]);
    expect(followed(slack)).toHaveLength(0);
    expect(ctx.all("deliveries")[0]?.data).toMatchObject({ outcome: "sent", note: "told:2" });
  });

  it("names a picture the console answers nothing of: a file that is not the comment's own", async () => {
    // Listed with the comment, and kept by the console with another: it answers nothing of it.
    const { hook, slack, reads } = await readyWith(
      kept({ comment: { body: BODY, files: [CHART] } }),
      {
        comment: (id) =>
          id === COMMENT ? { id, author: brief(HANA), body: BODY, files: [SHOT, CHART] } : null,
      },
    );
    await onOwnWork(hook, commented());
    expect(reads).toEqual(["comment:e1:1600", "comment:e2:1600"]);
    expect(slack.of("files.getUploadURLExternal").map((call) => call.params.alt_txt)).toEqual([
      "chart.jpg",
    ]);
    expect(drawnIn(slack.of("chat.postMessage")[0]).slice(1, 3)).toEqual([
      words(NAMED),
      image("F0FILE1001", "chart.jpg"),
    ]);
  });

  it("quotes the first line as before, and asks for no picture, of a comment it may not read", async () => {
    const { hook, slack, reads } = await readyWith(kept({}));
    await onOwnWork(hook, commented());
    expect(reads).toEqual([]);
    expect(textsOf(slack.of("chat.postMessage")[0])[0]).toContain("\n> Before");
    expect(blocksOf(slack.of("chat.postMessage")[0])).not.toContain("slack_file");
  });

  it("names the pictures, and sends the message, where the console refuses the call, as one before 0.8.1 does", async () => {
    const { reads, commentFile: _refused, ...board } = kept(said);
    const { hook, slack, ctx } = await ready(board);
    await onOwnWork(hook, commented());
    expect(reads).toEqual([]);
    expect(slack.of("files.getUploadURLExternal")).toHaveLength(0);
    expect(drawnIn(slack.of("chat.postMessage")[0])[1]).toEqual(words(NAMED));
    expect(JSON.stringify(ctx.logged)).toContain("a comment's pictures were not sent");
    expect(followed(slack)).toHaveLength(0);
    expect(ctx.all("deliveries")[0]?.data.outcome).toBe("sent");
  });

  it("shows the pictures once Slack has read the copies, asking again a moment later each time it refuses the message", async () => {
    const { hook, slack, ctx } = await readyWith(kept(said), { slack: refusing(2) });
    const waits = await waitsOf(() => onOwnWork(hook, commented()));
    expect(waits).toEqual([1000, 2000]);
    const posted = slack.of("chat.postMessage");
    expect(posted).toHaveLength(3);
    expect(blocksOf(posted[2])).toContain('"slack_file":{"id":"F0FILE1001"}');
    expect(slack.of("files.getUploadURLExternal")).toHaveLength(2);
    expect(followed(slack)).toHaveLength(0);
    expect(ctx.all("deliveries")[0]?.data.outcome).toBe("sent");
    expect(JSON.stringify(ctx.logged)).not.toContain("not shown in its message");
  });

  it("says the words as before and sends the pictures after them, where Slack will not show a copy after seven seconds", async () => {
    const { hook, slack, ctx } = await readyWith(kept(said), {
      slack: refusing(Number.POSITIVE_INFINITY),
    });
    const waits = await waitsOf(() => onOwnWork(hook, commented([MINSU, JIHYE])));
    expect(waits).toEqual([1000, 2000, 4000]);
    // Refused four times in the workspace: the second reader is sent no copy to be refused again.
    const posted = slack.of("chat.postMessage");
    expect(posted).toHaveLength(6);
    expect(posted.slice(0, 4).every((call) => blocksOf(call).includes("slack_file"))).toBe(true);
    expect(posted.slice(4).map((call) => drawnIn(call)[1])).toEqual([
      words(NAMED),
      words(NAMED_EN),
    ]);
    // Both pictures in a message of their own after each, in the same conversation, once the
    // event is kept as sent.
    const shared = followed(slack);
    expect(shared.map((call) => call.params.channel_id)).toEqual([
      posted[4]?.params.channel,
      posted[5]?.params.channel,
    ]);
    expect(
      shared.map((call) => (JSON.parse(call.params.files ?? "[]") as unknown[]).length),
    ).toEqual([2, 2]);
    expect(ctx.all("deliveries")[0]?.data).toMatchObject({ outcome: "sent", note: "told:2" });
    expect(JSON.stringify(ctx.logged)).toContain(
      "a comment's pictures were not shown in its message",
    );
  });

  it("sends the message without its pictures at once where the hook's time has run short", async () => {
    const { hook, slack, reads } = await readyWith(kept(said));
    await onOwnWork(ending(hook, AbortSignal.abort()), commented());
    expect(reads).toEqual([]);
    expect(slack.of("files.getUploadURLExternal")).toHaveLength(0);
    expect(drawnIn(slack.of("chat.postMessage")[0])[1]).toEqual(words(NAMED));
  });

  it.each([
    ["no conversation is opened", "conversations.open"],
    ["the message is refused", "chat.postMessage"],
  ])(
    "tells nobody twice, and shows the second reader the pictures, where %s for them at first",
    async (_what, method) => {
      const state = { failing: true };
      const refused = (asked: string, second: boolean) =>
        state.failing && asked === method && second ? { ok: false, error: "fatal_error" } : null;
      /** The messages Slack took, by the conversation each went to and the pictures it showed. */
      const went: string[] = [];
      const { hook, slack, ctx } = await readyWith(kept(said), {
        slack: fakeSlack({
          "conversations.open": (params) =>
            refused("conversations.open", params.users === "U0JIHYE01") ?? {
              ok: true,
              channel: { id: `D0${params.users}` },
            },
          "chat.postMessage": (params) => {
            const no = refused("chat.postMessage", params.channel === "D0U0JIHYE01");
            if (no !== null) {
              return no;
            }
            went.push(`${params.channel}:${(params.blocks ?? "").split("slack_file").length - 1}`);
            return { ok: true, channel: params.channel, ts: "1794186999.000100" };
          },
        }),
      });
      const once = commented([MINSU, JIHYE]);
      await expect(onOwnWork(hook, once)).rejects.toMatchObject({ code: "fatal_error" });
      expect(went).toEqual(["D0U0MINSU01:2"]);
      expect(ctx.all("deliveries")[0]?.data).toMatchObject({
        outcome: "failed",
        told: [`${MINSU.id}:commented`],
      });
      state.failing = false;
      await onOwnWork(hook, { ...once, attempt: 2 });
      // Each reader has one message, with both pictures: the copies of the second try are its
      // own, those of the first left in the workspace, shared nowhere.
      expect(went).toEqual(["D0U0MINSU01:2", "D0U0JIHYE01:2"]);
      expect(followed(slack)).toHaveLength(0);
      expect(ctx.all("deliveries")).toHaveLength(1);
      expect(ctx.all("deliveries")[0]?.data).toMatchObject({ outcome: "sent", note: "told:2" });
    },
  );

  it("keeps naming the pictures in the day's message, and reads none for it", async () => {
    let at = NOW;
    const { hook, slack, ctx, reads } = await readyWith(kept(said), { now: () => at });
    await notify.run(ctx, { cadence: "daily", at: "11:00" });
    await onOwnWork(hook, commented());
    at = new Date(NOW.getTime() + 60 * MINUTE);
    await day.run(hook);
    expect(reads).toEqual([]);
    expect(slack.calls.filter((call) => call.method.startsWith("files."))).toEqual([]);
    expect(slack.of("chat.postMessage")).toHaveLength(1);
    expect(blocksOf(slack.of("chat.postMessage")[0])).not.toContain("slack_file");
  });

  it("reads the files as data: an entry that is no file of the console's is asked for nowhere", async () => {
    const png = { name: "shot.png", size: 11, contentType: "image/png", sha256: "a" };
    const { hook, slack, reads } = await readyWith(
      kept({
        comment: {
          body: BODY,
          files: [
            null,
            "shot.png",
            { id: "../../files/shot.png", file: png },
            { id: "<!channel>", file: png },
            { id: "", file: png },
            { id: 12, file: png },
            { id: `${SHOT.id}\n`, file: png },
            { id: SHOT.id, file: null },
            { id: SHOT.id, file: { ...png, name: 7 } },
            { id: SHOT.id, file: { ...png, size: -1 } },
            { id: SHOT.id, file: { ...png, contentType: `image/png;${"x".repeat(200)}` } },
            { id: SHOT.id, file: { ...png, contentType: "text/html" } },
          ],
        },
      }),
    );
    await onOwnWork(hook, commented());
    expect(reads).toEqual([]);
    expect(slack.calls.filter((call) => call.method.startsWith("files."))).toEqual([]);
    expect(drawnIn(slack.of("chat.postMessage")[0])[1]).toEqual(words(NAMED));
  });

  it("says a picture's name as words, whatever markup it holds, where it shows it and where it names it", async () => {
    const LOUD = listed("e6", "<!channel> *loud*.png");
    const loud = {
      comment: {
        body: "See ![](<!channel>%20*loud*.png)\n\n![](<!channel>%20*loud*.png)",
        files: [LOUD],
      },
    };
    const { hook, slack } = await readyWith(kept(loud));
    await onOwnWork(hook, commented());
    const blocks = drawnIn(slack.of("chat.postMessage")[0]);
    // Named within a line, escaped; shown under a title Slack reads as plain words.
    expect(blocks.slice(1, 3)).toEqual([
      words("See [그림: &lt;!channel&gt; *loud*.png]"),
      image("F0FILE1001", "<!channel> *loud*.png"),
    ]);
    const markup = blocks
      .filter((block) => block.type !== "image")
      .map((block) => JSON.stringify(block))
      .join("\n");
    expect(markup).not.toContain("<!channel>");
    expect(slack.of("files.getUploadURLExternal")[0]?.params).toMatchObject({
      filename: "<!channel> *loud*.png",
    });
    const off = await readyWith(kept(loud), { capabilities: undefined });
    await onOwnWork(off.hook, commented());
    expect(blocksOf(off.slack.of("chat.postMessage")[0])).not.toContain("<!channel>");
  });

  it.each([
    ["ten pictures", 10, 10],
    ["an eleventh", 11, 10],
  ])("shows ten pictures at most of those words place: %s", async (_what, count, shown) => {
    const artifacts = Array.from({ length: count }, (_, at) =>
      listed((0x1000 + at).toString(16), `p${at}.png`),
    );
    const summary = artifacts.map(({ file }) => `![](${file.name})`).join(" ");
    const { hook, slack, reads } = await readyWith(
      kept({ run: { summary, artifacts } }, () => AS_PNG),
    );
    await onOwnWork(hook, handedIn());
    expect(reads).toHaveLength(shown);
    expect(slack.of("files.getUploadURLExternal")).toHaveLength(shown);
    const blocks = drawnIn(slack.of("chat.postMessage")[0]);
    expect(blocks.filter((block) => block.type === "image")).toHaveLength(shown);
    // Within what Slack takes of one message.
    expect(blocks.length).toBeLessThanOrEqual(50);
  });

  it.each([
    ["the tenth file of a comment", "comment", 9, 1],
    ["the eleventh", "comment", 10, 0],
    ["the fiftieth thing a run handed in", "run", 49, 1],
    ["the fifty-first", "run", 50, 0],
  ] as const)(
    "reads a list no further than the console lets it grow: %s",
    async (_what, of, at, shown) => {
      const files = Array.from({ length: at + 1 }, (_, index) =>
        index === at
          ? SHOT
          : listed((0x1000 + index).toString(16), `notes-${index}.pdf`, "text/plain"),
      );
      const { hook, slack } = await readyWith(
        kept(
          of === "comment"
            ? { comment: { body: "See ![After](shot.png)", files } }
            : { run: { summary: "Done: ![After](shot.png)", artifacts: files } },
        ),
      );
      await onOwnWork(hook, of === "comment" ? commented() : handedIn());
      expect(slack.of("files.getUploadURLExternal")).toHaveLength(shown);
    },
  );

  it("asks for ten pictures at most of a list longer than the console lets one grow", async () => {
    const files = Array.from({ length: 400 }, (_, at) =>
      listed((0x1000 + at).toString(16), `p${at}.png`),
    );
    const { hook, slack, reads } = await readyWith(
      kept({ comment: { body: "Pictures.", files } }, () => AS_PNG),
    );
    await onOwnWork(hook, commented());
    expect(reads).toHaveLength(10);
    expect(slack.of("files.getUploadURLExternal")).toHaveLength(10);
  });
});

describe("a message to someone the console knows no language of", () => {
  const quiet = [{ ...MINSU, language: null }, JIHYE, HANA];

  it("writes the day's message in the app's language, where the workspace has none set", async () => {
    let at = NOW;
    const { hook, slack, ctx } = await ready({ now: () => at, people: quiet });
    await notify.run(ctx, { cadence: "daily", at: "11:00" });
    await onOwnWork(hook, event("task.created", { taskId: task().id, number: 12 }, BOTH));
    at = new Date(NOW.getTime() + 60 * MINUTE);
    await day.run(hook);
    expect(slack.of("chat.postMessage").at(-1)?.params.text).toBe("오늘의 알림 1건");
  });

  it("writes of an account unheard in the app's language, where the workspace has none set", async () => {
    const { slack, after, stands, look } = await watched({ people: [...quiet, RUNNER] });
    await stands("unheard", "running");
    after(30);
    await look();
    expect(slack.of("chat.postMessage")[0]?.params.text).toContain("응답이 없습니다");
  });
});
