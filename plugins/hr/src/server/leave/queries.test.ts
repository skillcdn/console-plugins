import { argsProblem } from "@skillcdn/console/plugin";
import { describe, expect, it } from "vitest";
import type {
  BalanceReport,
  CalendarReport,
  OverviewReport,
  RequestView,
} from "../../shared/contracts.js";
import {
  balance,
  calendar,
  cancel,
  configure,
  enroll,
  offboard,
  overview,
  request,
  requestsQuery,
  requestView,
} from "../index.js";
import {
  ALICE,
  annualCancelling,
  answered,
  approvedBy,
  BOB,
  board,
  caller,
  everyone,
  HR,
  idIn,
  korea,
  MANAGER,
  NOVEMBER,
  personOf,
  restPerson,
  stored,
  viewAs,
} from "../test-fakes.js";

describe("balances and visibility", () => {
  it("shows a person their own balance, their manager too, and nobody else unless the setting opens it", async () => {
    const ctx = await korea(board());
    const own = (await balance.run(ctx.as(ALICE), {})) as BalanceReport;
    expect(own.person.login).toBe("alice");
    expect(own.policy?.key).toBe("kr-statutory");
    expect(own.manager?.id).toBe(personOf(MANAGER).id);
    const asManager = (await balance.run(ctx.as(MANAGER), {
      person: personOf(ALICE),
    })) as BalanceReport;
    expect(asManager.types[0]?.available).toBe(15);
    await expect(balance.run(ctx.as(BOB), { person: personOf(ALICE) })).rejects.toMatchObject({
      code: "not_visible",
    });
    const open = await korea(board(), { "balance-visibility": "everyone" });
    expect(
      ((await balance.run(open.as(BOB), { person: personOf(ALICE) })) as BalanceReport).types[0]
        ?.available,
    ).toBe(15);
    const closed = await korea(board(), { "balance-visibility": "self" });
    await expect(
      balance.run(closed.as(MANAGER), { person: personOf(ALICE) }),
    ).rejects.toMatchObject({ code: "not_visible" });
    expect(
      ((await balance.run(closed, { person: personOf(ALICE) })) as BalanceReport).types[0]
        ?.available,
    ).toBe(15);
  });

  it("shows a colleague the balances are opened to the figures, and not the days they were hired or leave", async () => {
    const open = await korea(board(), { "balance-visibility": "everyone" });
    await offboard.run(open, { person: personOf(ALICE), on: "2026-12-31" });
    const seen = (await balance.run(open.as(BOB), { person: personOf(ALICE) })) as BalanceReport;
    expect(seen.types[0]?.available).toBeGreaterThan(0);
    expect(seen).toMatchObject({ hiredOn: null, leftOn: null });
    for (const who of [ALICE, MANAGER, HR]) {
      const report = (await balance.run(open.as(who), {
        ...(who === ALICE ? {} : { person: personOf(ALICE) }),
      })) as BalanceReport;
      expect(report).toMatchObject({ hiredOn: "2025-03-15", leftOn: "2026-12-31" });
    }
  });

  it("answers a person not enrolled with no balance", async () => {
    const ctx = await korea(board());
    const report = (await balance.run(ctx.as(BOB), {})) as BalanceReport;
    expect(report).toMatchObject({ leave: false, types: [] });
  });

  it("says the credits one by one only when asked", async () => {
    const ctx = await korea(board());
    const brief = (await balance.run(ctx.as(ALICE), {})) as BalanceReport;
    expect(brief.types[0]?.available).toBe(15);
    expect(brief.types[0]).not.toHaveProperty("buckets");
    const whole = (await balance.run(ctx.as(ALICE), { buckets: true })) as BalanceReport;
    expect(whole.types[0]?.buckets?.length).toBeGreaterThan(0);
    const glance = (await overview.run(ctx.as(ALICE), {})) as OverviewReport;
    expect(glance.balance?.types[0]).not.toHaveProperty("buckets");
  });

  it("names a caller the directory does not list as the call names them, enrolled or not", async () => {
    const ctx = await korea(board(), {}, [restPerson(HR)]);
    const bobs = (await overview.run(ctx.as(BOB), {})) as OverviewReport;
    expect(bobs.person).toEqual(personOf(BOB));
    expect(bobs.enrolled).toBe(false);
    // Alice's record keeps the name she was enrolled under; the call's is the one of today.
    const renamed = caller(personOf(ALICE).id, "alice-kim", ["member"]);
    const mine = (await balance.run(ctx.as(renamed), {})) as BalanceReport;
    expect(mine.person).toEqual(personOf(renamed));
  });
});

describe("requests, calendar and the overview", () => {
  it("lists one's own requests, the people below a manager, and everyone's for HR alone", async () => {
    const ctx = await korea(board());
    await request.run(ctx.as(ALICE), { from: "2026-11-10", to: "2026-11-11" });
    expect((await requestsQuery.run(ctx.as(ALICE), {})) as RequestView[]).toHaveLength(1);
    expect((await requestsQuery.run(ctx.as(BOB), {})) as RequestView[]).toHaveLength(0);
    const team = (await requestsQuery.run(ctx.as(MANAGER), { scope: "team" })) as RequestView[];
    expect(team).toHaveLength(1);
    expect(team[0]?.decisionPath).toMatch(/^\/decisions\//);
    expect(team[0]?.cancellable).toBe(false);
    // A team is the people below the caller: nobody below Bob, nor below HR, who reads all.
    expect(await requestsQuery.run(ctx.as(BOB), { scope: "team" })).toEqual([]);
    expect(await requestsQuery.run(ctx.as(HR), { scope: "team" })).toEqual([]);
    await expect(requestsQuery.run(ctx.as(MANAGER), { scope: "all" })).rejects.toMatchObject({
      code: "hr_only",
    });
    expect(
      (await requestsQuery.run(ctx, { scope: "all", state: "requested" })) as RequestView[],
    ).toHaveLength(1);
    expect(
      await requestsQuery
        .run(ctx.as(BOB), { person: personOf(ALICE) })
        .catch((error: { code: string }) => error.code),
    ).toBe("not_visible");
  });

  it("says of a request what is read of it, the line in names", async () => {
    const ctx = await korea(board());
    const { waiting } = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    const [view] = (await requestsQuery.run(ctx.as(ALICE), {})) as RequestView[];
    expect(view?.request).toMatchObject({ state: "requested", decisionId: waiting });
    expect(view?.request).not.toHaveProperty("steps");
    expect(view?.request).not.toHaveProperty("personId");
    expect(view?.line[0]?.deciders.map((person) => person.login)).toEqual(["minho"]);
    expect(view?.decidedBy).toBeNull();
  });

  it("keeps a reason from whoever only the balances were opened to", async () => {
    const ctx = await korea(board(), { "balance-visibility": "everyone" });
    await request.run(ctx.as(ALICE), { from: "2026-11-10", reason: "A clinic" });
    const asked = { person: personOf(ALICE) };
    const seen = (await requestsQuery.run(ctx.as(BOB), asked)) as RequestView[];
    expect(seen[0]?.request).toMatchObject({ from: "2026-11-10", reason: "", note: null });
    const asManager = (await requestsQuery.run(ctx.as(MANAGER), asked)) as RequestView[];
    expect(asManager[0]?.request.reason).toBe("A clinic");
    const asHr = (await requestsQuery.run(ctx, asked)) as RequestView[];
    expect(asHr[0]?.request.reason).toBe("A clinic");
    const own = (await requestsQuery.run(ctx.as(ALICE), {})) as RequestView[];
    expect(own[0]?.request.reason).toBe("A clinic");
  });

  it("shows the note given with an answer to the person, their manager and HR, and keeps it from whoever only the balances were opened to", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard, { "balance-visibility": "everyone" });
    const made = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    theBoard.answer(made.waiting ?? "", "reject", MANAGER, "The release is that week.");
    await answered(ctx, made.waiting ?? "");
    const asked = { person: personOf(ALICE) };
    for (const who of [ALICE, MANAGER, HR]) {
      const [listed] = (await requestsQuery.run(ctx.as(who), asked)) as RequestView[];
      expect(listed?.request).toMatchObject({
        state: "rejected",
        note: "The release is that week.",
      });
      expect((await viewAs(ctx, who, idIn(made))).request.note).toBe("The release is that week.");
    }
    const [seen] = (await requestsQuery.run(ctx.as(BOB), asked)) as RequestView[];
    expect(seen?.request).toMatchObject({ state: "rejected", note: null });
    expect((await viewAs(ctx, BOB, idIn(made))).request.note).toBeNull();
  });

  it("lists twenty requests unless told how many, those that begin latest first", async () => {
    const ctx = await korea(board());
    // Twenty-one working days from Monday 2026-11-09, the morning of each asked for.
    const days: string[] = [];
    for (let day = new Date("2026-11-09T00:00:00Z"); days.length < 21; ) {
      if (day.getUTCDay() !== 0 && day.getUTCDay() !== 6) {
        days.push(day.toISOString().slice(0, 10));
      }
      day = new Date(day.getTime() + 86_400_000);
    }
    for (const from of days) {
      await request.run(ctx.as(ALICE), { from, part: "am" });
    }
    const listed = async (args: Record<string, unknown>) =>
      ((await requestsQuery.run(ctx.as(ALICE), args)) as RequestView[]).map(
        (view) => view.request.from,
      );
    const latestFirst = days.toReversed();
    expect(await listed({})).toEqual(latestFirst.slice(0, 20));
    expect(await listed({ limit: 21 })).toEqual(latestFirst);
    expect(await listed({ limit: 1 })).toEqual(latestFirst.slice(0, 1));
  });

  // The query lists as many as it is told to: the most is the bound it declares for --limit,
  // which the console holds a call to before the query runs.
  it.each([
    ["one is taken", 1, true],
    ["two hundred is taken", 200, true],
    ["two hundred and one is refused", 201, false],
    ["none is refused", 0, false],
    ["half a request is refused", 1.5, false],
    ["a word is refused", "many", false],
  ])("declares a --limit from one to two hundred: %s", (_what, limit, taken) => {
    expect(argsProblem(requestsQuery.args, { limit }) === undefined).toBe(taken);
  });

  it("says whether colleagues may read the kind, as HR set it for the calendar", async () => {
    const ctx = await korea(board());
    const asked = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    const { id } = asked.data as { id: string };
    const read = async () => (await requestView.run(ctx.as(ALICE), { id })) as RequestView;
    expect((await read()).typeShown).toBe(false);
    await configure.run(ctx, { "calendar-shows-type": "on" });
    expect((await read()).typeShown).toBe(true);
    expect(((await requestsQuery.run(ctx.as(ALICE), {})) as RequestView[])[0]?.typeShown).toBe(
      true,
    );
  });

  it("says whether HR's calendar shows the leave to everyone, for whoever tells it in a channel", async () => {
    const ctx = await korea(board());
    const asked = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    const { id } = asked.data as { id: string };
    const read = async () => (await requestView.run(ctx.as(ALICE), { id })) as RequestView;
    expect((await read()).shownToAll).toBe(true);
    for (const [visibility, shown] of [
      ["team", false],
      ["hr", false],
      ["everyone", true],
    ] as const) {
      await configure.run(ctx, { "calendar-visibility": visibility });
      expect((await read()).shownToAll).toBe(shown);
      const listed = (await requestsQuery.run(ctx.as(ALICE), {})) as RequestView[];
      expect(listed[0]?.shownToAll).toBe(shown);
    }
  });

  it("shows who is out by day, the kind only where allowed, never the reason, within the visibility setting", async () => {
    const ctx = await korea(board());
    await request.run(ctx.as(ALICE), { from: "2026-11-10", to: "2026-11-11", reason: "secret" });
    const asBob = (await calendar.run(ctx.as(BOB), NOVEMBER)) as CalendarReport;
    expect(asBob.scope).toBe("everyone");
    expect(asBob.entries.map((entry) => [entry.on, entry.type, entry.state])).toEqual([
      ["2026-11-10", null, "requested"],
      ["2026-11-11", null, "requested"],
    ]);
    expect(JSON.stringify(asBob)).not.toContain("secret");
    // Who is out and when: no id of the request, which its events carry to everyone.
    expect(Object.keys(asBob.entries[0] ?? {}).sort()).toEqual([
      "on",
      "part",
      "person",
      "state",
      "type",
    ]);
    const asManager = (await calendar.run(ctx.as(MANAGER), NOVEMBER)) as CalendarReport;
    expect(asManager.entries[0]?.type).toBe("annual");
    const team = await korea(board(), { "calendar-visibility": "team" });
    await request.run(team.as(ALICE), { from: "2026-11-10" });
    expect(((await calendar.run(team.as(BOB), NOVEMBER)) as CalendarReport).entries).toHaveLength(
      0,
    );
    expect(
      ((await calendar.run(team.as(MANAGER), NOVEMBER)) as CalendarReport).entries,
    ).toHaveLength(1);
    await expect(
      calendar.run(ctx.as(BOB), { from: "2026-01-01", to: "2026-12-31" }),
    ).rejects.toMatchObject({ code: "span" });
  });

  it("keeps a team's calendar to those who share a manager, and that manager", async () => {
    const peers = everyone().map((person) =>
      person.login === "bob" ? { ...person, managerId: personOf(MANAGER).id } : person,
    );
    const span = NOVEMBER;
    const team = await korea(board(), { "calendar-visibility": "team" }, peers);
    await request.run(team.as(ALICE), { from: "2026-11-10" });
    await enroll.run(team, { person: personOf(MANAGER), leave: "on", "hired-on": "2025-03-15" });
    await request.run(team.as(MANAGER), { from: "2026-11-12" });
    const asPeer = (await calendar.run(team.as(BOB), span)) as CalendarReport;
    expect(asPeer.scope).toBe("team");
    expect(asPeer.entries.map((entry) => entry.person.login)).toEqual(["alice", "minho"]);
    const asOutsider = (await calendar.run(team.as(HR), span)) as CalendarReport;
    expect(asOutsider.scope).toBe("hr");
    const closed = await korea(board(), { "calendar-visibility": "hr" }, peers);
    await request.run(closed.as(ALICE), { from: "2026-11-10" });
    const asMember = (await calendar.run(closed.as(BOB), span)) as CalendarReport;
    expect(asMember).toMatchObject({ scope: "self", entries: [] });
    const asManager = (await calendar.run(closed.as(MANAGER), span)) as CalendarReport;
    expect(asManager.scope).toBe("team");
    expect(asManager.entries).toHaveLength(1);
  });

  it("gives everyone an overview of their own, and the manager what waits", async () => {
    const ctx = await korea(board());
    await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    const alice = (await overview.run(ctx.as(ALICE), {})) as OverviewReport;
    expect(alice.enrolled).toBe(true);
    expect(alice.upcoming).toHaveLength(1);
    expect(alice.waiting).toHaveLength(0);
    expect(alice.balance?.types[0]?.available).toBe(14);
    const manager = (await overview.run(ctx.as(MANAGER), {})) as OverviewReport;
    expect(manager.waiting).toHaveLength(1);
    expect(manager.enrolled).toBe(false);
    const hr = (await overview.run(ctx, {})) as OverviewReport;
    expect(hr.counts).toEqual({ enrolled: 1, waiting: 1 });
  });

  it("draws leave whose cancellation waits as the leave it still is", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard);
    await annualCancelling(ctx, { cancel: "decision" });
    const id = await approvedBy(ctx, theBoard, "2026-11-10");
    await cancel.run(ctx.as(ALICE), { id });
    expect(stored(ctx).state).toBe("cancelling");
    const report = (await calendar.run(ctx.as(BOB), NOVEMBER)) as CalendarReport;
    expect(report.entries.map((entry) => [entry.on, entry.state])).toEqual([
      ["2026-11-10", "approved"],
    ]);
  });

  it("narrows the requests to a kind and to the days asked for", async () => {
    const ctx = await korea(board());
    await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    await request.run(ctx.as(ALICE), { from: "2026-11-20", type: "sick", reason: "flu" });
    const days = async (args: Record<string, unknown>) =>
      ((await requestsQuery.run(ctx.as(ALICE), args)) as RequestView[]).map(
        (view) => view.request.from,
      );
    expect(await days({ type: "sick" })).toEqual(["2026-11-20"]);
    expect(await days({ to: "2026-11-10" })).toEqual(["2026-11-10"]);
    expect(await days({ to: "2026-11-09" })).toEqual([]);
    expect(await days({ from: "2026-11-20" })).toEqual(["2026-11-20"]);
    expect(await days({ from: "2026-11-21" })).toEqual([]);
  });

  it("refuses a calendar that ends before it begins, or of more than 92 days", async () => {
    const ctx = await korea(board());
    const read = (from: string, to: string) => calendar.run(ctx.as(ALICE), { from, to });
    await expect(read("2026-11-10", "2026-11-09")).rejects.toMatchObject({ code: "span" });
    await expect(read("2026-11-01", "2027-02-01")).rejects.toMatchObject({ code: "span" });
    // November, December and January are 92 days.
    await expect(read("2026-11-01", "2027-01-31")).resolves.toBeTruthy();
  });
});

describe("one request in full", () => {
  it("answers its person, those above them, its line and HR, with the reason", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard);
    await request.run(ctx.as(ALICE), { from: "2026-11-10", reason: "family" });
    const id = ctx.all("requests")[0]?.id ?? "";
    for (const who of [ALICE, MANAGER, HR]) {
      const view = (await requestView.run(ctx.as(who), { id })) as RequestView;
      expect(view).toMatchObject({ id, request: { reason: "family", requestedVia: null } });
      expect(view.asked.map((person) => person.login)).toEqual(["minho"]);
    }
  });

  it("answers anyone else as if there were none, and the dates alone where balances are open", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard);
    await request.run(ctx.as(ALICE), { from: "2026-11-10", reason: "family" });
    const id = ctx.all("requests")[0]?.id ?? "";
    await expect(requestView.run(ctx.as(BOB), { id })).rejects.toMatchObject({
      code: "not_found",
    });
    await expect(requestView.run(ctx.as(BOB), { id: "requests-999999" })).rejects.toMatchObject({
      code: "not_found",
    });
    await configure.run(ctx, { "balance-visibility": "everyone" });
    const seen = (await requestView.run(ctx.as(BOB), { id })) as RequestView;
    expect(seen.request).toMatchObject({ from: "2026-11-10", reason: "" });
  });
});
