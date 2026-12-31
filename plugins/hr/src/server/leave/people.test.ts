import type { TestContext } from "@skillcdn/console/plugin/testing";
import { describe, expect, it } from "vitest";
import type { PeopleReport, Person } from "../../shared/contracts.js";
import {
  adjust,
  cancel,
  collections,
  configure,
  enroll,
  offboard,
  onPersonDeactivated,
  onPersonErased,
  onPersonReactivated,
  peopleQuery,
  request,
  reverse,
  runDaily,
  setup,
} from "../index.js";
import {
  ADMIN,
  ALICE,
  annualOf,
  BOB,
  type Board,
  board,
  CONSOLE,
  consoleEvent,
  contextWith,
  everyone,
  idIn,
  korea,
  MANAGER,
  personOf,
  type RestPerson,
  restPerson,
  stored,
  withAdmin,
} from "../test-fakes.js";

describe("enroll", () => {
  it("writes the record and the days the policy owes so far", async () => {
    const ctx = await korea(board());
    const records = ctx.all("people").map((record) => record.data as unknown as Person);
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({
      personId: personOf(ALICE).id,
      leave: true,
      hiredOn: "2025-03-15",
    });
    const lines = ctx.all("ledger");
    expect(lines.filter((line) => line.data.kind === "accrual")).toHaveLength(11);
    expect(lines.filter((line) => line.data.kind === "grant")).toHaveLength(1);
    const annual = await annualOf(ctx, ALICE);
    // The eleven first-year days expired on 2026-03-14; the fifteen of the first anniversary remain.
    expect(annual.available).toBe(15);
    expect(annual.period).toEqual({ start: "2026-03-15", end: "2027-03-14" });
  });

  it("needs the hire day to turn leave on, and a policy that exists", async () => {
    const ctx = contextWith(board());
    await setup.run(ctx, { country: "kr" });
    await expect(enroll.run(ctx, { person: personOf(BOB), leave: "on" })).rejects.toMatchObject({
      code: "hired_on_required",
    });
    await expect(
      enroll.run(ctx, {
        person: personOf(BOB),
        leave: "on",
        "hired-on": "2026-01-01",
        policy: "nope",
      }),
    ).rejects.toMatchObject({ code: "unknown_policy" });
  });

  it("is HR's alone", async () => {
    const ctx = await korea(board());
    await expect(
      enroll.run(ctx.as(ALICE), { person: personOf(BOB), leave: "on", "hired-on": "2026-01-01" }),
    ).rejects.toMatchObject({ code: "hr_only" });
  });
});

describe("people", () => {
  it("brings back someone whose leave is turned on after their last day", async () => {
    const ctx = await korea(board());
    await offboard.run(ctx, { person: personOf(ALICE), on: "2026-11-01" });
    expect(ctx.all("people")[0]?.data).toMatchObject({ leave: false, leftOn: "2026-11-01" });
    await enroll.run(ctx, { person: personOf(ALICE), leave: "on" });
    expect(ctx.all("people")[0]?.data).toMatchObject({ leave: true, leftOn: null });
    await expect(request.run(ctx.as(ALICE), { from: "2026-11-10" })).resolves.toBeDefined();
  });

  it("keeps a last day to come when leave stays on", async () => {
    const ctx = await korea(board());
    await offboard.run(ctx, { person: personOf(ALICE), on: "2026-12-31" });
    await enroll.run(ctx, { person: personOf(ALICE), leave: "on" });
    expect(ctx.all("people")[0]?.data).toMatchObject({ leave: true, leftOn: "2026-12-31" });
  });

  it("writes a last day to come, takes no leave past it, and refuses one before the hire", async () => {
    const ctx = await korea(board());
    await offboard.run(ctx, { person: personOf(ALICE), on: "2026-12-31" });
    expect(ctx.all("people")[0]?.data).toMatchObject({ leftOn: "2026-12-31", leave: true });
    await expect(request.run(ctx.as(ALICE), { from: "2027-01-04" })).rejects.toMatchObject({
      code: "after_leaving",
    });
    await expect(
      offboard.run(ctx, { person: personOf(ALICE), on: "2020-01-01" }),
    ).rejects.toMatchObject({ code: "left_on" });
  });

  it("lists every member for HR with their records, a manager's people, and nobody for others", async () => {
    const ctx = await korea(board());
    const all = (await peopleQuery.run(ctx, { balances: true })) as PeopleReport;
    expect(all.scope).toBe("all");
    expect(all.people).toHaveLength(4);
    const alice = all.people.find((row) => row.person.login === "alice");
    expect(alice?.annual).toEqual({ available: 15, used: 0, pending: 0 });
    expect(alice?.record).toMatchObject({ leave: true, policy: null });
    expect(alice?.record).not.toHaveProperty("login");
    const plain = (await peopleQuery.run(ctx, {})) as PeopleReport;
    expect(plain.people.every((row) => row.annual === null)).toBe(true);
    const manager = (await peopleQuery.run(ctx.as(MANAGER), { balances: true })) as PeopleReport;
    expect(manager.people[0]?.annual).toEqual({ available: 15, used: 0, pending: 0 });
    await configure.run(ctx, { "balance-visibility": "self" });
    const closed = (await peopleQuery.run(ctx.as(MANAGER), { balances: true })) as PeopleReport;
    expect(closed.people[0]?.annual).toBeNull();
    expect(all.people.find((row) => row.person.login === "bob")?.record).toBeNull();
    const team = (await peopleQuery.run(ctx.as(MANAGER), {})) as PeopleReport;
    expect(team.scope).toBe("team");
    expect(team.people.map((row) => row.person.login)).toEqual(["alice"]);
    expect(((await peopleQuery.run(ctx.as(BOB), {})) as PeopleReport).people).toEqual([]);
  });

  it("keeps HR's note from a manager", async () => {
    const ctx = await korea(board());
    await enroll.run(ctx, { person: personOf(ALICE), note: "for HR alone" });
    const asHr = (await peopleQuery.run(ctx, {})) as PeopleReport;
    expect(asHr.people.find((row) => row.person.login === "alice")?.record?.note).toBe(
      "for HR alone",
    );
    const asManager = (await peopleQuery.run(ctx.as(MANAGER), {})) as PeopleReport;
    expect(asManager.people[0]?.record?.note).toBe("");
    expect(JSON.stringify(asManager)).not.toContain("for HR alone");
  });

  it("keeps HR's note on a person out of what the person reads through the console's routes", () => {
    const people = collections.find((collection) => collection.name === "people");
    expect(people?.read).toEqual(["hr"]);
    expect(people?.readOwn ?? []).toEqual([]);
  });

  it("lets an administrator keep their own record, balance and leave, which HR may not", async () => {
    const ctx = contextWith(board(), withAdmin());
    await setup.run(ctx, { country: "kr" });
    const own = { person: personOf(ADMIN) };
    await enroll.run(ctx.as(ADMIN), { ...own, leave: "on", "hired-on": "2025-03-15" });
    const line = idIn(await adjust.run(ctx.as(ADMIN), { ...own, days: 1, note: "Overtime" }));
    await reverse.run(ctx.as(ADMIN), { line, note: "Not so" });
    expect((await annualOf(ctx, ADMIN)).available).toBe(15);
    // Leave of theirs that has begun, which HR's own hand may not cancel, they cancel at once.
    const begun = idIn(await request.run(ctx, { ...own, from: "2026-11-02", approved: true }));
    await cancel.run(ctx.as(ADMIN), { id: begun });
    expect(stored(ctx)).toMatchObject({ state: "cancelled" });
    await offboard.run(ctx.as(ADMIN), { ...own, on: "2026-12-31" });
    expect(ctx.all("people")[0]?.data).toMatchObject({ leftOn: "2026-12-31" });
  });

  it("clears what HR asks it to: the working days, the title, the note and the last day", async () => {
    const ctx = await korea(board());
    const alice = { person: personOf(ALICE) };
    await enroll.run(ctx, { ...alice, "work-days": ["mon", "tue"], title: "Engineer", note: "x" });
    await offboard.run(ctx, { ...alice, on: "2026-12-31" });
    expect(ctx.all("people")[0]?.data).toMatchObject({
      workDays: ["mon", "tue"],
      title: "Engineer",
      note: "x",
      leftOn: "2026-12-31",
    });
    await enroll.run(ctx, { ...alice, clear: ["work-days", "title", "note", "left-on"] });
    expect(ctx.all("people")[0]?.data).toMatchObject({
      workDays: null,
      title: null,
      note: "",
      leftOn: null,
      leave: true,
      hiredOn: "2025-03-15",
    });
  });

  it("refuses a last day for someone who has no record", async () => {
    const ctx = await korea(board());
    await expect(offboard.run(ctx, { person: personOf(BOB) })).rejects.toMatchObject({
      code: "not_enrolled",
    });
    expect(ctx.all("people")).toHaveLength(1);
  });
});

describe("the people events", () => {
  const peopleEvent = (kind: "deactivated" | "reactivated", login: string) =>
    consoleEvent(`person.${kind}`, { login, actor: null });

  async function enrolledBob(people: RestPerson[]): Promise<{ ctx: TestContext; theBoard: Board }> {
    const theBoard = board();
    const ctx = contextWith(theBoard, people);
    await setup.run(ctx, { country: "kr" });
    await enroll.run(ctx, { person: personOf(BOB), leave: "on", "hired-on": "2024-01-10" });
    return { ctx, theBoard };
  }

  const bobRecord = (ctx: TestContext) =>
    ctx.all("people").find((record) => record.data.personId === personOf(BOB).id);

  it("turns leave off on the day the directory says and asks HR to settle, once; the daily job adds nothing", async () => {
    const people = everyone();
    const { ctx, theBoard } = await enrolledBob(people);
    people[3] = restPerson(BOB, { status: "deactivated" });
    await onPersonDeactivated(ctx.as(CONSOLE), peopleEvent("deactivated", "bob"));
    await onPersonDeactivated(ctx.as(CONSOLE), peopleEvent("deactivated", "bob"));
    expect(bobRecord(ctx)?.data).toMatchObject({ leave: false, leftOn: "2026-11-01" });
    expect(theBoard.tasks.map((task) => task.title)).toEqual([expect.stringContaining("BOB left")]);
    const outcome = await runDaily(ctx.as(CONSOLE));
    expect(outcome.turnedOff).toBe(0);
    expect(theBoard.tasks).toHaveLength(1);
  });

  it("takes the day from the event where the directory does not say, and ignores a login never enrolled", async () => {
    const people = everyone();
    const { ctx, theBoard } = await enrolledBob(people);
    await onPersonDeactivated(ctx.as(CONSOLE), peopleEvent("deactivated", "carol"));
    expect(theBoard.tasks).toHaveLength(0);
    await onPersonDeactivated(ctx.as(CONSOLE), peopleEvent("deactivated", "bob"));
    expect(bobRecord(ctx)?.data).toMatchObject({ leave: false, leftOn: "2026-11-06" });
    expect(theBoard.tasks).toHaveLength(1);
  });

  it("asks HR once when someone who left comes back, and nothing of a person whose leave is on", async () => {
    const people = everyone();
    const { ctx, theBoard } = await enrolledBob(people);
    await onPersonReactivated(ctx.as(CONSOLE), peopleEvent("reactivated", "bob"));
    expect(theBoard.tasks).toHaveLength(0);
    await onPersonDeactivated(ctx.as(CONSOLE), peopleEvent("deactivated", "bob"));
    await onPersonReactivated(ctx.as(CONSOLE), peopleEvent("reactivated", "bob"));
    await onPersonReactivated(ctx.as(CONSOLE), peopleEvent("reactivated", "bob"));
    expect(theBoard.tasks.map((task) => task.title)).toEqual([
      expect.stringContaining("BOB left"),
      expect.stringContaining("BOB is back"),
    ]);
    expect(theBoard.tasks[1]?.body).toContain("console plugin hr enroll bob --leave on");
    expect(bobRecord(ctx)?.data).toMatchObject({ leave: false });
  });

  it("removes who an erased member was, and leaves the others", async () => {
    const { ctx } = await enrolledBob(everyone());
    const { id } = personOf(BOB);
    const others = ctx.all("people").filter((one) => one.data.personId !== id);
    for (const key of [`left:${id}`, `back:${id}:2026-07-01`, "left:somebody-else"]) {
      await ctx.records("marks").create({ key, at: "2026-07-01T00:00:00.000Z", summary: key });
      await ctx
        .records("chores")
        .create({ key, title: key, body: "", at: "2026-07-01T00:00:00.000Z" });
    }
    await onPersonErased(ctx.as(CONSOLE), consoleEvent("person.erased", { personId: id }));
    expect(ctx.all("people")).toEqual(others);
    expect(ctx.all("marks").map((one) => one.data.key)).toEqual(["left:somebody-else"]);
    expect(ctx.all("chores").map((one) => one.data.key)).toEqual(["left:somebody-else"]);
    await onPersonErased(ctx.as(CONSOLE), consoleEvent("person.erased", {}));
    expect(ctx.all("people")).toEqual(others);
  });

  it.each([
    ["nothing", undefined],
    ["null", null],
    ["a text", "bob"],
    ["a list", ["bob"]],
    ["no login", {}],
    ["a login that is a number", { login: 4 }],
    ["a login that is an object", { login: { login: "bob" } }],
    ["a login of nobody, however long", { login: "b".repeat(100_000) }],
  ])("writes nothing for an event whose content is %s", async (_what, data) => {
    const { ctx, theBoard } = await enrolledBob(everyone());
    const before = JSON.stringify(ctx.all("people"));
    await onPersonDeactivated(ctx.as(CONSOLE), consoleEvent("person.deactivated", data));
    await onPersonReactivated(ctx.as(CONSOLE), consoleEvent("person.reactivated", data));
    expect(JSON.stringify(ctx.all("people"))).toBe(before);
    expect(theBoard.tasks).toEqual([]);
  });
});
