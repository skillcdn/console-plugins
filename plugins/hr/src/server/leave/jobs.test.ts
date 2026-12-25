import type { PluginContext } from "@skillcdn/console/plugin";
import type { TestContext } from "@skillcdn/console/plugin/testing";
import { describe, expect, it } from "vitest";
import {
  cancel,
  enroll,
  offboard,
  onDecisionAnswered,
  onPersonDeactivated,
  policy,
  request,
  runDaily,
  setup,
} from "../index.js";
import {
  ALICE,
  annualCancelling,
  annualOf,
  approvedBy,
  BOB,
  type Board,
  board,
  CONSOLE,
  clockAt,
  consoleEvent,
  contextWith,
  deciderOf,
  eventFor,
  everyone,
  failingOnce,
  HR,
  korea,
  linesOf,
  MANAGER,
  MANAGER_THEN_HR,
  NOW,
  personOf,
  restPerson,
  stored,
} from "../test-fakes.js";

describe("the daily job", () => {
  it("writes what is due, turns off leave for a person deactivated in the console and asks HR to settle", async () => {
    const theBoard = board();
    const people = everyone();
    const ctx = contextWith(theBoard, people);
    await setup.run(ctx, { country: "kr" });
    await enroll.run(ctx, { person: personOf(ALICE), leave: "on", "hired-on": "2025-03-15" });
    await enroll.run(ctx, { person: personOf(BOB), leave: "on", "hired-on": "2024-01-10" });
    people[3] = restPerson(BOB, { status: "deactivated" });
    const outcome = await runDaily(ctx.as(CONSOLE));
    expect(outcome.people).toBe(2);
    expect(outcome.turnedOff).toBe(1);
    const bob = ctx.all("people").find((record) => record.data.personId === personOf(BOB).id);
    expect(bob?.data).toMatchObject({ leave: false, leftOn: "2026-11-01" });
    expect(theBoard.tasks.map((task) => task.title)).toEqual([expect.stringContaining("BOB left")]);
    expect(ctx.all("marks").some((mark) => mark.data.key === "daily:2026-11-06")).toBe(true);
    const again = await runDaily(ctx.as(CONSOLE));
    expect(again.written).toBe(0);
    expect(theBoard.tasks).toHaveLength(1);
  });

  it("reminds HR of days about to expire, once", async () => {
    const theBoard = board();
    const ctx = contextWith(theBoard);
    await setup.run(ctx, { country: "kr", basis: "fiscal" });
    // Hired long ago: 15 days granted 2026-01-01, expiring 2026-12-31; the second reminder is 61 days before, 2026-10-31.
    await policy.run(ctx, { key: "kr-fiscal-year", reminders: [183, 61] });
    await enroll.run(ctx, { person: personOf(ALICE), leave: "on", "hired-on": "2020-01-10" });
    const outcome = await runDaily(ctx.as(CONSOLE));
    expect(outcome.tasks).toBe(1);
    expect(theBoard.tasks[0]?.title).toContain("2026-12-31");
    expect(theBoard.tasks[0]?.body).toContain("ALICE");
    await runDaily(ctx.as(CONSOLE));
    expect(theBoard.tasks).toHaveLength(1);
  });

  it("asks HR to grant a manual period by hand, and writes next year's holidays late in the year", async () => {
    const theBoard = board();
    const ctx = contextWith(theBoard);
    await setup.run(ctx, { country: "kr" });
    await policy.run(ctx, {
      key: "by-hand",
      preset: "manual",
      basis: "fixed",
      start: "11-01",
      default: true,
    });
    await enroll.run(ctx, {
      person: personOf(ALICE),
      leave: "on",
      "hired-on": "2024-01-10",
      policy: "by-hand",
    });
    const outcome = await runDaily(ctx.as(CONSOLE));
    expect(theBoard.tasks.map((task) => task.title)).toEqual([
      expect.stringContaining("2026-11-01"),
    ]);
    expect(outcome.holidays).toBe(0);
    expect(ctx.all("marks").some((mark) => mark.data.key === "holidays:kr:2027")).toBe(true);
  });

  it("turns leave off the day after the last day HR wrote, and writes nothing for the person after it", async () => {
    const clock = clockAt("2026-11-06");
    const ctx = await korea(board(), {}, undefined, { now: clock.now });
    await offboard.run(ctx, { person: personOf(ALICE), on: "2026-11-30" });
    // On the last day itself the person is still here.
    clock.set("2026-11-30");
    expect((await runDaily(ctx.as(CONSOLE))).turnedOff).toBe(0);
    expect(ctx.all("people")[0]?.data).toMatchObject({ leave: true });
    clock.set("2026-12-01");
    expect((await runDaily(ctx.as(CONSOLE))).turnedOff).toBe(1);
    expect(ctx.all("people")[0]?.data).toMatchObject({ leave: false, leftOn: "2026-11-30" });
    // The fifteen days of the anniversary to come, 2027-03-15, are owed to nobody.
    const lines = ctx.all("ledger").length;
    clock.set("2027-03-20");
    expect((await runDaily(ctx.as(CONSOLE))).people).toBe(0);
    expect(ctx.all("ledger")).toHaveLength(lines);
  });

  it("writes on where the directory does not answer, looking for nobody who left, and says so", async () => {
    const theBoard = board();
    const people = everyone();
    const ctx = contextWith(theBoard, people);
    await setup.run(ctx, { country: "kr" });
    await enroll.run(ctx, { person: personOf(BOB), leave: "on", "hired-on": "2024-01-10" });
    people[3] = restPerson(BOB, { status: "deactivated" });
    theBoard.refuse.add("directory");
    const outcome = await runDaily(ctx.as(CONSOLE));
    expect(outcome).toMatchObject({ people: 1, turnedOff: 0 });
    expect(ctx.all("people")[0]?.data).toMatchObject({ leave: true });
    expect(ctx.logged.filter((entry) => entry.level === "warn")).toHaveLength(1);
  });

  it("takes today for the last day of a person the console deactivated without saying when", async () => {
    const theBoard = board();
    const people = everyone();
    const ctx = contextWith(theBoard, people);
    await setup.run(ctx, { country: "kr" });
    await enroll.run(ctx, { person: personOf(BOB), leave: "on", "hired-on": "2024-01-10" });
    people[3] = restPerson(BOB, { status: "deactivated", deactivatedAt: null });
    const outcome = await runDaily(ctx.as(CONSOLE));
    expect(outcome.turnedOff).toBe(1);
    expect(ctx.all("people")[0]?.data).toMatchObject({ leave: false, leftOn: "2026-11-06" });
    expect(theBoard.tasks).toHaveLength(1);
  });

  it("goes on where the board refuses a task, and says so", async () => {
    const theBoard = board();
    const people = everyone();
    const ctx = contextWith(theBoard, people);
    await setup.run(ctx, { country: "kr" });
    await enroll.run(ctx, { person: personOf(ALICE), leave: "on", "hired-on": "2025-03-15" });
    await enroll.run(ctx, { person: personOf(BOB), leave: "on", "hired-on": "2024-01-10" });
    people[3] = restPerson(BOB, { status: "deactivated" });
    theBoard.archived = true;
    const outcome = await runDaily(ctx.as(CONSOLE));
    // BOB's leave is off and the job went on to its end, though no task could be written.
    expect(outcome).toMatchObject({ people: 2, turnedOff: 1, tasks: 0 });
    expect(theBoard.tasks).toEqual([]);
    expect(ctx.logged.filter((line) => line.level === "warn")).toEqual([
      expect.objectContaining({
        message: "a task could not be written",
        fields: expect.objectContaining({ key: `left:${personOf(BOB).id}` }),
      }),
    ]);
    // The day is marked as run, and the task as not written.
    const keys = ctx.all("marks").map((mark) => mark.data.key);
    expect(keys).toContain("daily:2026-11-06");
    expect(keys).not.toContain(`left:${personOf(BOB).id}`);
  });

  it.each([
    ["the daily job finds that they left", "job"],
    ["the hook hears that they left", "hook"],
  ] as const)(
    "asks HR to settle a leaver once the board takes a task again, where %s",
    async (_what, by) => {
      const theBoard = board();
      const people = everyone();
      const clock = clockAt("2026-11-06");
      const ctx = contextWith(theBoard, people, { now: clock.now });
      await setup.run(ctx, { country: "kr" });
      await enroll.run(ctx, { person: personOf(BOB), leave: "on", "hired-on": "2024-01-10" });
      people[3] = restPerson(BOB, { status: "deactivated" });
      // The board refuses the task on the day BOB is found to have left.
      theBoard.archived = true;
      if (by === "job") {
        expect(await runDaily(ctx.as(CONSOLE))).toMatchObject({ turnedOff: 1, tasks: 0 });
      } else {
        await onPersonDeactivated(
          ctx.as(CONSOLE),
          consoleEvent("person.deactivated", { login: "bob" }),
        );
      }
      expect(ctx.all("people")[0]?.data).toMatchObject({ leave: false, leftOn: "2026-11-01" });
      // Refused the day after too: the task waits, as one chore.
      clock.set("2026-11-07");
      expect((await runDaily(ctx.as(CONSOLE))).tasks).toBe(0);
      expect(ctx.all("chores")).toHaveLength(1);
      // Restored, and the days go by: the task is written at the next run, and at no run after it.
      theBoard.archived = false;
      const written: number[] = [];
      for (const day of ["2026-11-08", "2026-11-09"]) {
        clock.set(day);
        written.push((await runDaily(ctx.as(CONSOLE))).tasks);
      }
      expect(written).toEqual([1, 0]);
      expect(theBoard.tasks.map((task) => task.title)).toEqual([
        expect.stringContaining("BOB left"),
      ]);
    },
  );

  it.each([
    ["2026-11-07", 1],
    ["2026-11-08", 0],
  ])(
    "asks for a manual period through its sixth day after it began: on %s, %i",
    async (today, tasks) => {
      const theBoard = board();
      const ctx = contextWith(theBoard, everyone(), { now: clockAt(today).now });
      await setup.run(ctx, { country: "kr" });
      await policy.run(ctx, {
        key: "by-hand",
        preset: "manual",
        basis: "fixed",
        start: "11-01",
        default: true,
      });
      await enroll.run(ctx, {
        person: personOf(ALICE),
        leave: "on",
        "hired-on": "2024-01-10",
        policy: "by-hand",
      });
      await runDaily(ctx.as(CONSOLE));
      expect(theBoard.tasks).toHaveLength(tasks);
    },
  );

  // Hired long ago: the days granted 2026-01-01 expire 2026-12-31, and the reminder of 61 days
  // before is due 2026-10-31.
  it.each([
    ["2026-10-30", 0],
    ["2026-10-31", 1],
    ["2026-11-06", 1],
    ["2026-11-07", 0],
  ])(
    "reminds HR of days about to expire from the day a reminder is due through the sixth after it: on %s, %i",
    async (today, tasks) => {
      const theBoard = board();
      const ctx = contextWith(theBoard, everyone(), { now: clockAt(today).now });
      await setup.run(ctx, { country: "kr", basis: "fiscal" });
      await policy.run(ctx, { key: "kr-fiscal-year", reminders: [61] });
      await enroll.run(ctx, { person: personOf(ALICE), leave: "on", "hired-on": "2020-01-10" });
      await runDaily(ctx.as(CONSOLE));
      expect(theBoard.tasks.filter((task) => task.title.includes("2026-12-31"))).toHaveLength(
        tasks,
      );
    },
  );

  // The same days, expiring 2026-12-31, their reminder of 61 days before due 2026-10-31.
  it.each([
    ["on the day it is due", 61, "2026-10-31", "(61 days from now)"],
    ["six days after it was due", 61, "2026-11-06", "(55 days from now)"],
    ["the day before they expire", 1, "2026-12-30", "(1 day from now)"],
    ["on the day they expire, a reminder of three days late", 3, "2026-12-31", "(today)"],
  ])(
    "says in a reminder how many days are left as it is written: %s",
    async (_when, before, today, left) => {
      const theBoard = board();
      const ctx = contextWith(theBoard, everyone(), { now: clockAt(today).now });
      await setup.run(ctx, { country: "kr", basis: "fiscal" });
      await policy.run(ctx, { key: "kr-fiscal-year", reminders: [before] });
      await enroll.run(ctx, { person: personOf(ALICE), leave: "on", "hired-on": "2020-01-10" });
      await runDaily(ctx.as(CONSOLE));
      const [reminder] = theBoard.tasks.filter((task) => task.title.includes("2026-12-31"));
      expect(reminder?.body).toContain(left);
    },
  );
});

// The board dates every answer 2026-11-06T01:00:00.000Z, an hour after NOW: the job leaves an
// answer alone for an hour, so these tests run it the day after unless they try that hour.
describe("the daily job, for a request left half done", () => {
  const DAY_AFTER = "2026-11-07";

  /** Alice's leave of two days waiting for Minho's answer, on a clock the test moves. */
  async function waiting(config: Parameters<typeof korea>[1] = {}) {
    const theBoard = board();
    const clock = clockAt("2026-11-06");
    const ctx = await korea(theBoard, config, undefined, { now: clock.now });
    const made = await request.run(ctx.as(ALICE), { from: "2026-11-10", to: "2026-11-11" });
    return { theBoard, clock, ctx, decisionId: made.waiting ?? "" };
  }

  /** Leave approved by Minho's decision that took no days: the ledger refused every delivery. */
  async function approvedWithNoDays(theBoard: Board, ctx: TestContext, decisionId: string) {
    theBoard.answer(decisionId, "approve", MANAGER);
    await expect(
      onDecisionAnswered(failingOnce(ctx.as(CONSOLE), "ledger", "create"), eventFor(decisionId)),
    ).rejects.toMatchObject({ code: "plugin.unavailable" });
    expect(stored(ctx).state).toBe("approved");
    expect(linesOf(ctx, "use")).toEqual([]);
  }

  const said = (ctx: TestContext, kind: string) =>
    ctx.emitted.filter((event) => event.kind === kind);

  it("settles an answer the hook never heard: approved, the days taken and said, once", async () => {
    const { theBoard, clock, ctx, decisionId } = await waiting();
    theBoard.answer(decisionId, "approve", MANAGER, "enjoy");
    clock.set(DAY_AFTER);
    expect((await runDaily(ctx.as(CONSOLE))).finished).toBe(1);
    expect(stored(ctx)).toMatchObject({
      state: "approved",
      decidedBy: personOf(MANAGER).id,
      // When it was answered, not when the job found it.
      decidedAt: "2026-11-06T01:00:00.000Z",
      note: "enjoy",
    });
    expect((await runDaily(ctx.as(CONSOLE))).finished).toBe(0);
    expect(linesOf(ctx, "use").map((line) => line.data)).toEqual([
      expect.objectContaining({ days: -2, by: personOf(MANAGER).id }),
    ]);
    expect((await annualOf(ctx, ALICE)).available).toBe(13);
    expect(said(ctx, "leave-approved")).toHaveLength(1);
  });

  // A request a version before this one left waiting: the answer could not be written on it.
  it("settles an answer whose words and note are more than a request keeps, which no delivery could write", async () => {
    const { theBoard, clock, ctx, decisionId } = await waiting();
    theBoard.answer(decisionId, "own", MANAGER, "n".repeat(2000));
    clock.set(DAY_AFTER);
    expect((await runDaily(ctx.as(CONSOLE))).finished).toBe(1);
    expect(stored(ctx)).toMatchObject({
      state: "returned",
      note: `Only the first two days\n${"n".repeat(1975)}…`,
    });
    expect(said(ctx, "leave-returned")).toHaveLength(1);
    expect((await runDaily(ctx.as(CONSOLE))).finished).toBe(0);
  });

  it("goes on to the next step of the line, its decision raised once though the job runs twice", async () => {
    const { theBoard, clock, ctx, decisionId } = await waiting({ line: MANAGER_THEN_HR });
    theBoard.answer(decisionId, "approve", MANAGER);
    clock.set(DAY_AFTER);
    expect((await runDaily(ctx.as(CONSOLE))).finished).toBe(1);
    expect((await runDaily(ctx.as(CONSOLE))).finished).toBe(0);
    expect(theBoard.decisions.size).toBe(2);
    expect(stored(ctx)).toMatchObject({ state: "requested", step: 1 });
    expect(deciderOf(theBoard, stored(ctx).decisionId ?? "")).toBe(personOf(HR).id);
    expect(linesOf(ctx, "use")).toEqual([]);
  });

  it("settles the answer to a cancellation the hook never heard: cancelled, the days back and said, once", async () => {
    const theBoard = board();
    const clock = clockAt("2026-11-06");
    const ctx = await korea(theBoard, {}, undefined, { now: clock.now });
    await annualCancelling(ctx, { cancel: "decision" });
    const id = await approvedBy(ctx, theBoard, "2026-11-10", "2026-11-11");
    const asked = await cancel.run(ctx.as(ALICE), { id });
    theBoard.answer(asked.waiting ?? "", "approve", MANAGER);
    clock.set(DAY_AFTER);
    expect((await runDaily(ctx.as(CONSOLE))).finished).toBe(1);
    expect((await runDaily(ctx.as(CONSOLE))).finished).toBe(0);
    expect(stored(ctx).state).toBe("cancelled");
    expect(linesOf(ctx, "reverse")).toHaveLength(1);
    expect((await annualOf(ctx, ALICE)).available).toBe(15);
    expect(said(ctx, "leave-cancelled")).toHaveLength(1);
  });

  it.each([
    ["a moment short of an hour after it", "2026-11-06T01:59:59.999Z", 0, "requested"],
    ["an hour after it", "2026-11-06T02:00:00.000Z", 1, "approved"],
  ])("leaves an answer to the hook for an hour: %s", async (_when, instant, finished, state) => {
    let now = NOW;
    const theBoard = board();
    const ctx = await korea(theBoard, {}, undefined, { now: () => now });
    const made = await request.run(ctx.as(ALICE), { from: "2026-11-10", to: "2026-11-11" });
    theBoard.answer(made.waiting ?? "", "approve", MANAGER);
    now = new Date(instant);
    expect((await runDaily(ctx.as(CONSOLE))).finished).toBe(finished);
    expect(stored(ctx).state).toBe(state);
  });

  it.each([
    ["still waits", (_theBoard: Board, _id: string) => {}],
    [
      "the console does not show the plugin",
      (theBoard: Board, id: string) => {
        theBoard.answer(id, "approve", MANAGER);
        theBoard.unseen.add(id);
      },
    ],
  ])("changes nothing for a request whose decision %s", async (_what, arrange) => {
    const { theBoard, clock, ctx, decisionId } = await waiting();
    arrange(theBoard, decisionId);
    const emitted = ctx.emitted.length;
    clock.set(DAY_AFTER);
    expect((await runDaily(ctx.as(CONSOLE))).finished).toBe(0);
    expect(stored(ctx)).toMatchObject({ state: "requested", decidedBy: null });
    expect(ctx.emitted).toHaveLength(emitted);
    expect(ctx.logged.filter((entry) => entry.level === "warn")).toEqual([]);
  });

  it("goes on to its end where the console does not answer a decision's read, says so, and settles it at the next run", async () => {
    const { theBoard, clock, ctx, decisionId } = await waiting();
    theBoard.answer(decisionId, "approve", MANAGER);
    theBoard.refuse.add("decision");
    clock.set(DAY_AFTER);
    expect((await runDaily(ctx.as(CONSOLE))).finished).toBe(0);
    expect(stored(ctx).state).toBe("requested");
    expect(ctx.logged.filter((entry) => entry.level === "warn")).toEqual([
      expect.objectContaining({
        message: "a request could not be finished",
        fields: { requestId: ctx.all("requests")[0]?.id, error: "the decision does not answer" },
      }),
    ]);
    expect(ctx.all("marks").map((mark) => mark.data.key)).toContain(`daily:${DAY_AFTER}`);
    theBoard.refuse.delete("decision");
    expect((await runDaily(ctx.as(CONSOLE))).finished).toBe(1);
    expect(stored(ctx).state).toBe("approved");
  });

  it.each([
    // The request is not written: nothing is finished at this run, and all of it at the next.
    ["the request", "requests", "update", [0, 1]],
    // The request is written and the days are not: the same run finds approved leave with none.
    ["the days", "ledger", "create", [1, 0]],
  ] as const)(
    "settles an answer in full where the write of %s failed, nothing said twice",
    async (_what, collection, write, finished) => {
      const { theBoard, clock, ctx, decisionId } = await waiting();
      theBoard.answer(decisionId, "approve", MANAGER);
      clock.set(DAY_AFTER);
      const flaky = failingOnce(ctx.as(CONSOLE), collection, write);
      const runs: number[] = [];
      for (const _run of finished) {
        runs.push((await runDaily(flaky)).finished);
      }
      expect(runs).toEqual(finished);
      expect(ctx.logged.filter((entry) => entry.level === "warn")).toEqual([
        expect.objectContaining({ message: "a request could not be finished" }),
      ]);
      expect(stored(ctx)).toMatchObject({ state: "approved", decidedBy: personOf(MANAGER).id });
      expect(linesOf(ctx, "use")).toHaveLength(1);
      expect(said(ctx, "leave-approved")).toHaveLength(1);
    },
  );

  it("finishes the other requests where one cannot be finished", async () => {
    const { theBoard, clock, ctx, decisionId } = await waiting();
    const other = await request.run(ctx.as(ALICE), { from: "2026-11-17" });
    theBoard.answer(decisionId, "approve", MANAGER);
    theBoard.answer(other.waiting ?? "", "approve", MANAGER);
    clock.set(DAY_AFTER);
    // The first request's write is refused, and the second is settled all the same.
    const flaky = failingOnce(ctx.as(CONSOLE), "requests", "update");
    expect((await runDaily(flaky)).finished).toBe(1);
    expect(ctx.all("requests").map((record) => record.data.state)).toEqual([
      "requested",
      "approved",
    ]);
  });

  it("takes the days of leave a decision approved that took none, says it, once", async () => {
    const { theBoard, clock, ctx, decisionId } = await waiting();
    await approvedWithNoDays(theBoard, ctx, decisionId);
    clock.set(DAY_AFTER);
    expect((await runDaily(ctx.as(CONSOLE))).finished).toBe(1);
    expect((await runDaily(ctx.as(CONSOLE))).finished).toBe(0);
    expect(linesOf(ctx, "use").map((line) => line.data)).toEqual([
      expect.objectContaining({ days: -2, by: personOf(MANAGER).id }),
    ]);
    expect((await annualOf(ctx, ALICE)).available).toBe(13);
    expect(said(ctx, "leave-approved")).toHaveLength(1);
  });

  it("takes the days of leave approved as it was written that took none, in its writer's name", async () => {
    const theBoard = board();
    const clock = clockAt("2026-11-06");
    const ctx = await korea(theBoard, { line: "[]" }, undefined, { now: clock.now });
    // The store stops answering after the request is written: neither the days nor the request's
    // withdrawal is written, and the call is refused.
    const down = (real: PluginContext) =>
      failingOnce(failingOnce(real, "ledger", "create"), "requests", "archive");
    await expect(
      request.run(down(ctx.as(ALICE)), { from: "2026-11-10", to: "2026-11-11" }),
    ).rejects.toMatchObject({ code: "plugin.unavailable" });
    expect(stored(ctx)).toMatchObject({ state: "approved", decisionId: null, decidedBy: null });
    expect(said(ctx, "leave-approved")).toEqual([]);
    clock.set(DAY_AFTER);
    expect((await runDaily(ctx.as(CONSOLE))).finished).toBe(1);
    expect(linesOf(ctx, "use").map((line) => line.data)).toEqual([
      expect.objectContaining({ days: -2, by: personOf(ALICE).id }),
    ]);
    expect(said(ctx, "leave-approved")).toHaveLength(1);
  });

  it.each([
    ["within the hour after it was approved", "2026-11-06T01:59:59.999Z", 0],
    ["six days after its last day", "2026-11-17T00:00:00.000Z", 1],
    ["seven days after its last day", "2026-11-18T00:00:00.000Z", 0],
  ])("looks at approved leave for its days %s", async (_when, instant, finished) => {
    let now = NOW;
    const theBoard = board();
    const ctx = await korea(theBoard, {}, undefined, { now: () => now });
    const made = await request.run(ctx.as(ALICE), { from: "2026-11-10", to: "2026-11-11" });
    await approvedWithNoDays(theBoard, ctx, made.waiting ?? "");
    now = new Date(instant);
    expect((await runDaily(ctx.as(CONSOLE))).finished).toBe(finished);
    expect(linesOf(ctx, "use")).toHaveLength(finished);
  });
});
