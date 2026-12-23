import { describe, expect, it } from "vitest";
import { enroll, offboard, onPersonDeactivated, policy, runDaily, setup } from "../index.js";
import {
  ALICE,
  BOB,
  board,
  CONSOLE,
  clockAt,
  consoleEvent,
  contextWith,
  everyone,
  korea,
  personOf,
  restPerson,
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
});
