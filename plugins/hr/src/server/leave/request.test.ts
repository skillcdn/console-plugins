import type { PluginCaller } from "@skillcdn/console/plugin";
import type { TestContext } from "@skillcdn/console/plugin/testing";
import { beforeEach, describe, expect, it } from "vitest";
import type {
  LeaveRequest,
  RequestPreview,
  RequestView,
  TypeView,
} from "../../shared/contracts.js";
import {
  adjust,
  balance,
  cancel,
  configure,
  enroll,
  offboard,
  preview,
  request,
  requestsQuery,
  requestView,
  reverse,
  setup,
  type,
  typesQuery,
} from "../index.js";
import {
  ADMIN,
  ALICE,
  annualOf,
  BOB,
  type Board,
  board,
  chain,
  contextWith,
  everyone,
  failingOnce,
  HR,
  idIn,
  KO_ALICE,
  korea,
  linesOf,
  lineWith,
  MANAGER,
  MANAGER_THEN_HR,
  NOW,
  personOf,
  stored,
} from "../test-fakes.js";

describe("request", () => {
  let theBoard: Board;
  let ctx: TestContext;

  beforeEach(async () => {
    theBoard = board();
    ctx = await korea(theBoard);
  });

  it("raises a decision for the manager and waits", async () => {
    const result = await request.run(ctx.as(ALICE), {
      from: "2026-12-24",
      to: "2026-12-28",
      reason: "family",
    });
    expect(result.waiting).toBeDefined();
    const stored = ctx.all("requests")[0] as unknown as { data: LeaveRequest };
    // December 25 is a holiday in the Korean calendar, and the 26th and 27th a weekend.
    expect(stored.data).toMatchObject({
      state: "requested",
      days: 2,
      type: "annual",
      period: "2026-03-15",
    });
    expect(stored.data.decisionId).toBe(result.waiting);
    const decision = theBoard.decisions.get(result.waiting ?? "");
    expect(decision?.decider.id).toBe(personOf(MANAGER).id);
    expect(decision?.question).toContain("ALICE");
    expect(decision?.options.map((option) => option.label)).toEqual(["Approve", "Reject"]);
    const annual = await annualOf(ctx, ALICE);
    expect(annual.pending).toBe(2);
    expect(annual.available).toBe(13);
  });

  it("records the leave at once where the line asks nobody", async () => {
    const free = await korea(board(), { line: "[]" });
    const result = await request.run(free.as(ALICE), { from: "2026-11-10" });
    expect(result.waiting).toBeUndefined();
    expect(result.text).toContain("Approved");
    expect(linesOf(free, "use")).toHaveLength(1);
    expect((await annualOf(free, ALICE)).used).toBe(1);
  });

  it("refuses a person whose leave is not on, a kind it does not know, a span with no working day, a half of two days", async () => {
    await expect(request.run(ctx.as(BOB), { from: "2026-11-10" })).rejects.toMatchObject({
      code: "not_enrolled",
    });
    await expect(
      request.run(ctx.as(ALICE), { from: "2026-11-10", type: "sabbatical" }),
    ).rejects.toMatchObject({
      code: "unknown_type",
    });
    await expect(
      request.run(ctx.as(ALICE), { from: "2026-11-07", to: "2026-11-08" }),
    ).rejects.toMatchObject({
      code: "no_days",
    });
    await expect(
      request.run(ctx.as(ALICE), { from: "2026-11-10", to: "2026-11-11", part: "am" }),
    ).rejects.toMatchObject({ code: "part" });
    await expect(
      request.run(ctx.as(ALICE), { from: "2026-11-11", to: "2026-11-10" }),
    ).rejects.toMatchObject({
      code: "span",
    });
  });

  it("refuses more days than are available, counting what waits", async () => {
    // November 9 to 30 holds sixteen working days; fifteen are available.
    await expect(
      request.run(ctx.as(ALICE), { from: "2026-11-09", to: "2026-11-30" }),
    ).rejects.toMatchObject({ code: "insufficient" });
    await request.run(ctx.as(ALICE), { from: "2026-11-09", to: "2026-11-20" });
    await expect(
      request.run(ctx.as(ALICE), { from: "2026-11-23", to: "2026-11-30" }),
    ).rejects.toMatchObject({
      code: "insufficient",
    });
  });

  it("refuses a span that overlaps a request waiting or approved", async () => {
    await request.run(ctx.as(ALICE), { from: "2026-11-10", to: "2026-11-11" });
    await expect(
      request.run(ctx.as(ALICE), { from: "2026-11-11", to: "2026-11-12" }),
    ).rejects.toMatchObject({
      code: "overlap",
    });
  });

  it("of two requests made at once for the same day, writes the first and refuses the other", async () => {
    const results = await Promise.allSettled([
      request.run(ctx.as(ALICE), { from: "2026-11-10" }),
      request.run(ctx.as(ALICE), { from: "2026-11-10" }),
    ]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(results.find((result) => result.status === "rejected")).toMatchObject({
      reason: { code: "overlap" },
    });
    expect(ctx.all("requests").filter((record) => record.archivedAt === null)).toHaveLength(1);
    // The one refused stepped back before it asked anybody.
    expect(theBoard.asks.count).toBe(1);
  });

  it("of requests made at once, writes no more than the balance holds", async () => {
    // Fifteen days are available: two requests of ten each would take twenty.
    const results = await Promise.allSettled([
      request.run(ctx.as(ALICE), { from: "2026-11-09", to: "2026-11-20" }),
      request.run(ctx.as(ALICE), { from: "2026-11-23", to: "2026-12-04" }),
    ]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(results.find((result) => result.status === "rejected")).toMatchObject({
      reason: { code: "insufficient" },
    });
    expect((await annualOf(ctx, ALICE)).available).toBe(5);
  });

  it("of requests approved as they are written, all made at once, takes no day the balance lacks", async () => {
    const free = await korea(board(), { line: "[]" });
    // Twenty working days from November 9, every one a request of its own, all sent at once.
    const days: string[] = [];
    for (let day = new Date("2026-11-09T00:00:00Z"); days.length < 20; ) {
      if (day.getUTCDay() !== 0 && day.getUTCDay() !== 6) {
        days.push(day.toISOString().slice(0, 10));
      }
      day = new Date(day.getTime() + 86_400_000);
    }
    const results = await Promise.allSettled(
      days.map((from) => request.run(free.as(ALICE), { from })),
    );
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(15);
    const annual = await annualOf(free, ALICE);
    expect(annual.available).toBe(0);
    expect(annual.used).toBe(15);
    // What stepped back left nothing behind: no use of a day, no request.
    const uses = linesOf(free, "use");
    expect(uses.filter((line) => line.archivedAt === null)).toHaveLength(15);
    expect(free.all("requests").filter((record) => record.archivedAt === null)).toHaveLength(15);
  });

  it("refuses leave that starts more than two years ahead, but to HR", async () => {
    const asked = { type: "unpaid", reason: "A long trip" };
    await expect(
      request.run(ctx.as(ALICE), { from: "2028-11-06", ...asked }),
    ).rejects.toMatchObject({ code: "too_far_ahead", message: expect.stringContaining("730") });
    // The 730th day ahead is Sunday 2028-11-05: leave from it is taken, from the day after not.
    await request.run(ctx.as(ALICE), { from: "2028-11-05", to: "2028-11-06", ...asked });
    await request.run(ctx, { person: personOf(ALICE), from: "2028-11-07", ...asked });
    expect(ctx.all("requests")).toHaveLength(2);
  });

  it("refuses one person's leave asked for more often than a day holds, cancelled requests counted, but to HR", async () => {
    // Asked and cancelled again and again, as a loop would, filling the records and the plates.
    for (let time = 0; time < 30; time += 1) {
      const asked = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
      await cancel.run(ctx.as(ALICE), { id: idIn(asked) });
    }
    await expect(request.run(ctx.as(ALICE), { from: "2026-11-10" })).rejects.toMatchObject({
      code: "too_many_requests",
    });
    // Counted by whose leave it is, whoever asks for it.
    await expect(
      request.run(ctx.as(MANAGER), { person: personOf(ALICE), from: "2026-11-10" }),
    ).rejects.toMatchObject({ code: "too_many_requests" });
    expect(ctx.all("requests")).toHaveLength(30);
    // HR records what it must.
    await request.run(ctx, { person: personOf(ALICE), from: "2026-11-10", approved: true });
    // A day after them, the person asks again.
    const dayBefore = new Date(NOW.getTime() - 25 * 60 * 60 * 1000).toISOString();
    for (const record of ctx.all("requests")) {
      await ctx.records("requests").update(record.id, { requestedAt: dayBefore });
    }
    await request.run(ctx.as(ALICE), { from: "2026-11-11" });
  });

  it("of requests made at once past what a day holds, writes no more than it holds", async () => {
    for (let time = 0; time < 28; time += 1) {
      const asked = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
      await cancel.run(ctx.as(ALICE), { id: idIn(asked) });
    }
    const results = await Promise.allSettled(
      ["2026-11-11", "2026-11-12", "2026-11-13", "2026-11-16"].map((from) =>
        request.run(ctx.as(ALICE), { from }),
      ),
    );
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(2);
    expect(results.filter((result) => result.status === "rejected")).toHaveLength(2);
    expect(ctx.all("requests").filter((record) => record.archivedAt === null)).toHaveLength(30);
  });

  it("asks for a reason where the kind requires one", async () => {
    await expect(
      request.run(ctx.as(ALICE), { from: "2026-11-10", type: "sick" }),
    ).rejects.toMatchObject({
      code: "reason_required",
    });
    const result = await request.run(ctx.as(ALICE), {
      from: "2026-11-10",
      type: "sick",
      reason: "flu",
    });
    expect(result.waiting).toBeDefined();
    expect((await annualOf(ctx, ALICE)).pending).toBe(0);
  });

  it("refuses a request further back than the setting allows, but not HR's", async () => {
    await expect(request.run(ctx.as(ALICE), { from: "2026-09-01" })).rejects.toMatchObject({
      code: "too_far_back",
    });
    const result = await request.run(ctx, {
      from: "2026-09-01",
      person: personOf(ALICE),
      approved: true,
    });
    expect(result.waiting).toBeUndefined();
    expect(ctx.all("requests")[0]?.data).toMatchObject({
      state: "approved",
      requestedBy: personOf(HR).id,
    });
  });

  it("checks leave in the period to come against that period's days", async () => {
    // Alice has 15 for 2026-03-15..2027-03-14; the next period's 15 are promised from 2027-03-15.
    const result = await request.run(ctx.as(ALICE), { from: "2027-03-15", to: "2027-04-02" });
    expect(result.waiting).toBeDefined();
    expect(ctx.all("requests")[0]?.data).toMatchObject({ days: 15, period: "2027-03-15" });
  });

  it("refuses a schema it does not fit, as hostile input", async () => {
    await expect(
      request.run(ctx.as(ALICE), { from: "2026-11-10", reason: "x".repeat(3000) }),
    ).rejects.toMatchObject({ code: "plugin.invalid_args" });
  });

  it("refuses a kind HR turned off, and shows it to HR alone", async () => {
    await type.run(ctx, { key: "sick", enabled: "off" });
    await expect(
      request.run(ctx.as(ALICE), { from: "2026-11-10", type: "sick", reason: "flu" }),
    ).rejects.toMatchObject({ code: "unknown_type" });
    const keys = async (who: PluginCaller) =>
      ((await typesQuery.run(ctx.as(who), {})) as TypeView[]).map((kind) => kind.key);
    expect(await keys(ALICE)).not.toContain("sick");
    expect(await keys(MANAGER)).not.toContain("sick");
    expect(await keys(HR)).toContain("sick");
  });

  it("keeps no reason of a kind that hides it, in the request or in the decision", async () => {
    await type.run(ctx, { key: "sick", reason: "hidden" });
    const made = await request.run(ctx.as(ALICE), {
      from: "2026-11-10",
      type: "sick",
      reason: "a diagnosis",
    });
    expect(stored(ctx).reason).toBe("");
    expect(JSON.stringify(theBoard.decisions.get(made.waiting ?? ""))).not.toContain("diagnosis");
  });

  it("refuses a span of more than a year", async () => {
    const asked = { type: "unpaid", reason: "A long trip" };
    await expect(
      request.run(ctx.as(ALICE), { from: "2026-11-09", to: "2027-11-10", ...asked }),
    ).rejects.toMatchObject({ code: "span", message: expect.stringContaining("366") });
    // A span of 366 days is the longest it takes.
    await request.run(ctx.as(ALICE), { from: "2026-11-09", to: "2027-11-09", ...asked });
    expect(stored(ctx)).toMatchObject({ from: "2026-11-09", to: "2027-11-09" });
  });

  it("takes a request as far back as the setting allows, to the day", async () => {
    await configure.run(ctx, { "backdating-days": 3 });
    await expect(request.run(ctx.as(ALICE), { from: "2026-11-02" })).rejects.toMatchObject({
      code: "too_far_back",
    });
    await request.run(ctx.as(ALICE), { from: "2026-11-03" });
    expect(stored(ctx)).toMatchObject({ from: "2026-11-03", late: true });
  });
});

describe("how a kind of leave is taken", () => {
  // It is 2026-11-06: leave of the 13th is asked seven days ahead, anything sooner is late.
  it("asks a number of days ahead, and what comes after is refused, a manager's to write, or marked, never HR's to be refused", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard);
    await type.run(ctx, { key: "annual", notice: "days", "notice-days": 7, late: "refuse" });
    await request.run(ctx.as(ALICE), { from: "2026-11-13" });
    expect(stored(ctx)).toMatchObject({ late: false });
    // Under refuse it is nobody's to write but HR's, a manager's neither.
    await expect(request.run(ctx.as(ALICE), { from: "2026-11-10" })).rejects.toMatchObject({
      code: "too_late",
    });
    await expect(
      request.run(ctx.as(MANAGER), { from: "2026-11-10", person: personOf(ALICE) }),
    ).rejects.toMatchObject({ code: "too_late" });
    await request.run(ctx.as(HR), { from: "2026-11-10", person: personOf(ALICE) });
    expect(stored(ctx, 1)).toMatchObject({ late: true });
    // Under manager it is the manager's to write, approved as written, and still not the person's.
    await type.run(ctx, { key: "annual", late: "manager" });
    await expect(request.run(ctx.as(ALICE), { from: "2026-11-11" })).rejects.toMatchObject({
      code: "too_late",
    });
    await request.run(ctx.as(MANAGER), { from: "2026-11-11", person: personOf(ALICE) });
    expect(stored(ctx, 2)).toMatchObject({ late: true, state: "approved" });
    // Under mark the person asks, and whoever decides reads that it is late.
    await type.run(ctx, { key: "annual", late: "mark" });
    const marked = await request.run(ctx.as(ALICE), { from: "2026-11-12" });
    expect(stored(ctx, 3)).toMatchObject({ late: true });
    expect(theBoard.decisions.get(marked.waiting ?? "")?.body).toContain("late");
  });

  it("reads a time of the day before or of the same day in the workspace's zone", async () => {
    const ctx = await korea(board());
    // It is 09:00 in Seoul on 2026-11-06, a Friday.
    await type.run(ctx, {
      key: "annual",
      notice: "dayBefore",
      "notice-time": "08:00",
      late: "refuse",
    });
    await expect(request.run(ctx.as(ALICE), { from: "2026-11-07" })).rejects.toMatchObject({
      code: "too_late",
    });
    await type.run(ctx, { key: "annual", "notice-time": "10:00" });
    await expect(request.run(ctx.as(ALICE), { from: "2026-11-07" })).rejects.toMatchObject({
      code: "no_days",
    });
    await type.run(ctx, { key: "annual", notice: "sameDay", "notice-time": "08:30" });
    await expect(request.run(ctx.as(ALICE), { from: "2026-11-06" })).rejects.toMatchObject({
      code: "too_late",
    });
    await type.run(ctx, { key: "annual", "notice-time": "09:30" });
    await request.run(ctx.as(ALICE), { from: "2026-11-06" });
    expect(stored(ctx)).toMatchObject({ late: false });
  });

  it("refuses a time that is none", async () => {
    const ctx = await korea(board());
    await expect(type.run(ctx, { key: "annual", "notice-time": "25:00" })).rejects.toMatchObject({
      code: "time",
    });
  });

  it("does not bind HR, and refuses days gone by where the kind says so", async () => {
    const ctx = await korea(board());
    await type.run(ctx, { key: "annual", late: "refuse" });
    await expect(request.run(ctx.as(ALICE), { from: "2026-11-02" })).rejects.toMatchObject({
      code: "too_late",
    });
    await request.run(ctx, { from: "2026-11-02", person: personOf(ALICE), approved: true });
    expect(stored(ctx)).toMatchObject({ late: true, state: "approved" });
  });

  it("approves as written up to a number of days, in time", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard);
    await type.run(ctx, { key: "annual", auto: "upTo", "auto-days": 1 });
    const short = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    expect(short.waiting).toBeUndefined();
    expect(stored(ctx)).toMatchObject({ state: "approved", decidedBy: null, steps: [] });
    const long = await request.run(ctx.as(ALICE), { from: "2026-11-11", to: "2026-11-12" });
    expect(long.waiting).toBeDefined();
  });

  it("takes the parts of a day the kind allows: halves unless it says quarters or whole days", async () => {
    const ctx = await korea(board());
    await request.run(ctx.as(ALICE), { from: "2026-11-09", part: "pm" });
    expect(stored(ctx)).toMatchObject({ days: 0.5, part: "pm" });
    await expect(
      request.run(ctx.as(ALICE), { from: "2026-11-10", part: "q1" }),
    ).rejects.toMatchObject({ code: "part" });
    await type.run(ctx, { key: "annual", unit: "quarter" });
    await request.run(ctx.as(ALICE), { from: "2026-11-10", part: "q2" });
    expect(stored(ctx, 1)).toMatchObject({ days: 0.25, part: "q2" });
    await type.run(ctx, { key: "annual", unit: "day" });
    await expect(
      request.run(ctx.as(ALICE), { from: "2026-11-11", part: "am" }),
    ).rejects.toMatchObject({ code: "part" });
  });
});

describe("recording leave for someone else", () => {
  it("lets a manager record for their people, approved as it is written", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard);
    const result = await request.run(ctx.as(MANAGER), {
      from: "2026-11-10",
      person: personOf(ALICE),
    });
    expect(result.waiting).toBeUndefined();
    expect(result.text).toContain("ALICE");
    expect(stored(ctx)).toMatchObject({
      personId: personOf(ALICE).id,
      requestedBy: personOf(MANAGER).id,
      state: "approved",
    });
    expect(theBoard.decisions.size).toBe(0);
    expect(ctx.emitted.map((event) => event.kind)).toContain("leave-recorded");
    const views = (await requestsQuery.run(ctx.as(ALICE), {})) as RequestView[];
    expect(views[0]?.recordedBy?.id).toBe(personOf(MANAGER).id);
  });

  it("lets a manager's manager do the same, for the step of the one below", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard, {}, chain());
    const result = await request.run(ctx.as(BOB), { from: "2026-11-10", person: personOf(ALICE) });
    expect(result.waiting).toBeUndefined();
    expect(stored(ctx)).toMatchObject({ state: "approved", requestedBy: personOf(BOB).id });
    expect(stored(ctx).steps[0]?.approvedBy[0]).toMatchObject({
      id: personOf(MANAGER).id,
      by: personOf(BOB).id,
    });
    expect(theBoard.decisions.size).toBe(0);
  });

  it("still asks the steps the manager does not stand in", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard, {
      line: MANAGER_THEN_HR,
    });
    const result = await request.run(ctx.as(MANAGER), {
      from: "2026-11-10",
      person: personOf(ALICE),
    });
    expect(stored(ctx)).toMatchObject({ state: "requested", step: 1 });
    const decision = theBoard.decisions.get(result.waiting ?? "");
    expect(decision?.decider.id).toBe(personOf(HR).id);
    expect(decision?.body).toContain("Recorded by MINHO");
  });

  it("refuses a manager for anyone else, and a member for anyone", async () => {
    const ctx = await korea(board());
    await enroll.run(ctx, { person: personOf(BOB), leave: "on", "hired-on": "2025-03-15" });
    await expect(
      request.run(ctx.as(MANAGER), { from: "2026-11-10", person: personOf(BOB) }),
    ).rejects.toMatchObject({ code: "not_their_manager" });
    await expect(
      request.run(ctx.as(BOB), { from: "2026-11-10", person: personOf(ALICE) }),
    ).rejects.toMatchObject({ code: "not_their_manager" });
    expect(ctx.all("requests")).toHaveLength(0);
  });

  it("lets whoever a line names record too, and shows them no balance for it", async () => {
    const ctx = await korea(board(), {
      line: lineWith([{ sources: [], people: [personOf(BOB).id], mode: "any" }]),
    });
    await request.run(ctx.as(BOB), { from: "2026-11-10", person: personOf(ALICE) });
    expect(stored(ctx)).toMatchObject({ state: "approved", requestedBy: personOf(BOB).id });
    await expect(balance.run(ctx.as(BOB), { person: personOf(ALICE) })).rejects.toMatchObject({
      code: "not_visible",
    });
  });

  it("is HR's for anyone, through the line unless approved outright", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard);
    const asked = await request.run(ctx, { from: "2026-11-10", person: personOf(ALICE) });
    expect(asked.waiting).toBeDefined();
    const recorded = await request.run(ctx, {
      from: "2026-11-11",
      person: personOf(ALICE),
      approved: true,
    });
    expect(recorded.waiting).toBeUndefined();
    expect(stored(ctx, 1).decidedBy).toBe(personOf(HR).id);
  });

  it("leaves no leave behind where the ledger refuses the days of leave written as approved, and takes them once when asked again", async () => {
    const ctx = await korea(board());
    const asked = { person: personOf(ALICE), from: "2026-11-10", to: "2026-11-11", approved: true };
    const flaky = failingOnce(ctx, "ledger", "create");
    await expect(request.run(flaky, asked)).rejects.toMatchObject({ code: "plugin.unavailable" });
    // The request stepped back with the days it could not take, and nobody was told of it.
    const standing = () => ctx.all("requests").filter((record) => record.archivedAt === null);
    expect(standing()).toEqual([]);
    expect((await annualOf(ctx, ALICE)).available).toBe(15);
    const said = () =>
      ctx.emitted.map((event) => event.kind).filter((kind) => kind.startsWith("leave-"));
    expect(said()).toEqual([]);
    await request.run(flaky, asked);
    expect(standing().map((record) => record.data.state)).toEqual(["approved"]);
    expect(linesOf(ctx, "use")).toHaveLength(1);
    expect((await annualOf(ctx, ALICE)).available).toBe(13);
    expect(said()).toEqual(["leave-recorded", "leave-approved"]);
  });

  it("refuses HR its own leave as approved: nobody approves their own", async () => {
    const ctx = await korea(board());
    await enroll.run(ctx.as(ADMIN), {
      person: personOf(HR),
      leave: "on",
      "hired-on": "2024-01-02",
    });
    await expect(request.run(ctx, { from: "2026-11-10", approved: true })).rejects.toMatchObject({
      code: "own_leave",
    });
    await expect(
      request.run(ctx, { from: "2026-11-10", person: personOf(HR), approved: true }),
    ).rejects.toMatchObject({ code: "own_leave" });
    expect(ctx.all("requests")).toEqual([]);
  });

  it("leaves HR's own leave to another HR or an administrator, as nobody approves their own", async () => {
    const ctx = await korea(board());
    const own = { person: personOf(HR) };
    await expect(
      enroll.run(ctx, { ...own, leave: "on", "hired-on": "2020-01-02" }),
    ).rejects.toMatchObject({ code: "own_record", message: expect.stringContaining("another HR") });
    expect(ctx.all("people").some((record) => record.data.personId === personOf(HR).id)).toBe(
      false,
    );
    // An administrator keeps their own, and enrolls HR.
    await enroll.run(ctx.as(ADMIN), { ...own, leave: "on", "hired-on": "2025-03-15" });
    const before = await annualOf(ctx, HR);
    await expect(adjust.run(ctx, { ...own, days: 5, note: "Mine" })).rejects.toMatchObject({
      code: "own_record",
    });
    await expect(offboard.run(ctx, { ...own, on: "2026-12-31" })).rejects.toMatchObject({
      code: "own_record",
    });
    // A line another wrote of their balance stays as it was written.
    const taken = await adjust.run(ctx.as(ADMIN), { ...own, days: -2, note: "Correction" });
    const line = idIn(taken);
    await expect(reverse.run(ctx, { line, note: "Not so" })).rejects.toMatchObject({
      code: "own_record",
    });
    expect((await annualOf(ctx, HR)).available).toBe(before.available - 2);
    // Their approved leave goes by its kind's rule, as anyone's: at once before it begins, and not
    // by HR's hand once it has.
    const ids: string[] = [];
    for (const from of ["2026-11-02", "2026-11-12"]) {
      const written = await request.run(ctx.as(ADMIN), { ...own, from, approved: true });
      ids.push(idIn(written));
    }
    const [past, ahead] = ids as [string, string];
    const view = (await requestView.run(ctx, { id: past })) as RequestView;
    expect(view.cancellation).toBe(null);
    await expect(cancel.run(ctx, { id: past })).rejects.toMatchObject({ code: "own_record" });
    expect(((await requestView.run(ctx, { id: ahead })) as RequestView).cancellation).toBe("now");
    await cancel.run(ctx, { id: ahead });
    // Everyone else's, HR keeps as before.
    await adjust.run(ctx, { person: personOf(ALICE), days: 1, note: "Overtime" });
    const alices = await request.run(ctx, {
      person: personOf(ALICE),
      from: "2026-11-02",
      approved: true,
    });
    await cancel.run(ctx, { id: idIn(alices) });
  });

  it("refuses --approved to anyone but HR, rather than leave it unread", async () => {
    const ctx = await korea(board());
    await expect(
      request.run(ctx.as(MANAGER), {
        from: "2026-11-10",
        person: personOf(ALICE),
        approved: true,
      }),
    ).rejects.toMatchObject({ code: "hr_only" });
    await expect(
      request.run(ctx.as(ALICE), { from: "2026-11-10", approved: true }),
    ).rejects.toMatchObject({ code: "hr_only" });
    expect(ctx.all("requests")).toEqual([]);
  });

  it("counts an exception's approver in the line of the people of its teams alone", async () => {
    const team = {
      id: "00000000-0000-7000-8000-0000000000e3",
      key: "night-shift",
      name: "Night shift",
      memberIds: [personOf(MANAGER).id],
      createdAt: "",
    };
    const people = everyone().map((person) =>
      person.login === "minho" ? { ...person, teams: ["night-shift"] } : person,
    );
    const ctx = contextWith(board(), people, { teams: [team] });
    await setup.run(ctx, { country: "kr" });
    await configure.run(ctx, {
      rules: JSON.stringify([
        {
          name: "Night",
          kinds: [],
          daysAtLeast: null,
          lateOnly: false,
          teams: ["night-shift"],
          steps: [{ sources: [], people: [personOf(BOB).id], mode: "any" }],
        },
      ]),
    });
    for (const who of [ALICE, MANAGER]) {
      await enroll.run(ctx, { person: personOf(who), leave: "on", "hired-on": "2025-03-15" });
    }
    await expect(
      request.run(ctx.as(BOB), { from: "2026-11-10", person: personOf(ALICE) }),
    ).rejects.toMatchObject({ code: "not_their_manager" });
    await expect(
      request.run(ctx.as(BOB), { from: "2026-11-10", person: personOf(MANAGER) }),
    ).resolves.toBeTruthy();
  });

  it("lets an exception's approver write only the leave its exception holds for, and tells them nothing else", async () => {
    const ctx = await korea(board());
    // BOB is named in one exception alone: sick leave of five days or more.
    await configure.run(ctx, {
      rules: JSON.stringify([
        {
          name: "Long sickness",
          kinds: ["sick"],
          daysAtLeast: 5,
          lateOnly: false,
          steps: [{ sources: [], people: [personOf(BOB).id], mode: "any" }],
        },
      ]),
    });
    await offboard.run(ctx, { person: personOf(ALICE), on: "2026-11-30" });
    const forAlice = { person: personOf(ALICE), reason: "flu" };
    // Another kind, or sick leave too short for the exception: refused before anything of ALICE
    // is said, her last day among it, by the request or by its preview.
    for (const asked of [
      { from: "2026-12-01", type: "annual" },
      { from: "2026-12-01", type: "sick" },
      { from: "2026-11-10", type: "sick" },
    ]) {
      const refused = request.run(ctx.as(BOB), { ...forAlice, ...asked });
      await expect(refused).rejects.toMatchObject({ code: "not_their_manager" });
      const said = await refused.catch((error: Error) => error.message);
      const previewed = (await preview.run(ctx.as(BOB), {
        ...forAlice,
        ...asked,
      })) as RequestPreview;
      expect(previewed.refusal).toBe(said);
    }
    // What the exception holds for, BOB writes, and reads why it cannot be past her last day.
    await expect(
      request.run(ctx.as(BOB), { ...forAlice, from: "2026-11-30", to: "2026-12-04", type: "sick" }),
    ).rejects.toMatchObject({ code: "after_leaving" });
    await expect(
      request.run(ctx.as(BOB), { ...forAlice, from: "2026-11-16", to: "2026-11-20", type: "sick" }),
    ).resolves.toBeTruthy();
  });

  it("lets the approver of an exception for late requests write a late one, and refuses them one in time with nothing of the person said", async () => {
    const ctx = await korea(board(), {
      rules: JSON.stringify([
        {
          name: "Late",
          kinds: [],
          daysAtLeast: null,
          lateOnly: true,
          steps: [{ sources: [], people: [personOf(BOB).id], mode: "any" }],
        },
      ]),
    });
    await offboard.run(ctx, { person: personOf(ALICE), on: "2026-11-30" });
    // It is 2026-11-06: leave of today is in time, and so is leave past ALICE's last day, which
    // is refused before that day is said, by the request or by its preview.
    for (const from of ["2026-11-06", "2026-12-01"]) {
      const asked = { person: personOf(ALICE), from };
      const refused = request.run(ctx.as(BOB), asked);
      await expect(refused).rejects.toMatchObject({ code: "not_their_manager" });
      const said = await refused.catch((error: Error) => error.message);
      expect(((await preview.run(ctx.as(BOB), asked)) as RequestPreview).refusal).toBe(said);
    }
    expect(ctx.all("requests")).toHaveLength(0);
    // Leave of the day before is late: the exception holds, and BOB's writing is its approval.
    await request.run(ctx.as(BOB), { person: personOf(ALICE), from: "2026-11-05" });
    expect(stored(ctx)).toMatchObject({
      late: true,
      rule: "Late",
      state: "approved",
      decidedBy: personOf(BOB).id,
    });
  });

  it("shows a manager writing for someone the balance only where the configuration shows it them", async () => {
    const ctx = await korea(board(), { "balance-visibility": "self" });
    const hidden = (await preview.run(ctx.as(MANAGER), {
      from: "2026-11-10",
      person: personOf(ALICE),
    })) as RequestPreview;
    expect(hidden).toMatchObject({ refusal: null, available: null });
    await expect(
      request.run(ctx.as(MANAGER), {
        from: "2026-11-10",
        to: "2027-01-29",
        person: personOf(ALICE),
      }),
    ).rejects.toMatchObject({
      code: "insufficient",
      // No figure of a balance the manager may not read.
      message: expect.not.stringMatching(/\d/),
    });
    await configure.run(ctx, { "balance-visibility": "manager" });
    const shown = (await preview.run(ctx.as(MANAGER), {
      from: "2026-11-10",
      person: personOf(ALICE),
    })) as RequestPreview;
    expect(shown.available).toBeGreaterThan(0);
  });

  it("refuses whoever may not write for a person before it says whether they have a record", async () => {
    const ctx = await korea(board());
    // BOB has no record and MANAGER has one whose leave is off: ALICE, above neither, reads the
    // same refusal for both as for anyone, by the request and by its preview.
    await enroll.run(ctx, { person: personOf(MANAGER), leave: "off" });
    for (const who of [BOB, MANAGER]) {
      const asked = { from: "2026-11-10", person: personOf(who) };
      const refused = request.run(ctx.as(ALICE), asked);
      await expect(refused).rejects.toMatchObject({ code: "not_their_manager" });
      const said = await refused.catch((error: Error) => error.message);
      expect(((await preview.run(ctx.as(ALICE), asked)) as RequestPreview).refusal).toBe(said);
    }
    expect(ctx.all("requests")).toHaveLength(0);
  });
});

describe("what a request would be", () => {
  it("says the days, what is available, who approves, and writes nothing", async () => {
    const ctx = await korea(board());
    const report = (await preview.run(ctx.as(ALICE), {
      from: "2026-11-10",
      to: "2026-11-11",
    })) as RequestPreview;
    expect(report).toMatchObject({ refusal: null, days: 2, late: false, available: 15 });
    expect(report.line[0]?.deciders[0]?.login).toBe("minho");
    expect(report.line[0]?.state).toBe("waiting");
    expect(ctx.all("requests")).toHaveLength(0);
  });

  it("answers the refusal in the caller's language in place of failing", async () => {
    const ctx = await korea(board());
    const report = (await preview.run(ctx.as(KO_ALICE), {
      from: "2026-11-07",
    })) as RequestPreview;
    expect(report.refusal).toContain("근무일");
    expect(report.days).toBe(0);
  });

  it("says what a kind asks and that it would be late", async () => {
    const ctx = await korea(board());
    await type.run(ctx, { key: "annual", notice: "days", "notice-days": 7 });
    const report = (await preview.run(ctx.as(ALICE), { from: "2026-11-10" })) as RequestPreview;
    expect(report).toMatchObject({ late: true, notice: "7 days before" });
  });

  it("says that a manager writing for their people approves it as they write it", async () => {
    const ctx = await korea(board());
    const report = (await preview.run(ctx.as(MANAGER), {
      from: "2026-11-10",
      person: personOf(ALICE),
    })) as RequestPreview;
    expect(report).toMatchObject({ refusal: null, automatic: true });
  });

  it("refuses, as the command does, a person the caller does not manage", async () => {
    const ctx = await korea(board());
    const report = (await preview.run(ctx.as(BOB), {
      from: "2026-11-10",
      person: personOf(ALICE),
    })) as RequestPreview;
    expect(report.refusal).toContain("people you manage");
    expect(report.days).toBe(0);
  });

  it("says where nobody is asked", async () => {
    const ctx = await korea(board(), { line: "[]" });
    const report = (await preview.run(ctx.as(ALICE), { from: "2026-11-10" })) as RequestPreview;
    expect(report).toMatchObject({ automatic: true, line: [] });
  });
});
