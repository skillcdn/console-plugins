import { describe, expect, it } from "vitest";
import type {
  BalanceReport,
  ConfigReport,
  PolicyView,
  PresetView,
  RequestPreview,
} from "../../shared/contracts.js";
import {
  balance,
  configQuery,
  configure,
  enroll,
  generateHolidays,
  holiday,
  holidaysQuery,
  policiesQuery,
  policy,
  presetsQuery,
  preview,
  runDaily,
  setup,
  type,
  typesQuery,
} from "../index.js";
import {
  ALICE,
  BOB,
  board,
  byCalendarYear,
  CONSOLE,
  clockAt,
  contextWith,
  everyone,
  KO_ALICE,
  KO_HR,
  korea,
  lineWith,
  MANAGER_THEN_HR,
  personOf,
} from "../test-fakes.js";

describe("setup", () => {
  it("writes the kinds of leave, a default policy from the country's preset and the holidays of this and next year", async () => {
    const ctx = contextWith(board());
    const result = await setup.run(ctx, { country: "kr" });
    expect(result.text).toContain("5 kinds of leave");
    expect(ctx.all("types").map((record) => record.data.key)).toEqual(
      expect.arrayContaining(["annual", "sick", "unpaid", "family", "compensatory"]),
    );
    expect(ctx.all("policies")).toHaveLength(1);
    expect(ctx.all("policies")[0]?.data).toMatchObject({
      key: "kr-statutory",
      isDefault: true,
      basis: "anniversary",
    });
    const years = new Set(ctx.all("holidays").map((record) => record.data.year));
    expect([...years].sort()).toEqual([2026, 2027]);
    const again = await setup.run(ctx, { country: "kr" });
    expect(again.data).toMatchObject({ types: 0, holidays: 0 });
  });

  it("starts the US from accrual, or from front-loading by anniversary when asked", async () => {
    const ctx = contextWith(board());
    await setup.run(ctx, { country: "us" });
    expect(ctx.all("policies")[0]?.data).toMatchObject({
      key: "us-accrual",
      accrual: "biweekly",
      carryOver: "all",
    });
    const sick = ctx.all("types").find((record) => record.data.key === "sick");
    expect(sick?.data).toMatchObject({ balance: "own", allowance: 5 });
  });

  // The command takes no preset: every country and basis it takes has one, so none is unknown.
  it.each([
    ["Korea", { country: "kr" }, "kr-statutory", "anniversary"],
    [
      "Korea by the anniversary",
      { country: "kr", basis: "anniversary" },
      "kr-statutory",
      "anniversary",
    ],
    ["Korea by the fiscal year", { country: "kr", basis: "fiscal" }, "kr-fiscal-year", "fixed"],
    ["the US", { country: "us" }, "us-accrual", "fixed"],
    ["the US by the fiscal year", { country: "us", basis: "fiscal" }, "us-accrual", "fixed"],
    [
      "the US by the anniversary",
      { country: "us", basis: "anniversary" },
      "us-frontloaded",
      "anniversary",
    ],
  ] as const)(
    "takes for %s the preset of the country and the basis",
    async (_what, args, key, basis) => {
      const ctx = contextWith(board());
      await setup.run(ctx, args);
      expect(ctx.all("policies").map((record) => record.data)).toEqual([
        expect.objectContaining({ key, preset: key, basis, isDefault: true }),
      ]);
    },
  );

  it("is HR's alone", async () => {
    const ctx = contextWith(board());
    await expect(setup.run(ctx.as(ALICE), { country: "kr" })).rejects.toMatchObject({
      code: "hr_only",
    });
  });

  // Today and every notice time follow the workspace's zone, so a zone nobody chose is said.
  it.each([
    ["names a zone the workspace keeps", {}, "Time zone: Asia/Seoul.", false],
    [
      "names UTC where an administrator chose it",
      { timeZone: "UTC", timeZoneSet: true },
      "Time zone: UTC.",
      false,
    ],
    [
      "says how to set a zone where nobody did, and that it counts on UTC until then",
      { timeZone: "UTC" },
      "Time zone: none is set, so UTC.",
      true,
    ],
  ])("%s", async (_name, around, sentence, hint) => {
    const result = await setup.run(contextWith(board(), everyone(), around), { country: "kr" });
    expect(result.text).toContain(sentence);
    expect(result.text.includes("console workspace edit --time-zone")).toBe(hint);
  });
});

describe("the configuration", () => {
  it("answers the defaults until it is written, and keeps what is given", async () => {
    const ctx = contextWith(board());
    const before = (await configQuery.run(ctx, {})) as ConfigReport;
    expect(before).toMatchObject({ version: 0, ready: false });
    expect(before.config.line).toEqual([{ sources: ["manager"], people: [], mode: "any" }]);
    await setup.run(ctx, { country: "kr" });
    await configure.run(ctx, {
      "backdating-days": 10,
      "work-days": ["tue", "mon"],
    });
    const after = (await configQuery.run(ctx, {})) as ConfigReport;
    expect(after.ready).toBe(true);
    expect(after).toMatchObject({ language: "en", languageSet: false, timeZone: "Asia/Seoul" });
    expect(after.config).toMatchObject({
      backdatingDays: 10,
      workDays: ["mon", "tue"],
      holidayCalendar: "kr",
    });
    expect(ctx.all("config")).toHaveLength(1);
  });

  it("refuses a line that does not fit, and one that names what does not exist", async () => {
    const ctx = await korea(board());
    const bad = [
      "not json",
      "[".repeat(5000),
      '{"a":1}',
      lineWith([{ sources: [], people: [], mode: "any" }]),
      lineWith([{ sources: ["nobody"], people: [], mode: "any" }]),
      lineWith([{ sources: ["line"], people: [], mode: "any" }]),
      lineWith([{ sources: ["hr"], people: [], mode: "some" }]),
      lineWith(Array.from({ length: 6 }, () => ({ sources: ["hr"], people: [], mode: "any" }))),
      lineWith([
        { sources: ["hr"], people: ["00000000-0000-7000-8000-00000000dead"], mode: "any" },
      ]),
    ];
    for (const line of bad) {
      await expect(configure.run(ctx, { line })).rejects.toMatchObject({ code: "config" });
    }
    await expect(
      configure.run(ctx, {
        rules: lineWith([
          {
            name: "x",
            kinds: ["nope"],
            daysAtLeast: null,
            lateOnly: false,
            steps: [],
          },
        ]),
      }),
    ).rejects.toMatchObject({ code: "unknown_type" });
  });

  it("takes a line of five steps and an exception of five, and refuses a sixth of either", async () => {
    const ctx = await korea(board());
    const stepsOf = (count: number) =>
      Array.from({ length: count }, () => ({ sources: ["hr"], people: [], mode: "any" }));
    const exceptionOf = (count: number) =>
      lineWith([
        { name: "Long leave", kinds: [], daysAtLeast: 5, lateOnly: false, steps: stepsOf(count) },
      ]);
    await configure.run(ctx, { line: lineWith(stepsOf(5)), rules: exceptionOf(5) });
    const kept = ((await configQuery.run(ctx, {})) as ConfigReport).config;
    expect(kept.line).toHaveLength(5);
    expect(kept.rules.map((rule) => rule.steps.length)).toEqual([5]);
    await expect(configure.run(ctx, { line: lineWith(stepsOf(6)) })).rejects.toMatchObject({
      code: "config",
    });
    await expect(configure.run(ctx, { rules: exceptionOf(6) })).rejects.toMatchObject({
      code: "config",
    });
    expect(((await configQuery.run(ctx, {})) as ConfigReport).config).toEqual(kept);
  });

  it("names the calendar the daily job and generate-holidays write from, and none stops both", async () => {
    const clock = clockAt("2026-11-06");
    const ctx = contextWith(board(), everyone(), { now: clock.now });
    const written = () =>
      [
        ...new Set(
          ctx.all("holidays").map((record) => `${record.data.source} ${record.data.year}`),
        ),
      ].sort();
    await configure.run(ctx, { "holiday-calendar": "us" });
    expect(((await configQuery.run(ctx, {})) as ConfigReport).config.holidayCalendar).toBe("us");
    // Late in a year the job writes that year's and the next; the command, the year it is given.
    await runDaily(ctx.as(CONSOLE));
    await generateHolidays.run(ctx, { year: 2028 });
    expect(written()).toEqual(["us 2026", "us 2027", "us 2028"]);
    await configure.run(ctx, { "holiday-calendar": "none" });
    await expect(generateHolidays.run(ctx, { year: 2029 })).rejects.toMatchObject({
      code: "no_calendar",
    });
    // Two years on, the year ahead is nobody's to write.
    clock.set("2028-11-06");
    expect((await runDaily(ctx.as(CONSOLE))).holidays).toBe(0);
    expect(written()).toEqual(["us 2026", "us 2027", "us 2028"]);
  });

  it.each([
    ["a country it has no calendar of", "fr"],
    ["one it has, in capitals", "KR"],
    ["no word", ""],
    ["a word past any length", "x".repeat(30_000)],
    ["a list of them", ["kr", "us"]],
    ["a number", 1],
  ])(
    "refuses for the holiday calendar %s, and keeps the one that stood",
    async (_what, calendar) => {
      const ctx = await korea(board());
      const before = JSON.stringify(ctx.all("config"));
      const said = ctx.emitted.length;
      await expect(
        configure.run(ctx, { "holiday-calendar": calendar as never }),
      ).rejects.toMatchObject({
        code: "plugin.invalid_args",
        message: expect.stringContaining("holidayCalendar"),
      });
      expect(JSON.stringify(ctx.all("config"))).toBe(before);
      expect(ctx.emitted).toHaveLength(said);
    },
  );

  it("is HR's alone", async () => {
    const ctx = await korea(board());
    await expect(configure.run(ctx.as(ALICE), { "backdating-days": 3 })).rejects.toMatchObject({
      code: "hr_only",
    });
    await expect(configQuery.run(ctx.as(ALICE), {})).rejects.toMatchObject({ code: "hr_only" });
  });
});

describe("policies, kinds and holidays", () => {
  it("writes a policy from a preset with overrides, and refuses malformed tiers", async () => {
    const ctx = contextWith(board());
    await setup.run(ctx, { country: "kr" });
    await policy.run(ctx, {
      key: "generous",
      preset: "kr-fiscal-year",
      "first-period": "full",
      tiers: "1:15,3:16,5:20",
      "carry-over": "upTo",
      "carry-over-days": 5,
      default: true,
    });
    const saved = ctx.all("policies").find((record) => record.data.key === "generous");
    expect(saved?.data).toMatchObject({
      firstPeriod: "full",
      carryOver: "upTo",
      carryOverDays: 5,
      isDefault: true,
      tiers: [
        { fromYears: 1, days: 15 },
        { fromYears: 3, days: 16 },
        { fromYears: 5, days: 20 },
      ],
    });
    expect(
      ctx.all("policies").find((record) => record.data.key === "kr-statutory")?.data.isDefault,
    ).toBe(false);
    await expect(policy.run(ctx, { key: "bad", tiers: "one:15" })).rejects.toMatchObject({
      code: "tiers",
    });
    await expect(policy.run(ctx, { key: "bad", "carry-over": "upTo" })).rejects.toMatchObject({
      code: "carry_over",
    });
    await expect(policy.run(ctx, { key: "Bad Key" })).rejects.toMatchObject({ code: "key" });
    await expect(policy.run(ctx.as(ALICE), { key: "x" })).rejects.toMatchObject({
      code: "hr_only",
    });
    expect(
      ((await presetsQuery.run(ctx, {})) as PresetView[]).map((preset) => preset.key),
    ).toContain("kr-statutory");
    await expect(presetsQuery.run(ctx.as(ALICE), {})).rejects.toMatchObject({ code: "hr_only" });
  });

  it("writes a kind of leave with names by language, and keeps annual leave on the policy's balance", async () => {
    const ctx = contextWith(board());
    await setup.run(ctx, { country: "kr" });
    await type.run(ctx, {
      key: "study",
      name: ["en=Study leave", "ko=학습 휴가"],
      balance: "own",
      allowance: 3,
      auto: "always",
    });
    const study = ctx.all("types").find((record) => record.data.key === "study");
    expect(study?.data).toMatchObject({
      name: { en: "Study leave", ko: "학습 휴가" },
      balance: "own",
      allowance: 3,
      autoApprove: { mode: "always", days: 0 },
    });
    await expect(type.run(ctx, { key: "annual", balance: "none" })).rejects.toMatchObject({
      code: "balance",
    });
    await expect(type.run(ctx, { key: "annual", enabled: "off" })).rejects.toMatchObject({
      code: "enabled",
    });
    await expect(type.run(ctx, { key: "new", name: ["Study"] })).rejects.toMatchObject({
      code: "name",
    });
    const visible = (await typesQuery.run(ctx.as(ALICE), {})) as { key: string }[];
    expect(visible.map((type) => type.key)).toContain("study");
  });

  it("writes and removes the organization's holidays, and a year from a calendar", async () => {
    const ctx = contextWith(board());
    await holiday.run(ctx, { day: "2026-12-31", name: ["en=Year-end day", "ko=종무식"] });
    expect(ctx.all("holidays")).toHaveLength(1);
    const result = await generateHolidays.run(ctx, { year: 2027, calendar: "kr" });
    expect(result.data).toMatchObject({ written: expect.any(Number) });
    expect(await holidaysQuery.run(ctx.as(ALICE), { year: 2026 })).toEqual(
      expect.arrayContaining([expect.objectContaining({ on: "2026-12-31", kind: "company" })]),
    );
    expect(
      ((await holidaysQuery.run(ctx.as(ALICE), { year: 2027 })) as unknown[]).length,
    ).toBeGreaterThan(15);
    await holiday.run(ctx, { day: "2026-12-31", remove: true });
    expect(((await holidaysQuery.run(ctx.as(ALICE), { year: 2026 })) as unknown[]).length).toBe(0);
    await expect(generateHolidays.run(ctx, { year: 2040, calendar: "kr" })).rejects.toMatchObject({
      code: "no_year",
    });
    await expect(generateHolidays.run(ctx, { year: 2027 })).rejects.toMatchObject({
      code: "no_calendar",
    });
  });

  it("lists the policies whole for HR, the default first, each with the people it holds", async () => {
    const ctx = await korea(board());
    await policy.run(ctx, { key: "executives", preset: "manual" });
    const held = async () =>
      ((await policiesQuery.run(ctx, {})) as PolicyView[]).map((one) => [
        one.policy.key,
        one.people,
      ]);
    // Someone with no policy of their own is held by the default.
    expect(await held()).toEqual([
      ["kr-statutory", 1],
      ["executives", 0],
    ]);
    await enroll.run(ctx, { person: personOf(ALICE), policy: "executives" });
    expect(await held()).toEqual([
      ["kr-statutory", 0],
      ["executives", 1],
    ]);
  });

  it("refuses a start of the year that is no day, a key of no shape, a kind or a holiday with no name, and a week of no working days", async () => {
    const ctx = await korea(board());
    const records = () =>
      JSON.stringify(["policies", "types", "holidays", "config"].map((name) => ctx.all(name)));
    const before = records();
    for (const start of ["1-1", "13-01", "02-30", "00-10"]) {
      await expect(policy.run(ctx, { key: "kr-statutory", start })).rejects.toMatchObject({
        code: "start",
      });
    }
    await expect(type.run(ctx, { key: "Not A Key", name: ["en=X"] })).rejects.toMatchObject({
      code: "key",
    });
    await expect(type.run(ctx, { key: "outing" })).rejects.toMatchObject({ code: "name" });
    await expect(holiday.run(ctx, { day: "2026-12-24" })).rejects.toMatchObject({ code: "name" });
    await expect(configure.run(ctx, { "work-days": [] })).rejects.toMatchObject({
      code: "config",
    });
    expect(records()).toBe(before);
  });

  it("takes a policy of forty tiers, and refuses one more, none, and a year said twice", async () => {
    const ctx = await korea(board());
    const tiersOf = (count: number) =>
      Array.from({ length: count }, (_, year) => `${year}:15`).join(",");
    for (const tiers of [tiersOf(41), " , ", "1:15,3:16,1:17"]) {
      await expect(policy.run(ctx, { key: "kr-statutory", tiers })).rejects.toMatchObject({
        code: "tiers",
      });
    }
    await policy.run(ctx, { key: "kr-statutory", tiers: tiersOf(40) });
    const kept = ctx.all("policies").find((record) => record.data.key === "kr-statutory");
    expect(kept?.data.tiers).toHaveLength(40);
  });
});

describe("the words of a policy and of a kind of leave", () => {
  it("says unused days are paid where the policy pays them, and that they lapse where it does not", async () => {
    const ctx = await byCalendarYear(board());
    const paid = (await balance.run(ctx.as(ALICE), {})) as BalanceReport;
    expect(paid.policy?.summary).toContain("unused days are paid out at the period's end");
    const korean = (await balance.run(ctx.as(KO_ALICE), {})) as BalanceReport;
    expect(korean.policy?.summary).toContain("미사용분은 기간 끝에 수당으로 지급");
    await policy.run(ctx, { key: "kr-fiscal-year", payout: "off" });
    const lapsing = (await balance.run(ctx.as(ALICE), {})) as BalanceReport;
    expect(lapsing.policy?.summary).toContain("unused days expire at the period's end");
  });

  it("writes the days it asked for with the particle they take", async () => {
    const ctx = await byCalendarYear(board());
    const refused = (await preview.run(ctx.as(KO_ALICE), {
      from: "2026-11-09",
      to: "2026-12-04",
    })) as RequestPreview;
    expect(refused.refusal).toContain("20일을 신청했지만");
  });
});

describe("what a setting command reads back", () => {
  it("lists what the preset chose for the organization to compare, the line among it", async () => {
    const ctx = contextWith(board());
    const said = (await setup.run(ctx, { country: "kr", basis: "fiscal" })).text;
    expect(said).toContain("What the preset chose");
    expect(said).toContain("A year from 1/1");
    expect(said).toContain("someone hired within a period gets days prorated");
    expect(said).toContain("First year: a day for each month completed, 11 at most");
    expect(said).toContain(
      "Requested any time; every request goes to the line; a request for days gone by goes to the line, marked late.",
    );
    expect(said).toContain("Approval: 1. the person's manager.");
    expect(said).toContain("before enrolling anyone");
  });

  it("says a policy's first year and what is left at the period's end", async () => {
    const ctx = contextWith(board());
    await setup.run(ctx, { country: "kr", basis: "fiscal" });
    const said = (await policy.run(ctx, { key: "kr-fiscal-year", monthly: "off" })).text;
    expect(said).toContain("Policy kr-fiscal-year saved.");
    expect(said).toContain("First year: no monthly days.");
    expect(said).toContain("unused days are paid out");
  });

  it("says how a kind is taken, approval of a late request included", async () => {
    const ctx = contextWith(board());
    await setup.run(ctx, { country: "kr" });
    const always = await type.run(ctx, {
      key: "annual",
      notice: "sameDay",
      "notice-time": "09:00",
      late: "mark",
      auto: "always",
    });
    expect(always.text).toContain(
      "Requested by 09:00 the same day, Asia/Seoul time; approved as written, nobody asked; a later request is approved as written too, and marked late.",
    );
    const upTo = await type.run(ctx, { key: "annual", auto: "upTo", "auto-days": 30 });
    expect(upTo.text).toContain("approved as written in time up to 30 days");
    expect(upTo.text).toContain("a later request goes to the line, marked late");
    const refused = await type.run(ctx, { key: "annual", late: "refuse" });
    expect(refused.text).toContain("a later request is refused");
  });

  it("says what enrolling wrote, what is available, and where monthly days came from", async () => {
    const ctx = contextWith(board());
    await setup.run(ctx, { country: "kr" });
    const said = (
      await enroll.run(ctx, { person: personOf(ALICE), leave: "on", "hired-on": "2025-03-15" })
    ).text;
    expect(said).toContain("Written: 15 days granted, 11 days of first-year monthly days");
    expect(said).toContain("11 days paid out");
    expect(said).toContain("Available on 2026-11-06: 15 days.");
    expect(said).toContain("policy kr-statutory --monthly off, then recount alice");
    await policy.run(ctx, { key: "kr-statutory", monthly: "off" });
    const bob = (
      await enroll.run(ctx, { person: personOf(BOB), leave: "on", "hired-on": "2025-03-15" })
    ).text;
    expect(bob).toContain("Written: 15 days granted.");
    expect(bob).not.toContain("monthly");
  });

  it("says the line in words, its exceptions too", async () => {
    const ctx = contextWith(board());
    await setup.run(ctx, { country: "kr" });
    const said = await configure.run(ctx, {
      line: MANAGER_THEN_HR,
      rules: JSON.stringify([
        {
          name: "Long leave",
          kinds: [],
          daysAtLeast: 5,
          lateOnly: false,
          steps: [{ sources: ["manager", "manager"], people: [personOf(BOB).id], mode: "all" }],
        },
      ]),
    });
    expect(said.text).toContain("Approval: 1. the person's manager; 2. HR, any one of them.");
    expect(said.text).toContain(
      "Except Long leave (every kind, 5 days or more): 1. the person's manager and the manager above and BOB, each in turn.",
    );
    const none = await configure.run(ctx, { line: "[]" });
    expect(none.text).toContain("Approval: nobody");
  });

  it("reads back in the caller's language", async () => {
    const ctx = contextWith(board());
    const said = (await setup.run(ctx.as(KO_HR), { country: "kr" })).text;
    expect(said).toContain("프리셋이 고른 값입니다");
    expect(said).toContain("결재선: 1. 매니저.");
    expect(said).toContain("시간대: Asia/Seoul.");
  });
});
