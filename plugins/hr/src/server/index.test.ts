import type { PluginCaller } from "@skillcdn/console/plugin";
import type { TestContext } from "@skillcdn/console/plugin/testing";
import { describe, expect, it } from "vitest";
import type { BalanceReport, ConfigReport, EntryView } from "../shared/contracts.js";
import plugin, {
  adjust,
  announcement,
  balance,
  cancel,
  collections,
  configQuery,
  configure,
  enroll,
  ledgerQuery,
  offboard,
  policy,
  request,
  reverse,
  runDaily,
  setup,
  type,
} from "./index.js";
import {
  ALICE,
  BOB,
  board,
  CONSOLE,
  contextWith,
  everyone,
  HR,
  idIn,
  KO_ALICE,
  KO_HR,
  korea,
  MANAGER,
  personOf,
  pluginFor,
  type RestPerson,
  restPerson,
} from "./test-fakes.js";

describe("what every member hears", () => {
  it("names nobody in an event, whatever HR and a person do of their leave", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard);
    const asked = await request.run(ctx.as(ALICE), { from: "2026-11-10", reason: "a surgery" });
    await cancel.run(ctx.as(ALICE), { id: idIn(asked), reason: "put off" });
    await request.run(ctx.as(MANAGER), { from: "2026-11-12", person: personOf(ALICE) });
    const line = await adjust.run(ctx, { person: personOf(ALICE), days: -1, note: "a correction" });
    await reverse.run(ctx, { line: idIn(line), note: "not that one" });
    await enroll.run(ctx, { person: personOf(ALICE), note: "for HR alone" });
    await policy.run(ctx, { key: "executives", preset: "manual" });
    await type.run(ctx, { key: "burnout", name: ["en=Burnout"], enabled: "off" });
    await configure.run(ctx, { "balance-visibility": "self" });
    await offboard.run(ctx, { person: personOf(ALICE), on: "2026-12-31" });
    const kinds = new Set(ctx.emitted.map((event) => event.kind));
    for (const kind of [
      "leave-requested",
      "leave-recorded",
      "balance-adjusted",
      "person-changed",
    ]) {
      expect(kinds).toContain(kind);
    }
    const heard = JSON.stringify(ctx.emitted.map((event) => event.data));
    for (const who of [ALICE, MANAGER, HR]) {
      expect(heard).not.toContain(personOf(who).id);
    }
    for (const word of ["executives", "burnout", "balanceVisibility", "surgery", "correction"]) {
      expect(heard).not.toContain(word);
    }
  });
});

describe("the language of what the plugin writes", () => {
  it("writes a decision in the language of whoever is to answer it", async () => {
    const theBoard = board();
    const people = everyone();
    people[1] = restPerson(MANAGER, { name: "민호", language: "ko" });
    const ctx = await korea(theBoard, {}, people);
    const result = await request.run(ctx.as(ALICE), { from: "2026-11-10", reason: "family" });
    const decision = theBoard.decisions.get(result.waiting ?? "");
    expect(decision?.question).toContain("휴가 결재");
    expect(decision?.question).toContain("연차");
    expect(decision?.body).toContain("사유: family");
    expect(decision?.options.map((option) => option.label)).toEqual(["승인", "반려"]);
    expect(result.text).toContain("Requested");
  });

  it("writes a task in HR's language, and refuses in the caller's", async () => {
    const theBoard = board();
    const people = everyone();
    people[0] = restPerson(HR, { name: "하나", language: "ko" });
    people[3] = restPerson(BOB, { status: "deactivated" });
    const ctx = contextWith(theBoard, people);
    await setup.run(ctx, { country: "kr" });
    await enroll.run(ctx, { person: personOf(BOB), leave: "on", "hired-on": "2024-01-10" });
    await runDaily(ctx.as(CONSOLE));
    expect(theBoard.tasks[0]?.title).toContain("퇴직");
    await expect(setup.run(ctx.as(KO_ALICE), { country: "kr" })).rejects.toMatchObject({
      code: "hr_only",
      message: expect.stringContaining("인사 담당"),
    });
  });

  it("names a policy from a preset and says it in the reader's language", async () => {
    const ctx = await korea(board());
    const english = (await balance.run(ctx.as(ALICE), {})) as BalanceReport;
    expect(english.policy?.name).toContain("Korea");
    expect(english.policy?.summary).toContain("hire anniversary");
    const korean = (await balance.run(ctx.as(KO_ALICE), {})) as BalanceReport;
    expect(korean.policy?.name).toContain("한국");
    expect(korean.policy?.summary).toContain("입사일 기준");
    await policy.run(ctx.as(KO_HR), { key: "kr-statutory", name: "우리 규정" });
    const renamed = (await balance.run(ctx.as(ALICE), {})) as BalanceReport;
    expect(renamed.policy?.name).toBe("우리 규정");
  });

  it("says the ledger's own lines in the reader's language", async () => {
    const ctx = await korea(board());
    const lines = (await ledgerQuery.run(ctx.as(KO_ALICE), {})) as EntryView[];
    expect(lines.map((line) => line.note).join(" ")).toContain("기간이 시작되며 받은 일수");
    expect(lines.every((line) => !line.note.startsWith("~"))).toBe(true);
  });
});

describe("the workspace's language", () => {
  /** A directory where nobody chose a language of their own. */
  const unspoken = (): RestPerson[] => everyone().map((person) => ({ ...person, language: null }));

  it("is what the plugin writes to whoever has none of their own, once an administrator set it", async () => {
    const theBoard = board();
    const people = unspoken();
    const ctx = contextWith(theBoard, people, { language: "ko" });
    await setup.run(ctx, { country: "kr" });
    await enroll.run(ctx, { person: personOf(ALICE), leave: "on", "hired-on": "2025-03-15" });
    const made = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    expect(theBoard.decisions.get(made.waiting ?? "")?.question).toContain("휴가 결재");
    expect(made.text).toContain("Requested");
    const report = (await configQuery.run(ctx, {})) as ConfigReport;
    expect(report).toMatchObject({ language: "ko", languageSet: true });
  });

  it("leaves the caller's language for whoever has none, where nobody set the workspace's", async () => {
    const theBoard = board();
    const people = unspoken();
    const ctx = contextWith(theBoard, people);
    await setup.run(ctx, { country: "kr" });
    await enroll.run(ctx, { person: personOf(ALICE), leave: "on", "hired-on": "2025-03-15" });
    const made = await request.run(ctx.as(KO_ALICE), { from: "2026-11-10" });
    expect(theBoard.decisions.get(made.waiting ?? "")?.question).toContain("휴가 결재");
    expect(made.text).toContain("신청했습니다");
    const english = await request.run(ctx.as(ALICE), { from: "2026-11-12" });
    expect(theBoard.decisions.get(english.waiting ?? "")?.question).not.toContain("휴가 결재");
  });

  it("writes HR's task from the daily job in it, for HR who has none", async () => {
    const theBoard = board();
    const people = unspoken().map((person) =>
      person.login === "bob" ? restPerson(BOB, { status: "deactivated", language: null }) : person,
    );
    const ctx = contextWith(theBoard, people, { language: "ko" });
    await setup.run(ctx, { country: "kr" });
    await enroll.run(ctx, { person: personOf(BOB), leave: "on", "hired-on": "2024-01-10" });
    await runDaily(ctx.as(CONSOLE));
    expect(theBoard.tasks[0]?.title).toContain("퇴직");
  });
});

describe("what is HR's alone", () => {
  const PICTURE = { handle: "h", name: "a.png", type: "image/png", bytes: 10 };
  interface Made {
    /** A line of Alice's ledger HR wrote by hand. */
    readonly line: string;
    /** A draft of an announcement. */
    readonly draft: string;
  }
  /** Every command that is HR's alone, with arguments HR would be heard with. */
  const COMMANDS: Record<string, (made: Made) => Record<string, unknown>> = {
    setup: () => ({ country: "us" }),
    configure: () => ({ "backdating-days": 1 }),
    enroll: () => ({ person: personOf(BOB), leave: "on", "hired-on": "2026-01-01" }),
    offboard: () => ({ person: personOf(ALICE), on: "2026-12-31" }),
    adjust: () => ({ person: personOf(ALICE), days: 1, note: "more" }),
    accrue: () => ({}),
    recount: () => ({ person: personOf(ALICE) }),
    reverse: ({ line }) => ({ line, note: "not so" }),
    policy: () => ({ key: "kr-statutory", name: "Renamed" }),
    type: () => ({ key: "annual", color: 2 }),
    holiday: () => ({ day: "2026-12-24", name: ["en=Eve"] }),
    "generate-holidays": () => ({ year: 2028 }),
    announcement: ({ draft }) => ({ id: draft, publish: true }),
    "announcement-picture": ({ draft }) => ({ id: draft, picture: PICTURE }),
  };
  /** Every query that is HR's alone. */
  const QUERIES: Record<string, Record<string, unknown>> = {
    policies: {},
    presets: {},
    config: {},
    export: { year: 2026 },
  };
  /** What a member runs too: each refuses by its own rules what is not theirs, in its own tests. */
  const OPEN = {
    commands: ["request", "cancel"],
    queries: [
      "balance",
      "preview",
      "requests",
      "request-view",
      "calendar",
      "people",
      "types",
      "holidays",
      "ledger",
      "overview",
      "announcements",
      "announcement-view",
    ],
  };
  const OTHERS: [string, PluginCaller][] = [
    ["a member", ALICE],
    ["a manager", MANAGER],
    ["a plugin calling for a member", pluginFor(ALICE)],
  ];
  type Operation = { run(ctx: TestContext, args: never): Promise<unknown> };
  const commandOf = (name: string) => (plugin.commands as Record<string, Operation>)[name];
  const queryOf = (name: string) => (plugin.queries as Record<string, Operation>)[name];

  async function prepared(): Promise<{ ctx: TestContext; made: Made }> {
    const ctx = await korea(board());
    const line = idIn(await adjust.run(ctx, { person: personOf(ALICE), days: 1, note: "a gift" }));
    const draft = idIn(await announcement.run(ctx, { title: "Year-end party", body: "Friday." }));
    return { ctx, made: { line, draft } };
  }

  it("is said of every command and query by name, so that a new one is HR's alone or open on purpose", () => {
    expect(Object.keys(plugin.commands).sort()).toEqual(
      [...Object.keys(COMMANDS), ...OPEN.commands].sort(),
    );
    expect(Object.keys(plugin.queries).sort()).toEqual(
      [...Object.keys(QUERIES), ...OPEN.queries].sort(),
    );
  });

  it.each(Object.keys(COMMANDS))(
    "refuses the command %s to a member, a manager and a plugin calling for one, and writes nothing",
    async (name) => {
      const { ctx, made } = await prepared();
      const records = () => JSON.stringify(collections.map((one) => ctx.all(one.name)));
      const before = records();
      const said = ctx.emitted.length;
      for (const [, who] of OTHERS) {
        await expect(
          commandOf(name)?.run(ctx.as(who), COMMANDS[name]?.(made) as never),
        ).rejects.toMatchObject({ code: "hr_only" });
      }
      expect(records()).toBe(before);
      expect(ctx.emitted).toHaveLength(said);
      // HR is heard with the same words, so the refusal was of the caller and not of the call.
      await expect(
        commandOf(name)?.run(ctx, COMMANDS[name]?.(made) as never),
      ).resolves.toBeTruthy();
    },
  );

  it.each(Object.keys(QUERIES))(
    "refuses the query %s to a member, a manager and a plugin calling for one",
    async (name) => {
      const { ctx } = await prepared();
      for (const [, who] of OTHERS) {
        await expect(queryOf(name)?.run(ctx.as(who), QUERIES[name] as never)).rejects.toMatchObject(
          { code: "hr_only" },
        );
      }
      await expect(queryOf(name)?.run(ctx, QUERIES[name] as never)).resolves.toBeTruthy();
    },
  );
});
