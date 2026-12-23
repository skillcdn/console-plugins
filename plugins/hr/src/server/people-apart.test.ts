// A console that keeps its people apart, against the console's test context: every door the
// plugin shows people through (the calendar, the overview, the balances, a request, the api, an
// announcement) tried as someone the console shows only some of them.
import type { PluginCaller } from "@skillcdn/console/plugin";
import type { TestContext } from "@skillcdn/console/plugin/testing";
import { describe, expect, it } from "vitest";
import type {
  BalanceReport,
  CalendarReport,
  ConfigReport,
  OverviewReport,
  PeopleReport,
  RequestPreview,
  RequestView,
} from "../shared/contracts.js";
import {
  api,
  balance,
  calendar,
  configQuery,
  configure,
  enroll,
  ledgerQuery,
  onDecisionAnswered,
  overview,
  peopleQuery,
  preview,
  request,
  requestsQuery,
  requestView,
  runDaily,
  setup,
} from "./index.js";
import {
  ALICE,
  type Apart,
  apartFor,
  BOB,
  type Board,
  board,
  CONSOLE,
  contextWith,
  everyone,
  HR,
  idIn,
  MANAGER,
  NOW,
  PLUGIN_ITSELF,
  personOf,
  pluginFor,
  type RestPerson,
} from "./test-fakes.js";
import { serverWords } from "./words.js";

describe("a console that keeps its people apart", () => {
  const SPAN = { from: "2026-11-01", to: "2026-11-30" };
  const idOf = (who: PluginCaller) => personOf(who).id;

  /** Leave set up as `korea` sets it up, on a console that shows the caller whom `apart` names. */
  async function apartKorea(
    apart: Apart,
    config: Parameters<typeof configure.run>[1] = {},
    people: RestPerson[] = everyone(),
    theBoard: Board = board(),
  ): Promise<TestContext> {
    const ctx = contextWith(theBoard, people, { apart });
    await setup.run(ctx, { country: "kr" });
    await configure.run(ctx, config);
    await enroll.run(ctx, { person: personOf(ALICE), leave: "on", "hired-on": "2025-03-15" });
    return ctx;
  }

  const outFor = async (ctx: TestContext, who: PluginCaller): Promise<string[]> =>
    ((await calendar.run(ctx.as(who), SPAN)) as CalendarReport).entries.map(
      (entry) => entry.person.login,
    );

  const codeOf = (error: { code: string }) => error.code;

  it("shows a member, of everyone who is out, those the console shows them", async () => {
    const apart = apartFor(BOB, HR);
    const ctx = await apartKorea(apart);
    await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    apart.asked.length = 0;
    const report = (await calendar.run(ctx.as(BOB), SPAN)) as CalendarReport;
    expect(report.scope).toBe("everyone");
    expect(report.entries).toEqual([]);
    // Asked of the console, as its own page of people is: nothing is worked out here.
    expect(apart.asked).toEqual(["list"]);
    expect(JSON.stringify(report)).not.toContain(idOf(ALICE));
    apart.seen = new Set([idOf(BOB), idOf(ALICE)]);
    expect(await outFor(ctx, BOB)).toEqual(["alice"]);
    // Their own leave is theirs, whomever the console shows them.
    apart.seen = new Set();
    expect(await outFor(ctx, ALICE)).toEqual(["alice"]);
  });

  it("shows who is out today on the overview by the same rule", async () => {
    const apart = apartFor(BOB);
    const ctx = await apartKorea(apart, { line: "[]" });
    await request.run(ctx, { from: "2026-11-06", person: personOf(ALICE), approved: true });
    const out = async () =>
      ((await overview.run(ctx.as(BOB), {})) as OverviewReport).outToday.map(
        (entry) => entry.person.login,
      );
    expect(await out()).toEqual([]);
    apart.seen = new Set([idOf(BOB), idOf(ALICE)]);
    expect(await out()).toEqual(["alice"]);
  });

  it("keeps the people below a manager theirs, and everyone HR's, whatever the console shows", async () => {
    const apart = apartFor(MANAGER);
    const ctx = await apartKorea(apart, { "calendar-visibility": "hr" });
    await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    expect(await outFor(ctx, MANAGER)).toEqual(["alice"]);
    apart.asked.length = 0;
    expect(await outFor(ctx, HR)).toEqual(["alice"]);
    const rows = (await peopleQuery.run(ctx.as(HR), {})) as PeopleReport;
    expect(rows.people).toHaveLength(4);
    // HR's role opens everyone: no caller's view is asked for.
    expect(apart.asked).toEqual([]);
  });

  it("narrows a team's calendar to those of the team the console shows", async () => {
    const peers = everyone().map((person) =>
      person.login === "bob" ? { ...person, managerId: idOf(MANAGER) } : person,
    );
    // The console shows a member whom they report to; Alice, a peer, shares no project with Bob.
    const apart = apartFor(BOB, MANAGER);
    const ctx = await apartKorea(apart, { "calendar-visibility": "team" }, peers);
    await enroll.run(ctx, { person: personOf(MANAGER), leave: "on", "hired-on": "2025-03-15" });
    await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    await request.run(ctx.as(MANAGER), { from: "2026-11-12" });
    expect(await outFor(ctx, BOB)).toEqual(["minho"]);
    apart.seen = new Set([idOf(BOB), idOf(MANAGER), idOf(ALICE)]);
    expect(await outFor(ctx, BOB)).toEqual(["alice", "minho"]);
  });

  it("opens the balances to everyone the console shows the caller, and no further", async () => {
    const apart = apartFor(BOB);
    const ctx = await apartKorea(apart, { "balance-visibility": "everyone" });
    const made = await request.run(ctx.as(ALICE), { from: "2026-11-10", reason: "family" });
    const id = idIn(made);
    const alice = personOf(ALICE);
    expect(await balance.run(ctx.as(BOB), { person: alice }).catch(codeOf)).toBe("not_visible");
    expect(await ledgerQuery.run(ctx.as(BOB), { person: alice }).catch(codeOf)).toBe("not_visible");
    expect(await requestsQuery.run(ctx.as(BOB), { person: alice }).catch(codeOf)).toBe(
      "not_visible",
    );
    // One the caller may not read is answered as if there were none.
    expect(await requestView.run(ctx.as(BOB), { id }).catch(codeOf)).toBe("not_found");

    // Shown Alice, Bob reads her days; of her line, nobody the console does not show him.
    apart.seen = new Set([idOf(BOB), idOf(ALICE)]);
    const report = (await balance.run(ctx.as(BOB), { person: alice })) as BalanceReport;
    expect(report.person.login).toBe("alice");
    expect(report.manager).toBeNull();
    const view = (await requestView.run(ctx.as(BOB), { id })) as RequestView;
    expect(view.person.login).toBe("alice");
    expect(view.request.reason).toBe("");
    expect(view.line.map((step) => [step.deciders, step.state])).toEqual([[[], "waiting"]]);
    expect(view.asked).toEqual([]);
    const listed = (await requestsQuery.run(ctx.as(BOB), { person: alice })) as RequestView[];
    expect(JSON.stringify([report, view, listed])).not.toContain(idOf(MANAGER));

    apart.seen = new Set([idOf(BOB), idOf(ALICE), idOf(MANAGER)]);
    const shown = (await balance.run(ctx.as(BOB), { person: alice })) as BalanceReport;
    expect(shown.manager?.login).toBe("minho");
    const whole = (await requestView.run(ctx.as(BOB), { id })) as RequestView;
    expect(whole.line[0]?.deciders.map((person) => person.login)).toEqual(["minho"]);
    expect(whole.asked.map((person) => person.login)).toEqual(["minho"]);
  });

  it("names who decides to whoever the request is for, shown to them or not", async () => {
    const theBoard = board();
    // The console shows Alice nobody but herself, and Minho nobody but himself.
    const apart = apartFor(ALICE);
    const ctx = await apartKorea(apart, {}, everyone(), theBoard);
    const made = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    const id = idIn(made);
    const own = (await requestView.run(ctx.as(ALICE), { id })) as RequestView;
    expect(own.line[0]?.deciders.map((person) => person.login)).toEqual(["minho"]);
    expect(own.asked.map((person) => person.login)).toEqual(["minho"]);
    const before = (await preview.run(ctx.as(ALICE), { from: "2026-11-12" })) as RequestPreview;
    expect(before.line[0]?.deciders.map((person) => person.login)).toEqual(["minho"]);
    expect(((await balance.run(ctx.as(ALICE), {})) as BalanceReport).manager?.login).toBe("minho");
    // Whoever is asked reads whose leave it is, and why.
    apart.seen = new Set([idOf(MANAGER)]);
    const waiting = (await requestsQuery.run(ctx.as(MANAGER), {
      scope: "waiting",
    })) as RequestView[];
    expect(waiting.map((view) => view.person.login)).toEqual(["alice"]);
    theBoard.answer(made.waiting ?? "", "approve", MANAGER);
    await onDecisionAnswered(ctx.as(CONSOLE), {
      source: "console",
      id: "console:apart",
      attempt: 1,
      kind: "console:decision.answered",
      at: NOW.toISOString(),
      plugin: null,
      project: { id: "p", key: "hr" },
      data: { decisionId: made.waiting },
    });
    apart.seen = new Set([idOf(ALICE)]);
    const decided = (await requestView.run(ctx.as(ALICE), { id })) as RequestView;
    expect(decided.request.state).toBe("approved");
    expect(decided.decidedBy?.login).toBe("minho");
  });

  it("asks for no caller's view where nobody calls: the hook and the daily job", async () => {
    const theBoard = board();
    const apart = apartFor();
    const ctx = await apartKorea(apart, {}, everyone(), theBoard);
    const made = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    apart.asked.length = 0;
    theBoard.answer(made.waiting ?? "", "approve", MANAGER);
    await onDecisionAnswered(ctx.as(CONSOLE), {
      source: "console",
      id: "console:apart",
      attempt: 1,
      kind: "console:decision.answered",
      at: NOW.toISOString(),
      plugin: null,
      project: { id: "p", key: "hr" },
      data: { decisionId: made.waiting },
    });
    await runDaily(ctx.as(CONSOLE));
    expect(ctx.all("requests")[0]?.data).toMatchObject({ state: "approved" });
    // The console refuses that read to a hook and a job, so none is made for them.
    expect(apart.asked).toEqual([]);
  });

  it("takes a person named through the api for one the console shows the caller", async () => {
    const apart = apartFor(BOB);
    const ctx = await apartKorea(apart, { "balance-visibility": "everyone" });
    apart.asked.length = 0;
    await expect(
      api.balance.run(ctx.as(pluginFor(BOB)), { personId: idOf(ALICE) }),
    ).rejects.toMatchObject({
      code: "unknown_person",
    });
    expect(apart.asked).toEqual(["get"]);
    apart.seen = new Set([idOf(BOB), idOf(ALICE)]);
    const report = (await api.balance.run(ctx.as(pluginFor(BOB)), {
      personId: idOf(ALICE),
    })) as BalanceReport;
    expect(report.person.login).toBe("alice");
    // A plugin as itself has no caller whose view it would be: it reads by its roles alone.
    apart.seen = new Set();
    apart.asked.length = 0;
    const itself = (await api.balance.run(ctx.as(PLUGIN_ITSELF), {
      personId: idOf(ALICE),
    })) as BalanceReport;
    expect(itself.person.login).toBe("alice");
    expect(apart.asked).toEqual([]);
  });

  it("tells HR whom everyone is, and says nothing of it where the console shows everyone", async () => {
    const said = serverWords("en").peopleApart;
    const apart = apartFor();
    const ctx = contextWith(board(), everyone(), { apart });
    expect((await setup.run(ctx, { country: "kr" })).text).toContain(said);
    // Nothing is opened to everyone: there is nothing to say.
    expect((await configure.run(ctx, { "calendar-visibility": "hr" })).text).not.toContain(said);
    expect((await configure.run(ctx, { "balance-visibility": "everyone" })).text).toContain(said);
    expect(((await configQuery.run(ctx, {})) as ConfigReport).peopleApart).toBe(true);
    expect(serverWords("ko").peopleApart).not.toBe(said);

    const open = contextWith(board());
    expect((await setup.run(open, { country: "kr" })).text).not.toContain(said);
    expect((await configure.run(open, { "calendar-visibility": "everyone" })).text).not.toContain(
      said,
    );
    expect(((await configQuery.run(open, {})) as ConfigReport).peopleApart).toBe(false);
  });
});
