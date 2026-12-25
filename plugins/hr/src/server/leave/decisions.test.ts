import type { TestContext } from "@skillcdn/console/plugin/testing";
import { beforeEach, describe, expect, it } from "vitest";
import type {
  BalanceReport,
  LeaveRequest,
  OverviewReport,
  PeopleReport,
  RequestView,
} from "../../shared/contracts.js";
import { marks, requests } from "../collections.js";
import {
  api,
  balance,
  cancel,
  configure,
  enroll,
  onDecisionAnswered,
  overview,
  peopleQuery,
  request,
  requestsQuery,
  requestView,
  runDaily,
  setup,
} from "../index.js";
import {
  ADMIN,
  ALICE,
  annualCancelling,
  annualOf,
  answered,
  BOB,
  type Board,
  board,
  CONSOLE,
  caller,
  chain,
  consoleEvent,
  contextWith,
  deciderOf,
  eventFor,
  everyone,
  failingOnce,
  HR,
  KO_ALICE,
  korea,
  linesOf,
  lineWith,
  MANAGER,
  MANAGER_THEN_HR,
  personOf,
  pluginFor,
  restPerson,
  stored,
  withAdmin,
} from "../test-fakes.js";

/** Someone a console sent a decision on up to, whom no step of the line names. */
const SENT_ON = personOf(BOB).id;

describe("who stands above a person", () => {
  it("reaches every level below, with the same sight as the nearest manager", async () => {
    const ctx = await korea(board(), {}, chain());
    await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    const seen = (await balance.run(ctx.as(BOB), { person: personOf(ALICE) })) as BalanceReport;
    expect(seen.types[0]?.available).toBe(14);
    const theirs = (await requestsQuery.run(ctx.as(BOB), { scope: "team" })) as RequestView[];
    expect(theirs.map((view) => view.person.login)).toEqual(["alice"]);
    const people = (await peopleQuery.run(ctx.as(BOB), {})) as PeopleReport;
    expect(people.people.map((row) => row.person.login)).toEqual(["alice"]);
  });

  it("asks the nearest alone, so that those above it are not asked for every request", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard, {}, chain());
    const result = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    expect(deciderOf(theBoard, result.waiting)).toBe(personOf(MANAGER).id);
    const [view] = (await requestsQuery.run(ctx.as(BOB), { scope: "team" })) as RequestView[];
    expect(view?.mine).toBe(false);
    expect(await requestsQuery.run(ctx.as(BOB), { scope: "waiting" })).toEqual([]);
    expect(((await overview.run(ctx.as(BOB), {})) as OverviewReport).waiting).toEqual([]);
  });

  it("settles a request on the answer of anyone above the one asked", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard, {}, chain());
    const result = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    theBoard.answer(result.waiting ?? "", "approve", BOB);
    await answered(ctx, result.waiting ?? "");
    expect(stored(ctx)).toMatchObject({ state: "approved", decidedBy: personOf(BOB).id });
    expect(stored(ctx).steps[0]?.approvedBy[0]).toMatchObject({
      id: personOf(MANAGER).id,
      by: personOf(BOB).id,
    });
  });

  it("passes through someone who left, to whoever stands above them", async () => {
    const theBoard = board();
    const people = chain().map((person) =>
      person.login === "minho" ? { ...person, status: "deactivated" as const } : person,
    );
    const ctx = await korea(theBoard, {}, people);
    const result = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    expect(deciderOf(theBoard, result.waiting)).toBe(personOf(BOB).id);
  });

  it("ends where a directory goes round, or names someone unknown", async () => {
    const theBoard = board();
    const looped = chain().map((person) =>
      person.login === "bob" ? { ...person, managerId: personOf(ALICE).id } : person,
    );
    const ctx = await korea(theBoard, {}, looped);
    const result = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    expect(deciderOf(theBoard, result.waiting)).toBe(personOf(MANAGER).id);
    const reached = (await requestsQuery.run(ctx.as(BOB), { scope: "team" })) as RequestView[];
    expect(reached.map((view) => view.person.login)).toEqual(["alice"]);
    const stray = everyone().map((person) =>
      person.login === "alice"
        ? { ...person, managerId: "00000000-0000-7000-8000-00000000dead" }
        : person,
    );
    const other = await korea(board(), {}, stray);
    expect(((await balance.run(other.as(ALICE), {})) as BalanceReport).manager?.id).toBe(
      "00000000-0000-7000-8000-00000000dead",
    );
    await request.run(other.as(ALICE), { from: "2026-11-10" });
    expect(stored(other).steps[0]?.deciderIds).toEqual([personOf(HR).id]);
  });
});

describe("the line of a request", () => {
  it("asks the person's manager in the console, unless the line says otherwise", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard);
    const result = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    expect(deciderOf(theBoard, result.waiting)).toBe(personOf(MANAGER).id);
    await configure.run(ctx, {
      line: lineWith([{ sources: ["hr"], people: [], mode: "any" }]),
    });
    const toHr = await request.run(ctx.as(ALICE), { from: "2026-11-11" });
    expect(deciderOf(theBoard, toHr.waiting)).toBe(personOf(HR).id);
  });

  it("goes one higher with a second step of the manager", async () => {
    const theBoard = board();
    const ctx = await korea(
      theBoard,
      {
        line: lineWith([
          { sources: ["manager"], people: [], mode: "any" },
          { sources: ["manager"], people: [], mode: "any" },
        ]),
      },
      chain(),
    );
    const result = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    theBoard.answer(result.waiting ?? "", "approve", MANAGER);
    await answered(ctx, result.waiting ?? "");
    const second = stored(ctx).decisionId ?? "";
    expect(deciderOf(theBoard, second)).toBe(personOf(BOB).id);
  });

  it("asks the administrators where a person has no manager, never the person themselves", async () => {
    const theBoard = board();
    const ctx = contextWith(theBoard, withAdmin());
    await setup.run(ctx, { country: "kr" });
    await enroll.run(ctx, { person: personOf(BOB), leave: "on", "hired-on": "2025-03-15" });
    await enroll.run(ctx, { person: personOf(ADMIN), leave: "on", "hired-on": "2025-03-15" });
    const result = await request.run(ctx.as(BOB), { from: "2026-11-10" });
    expect(deciderOf(theBoard, result.waiting)).toBe(personOf(ADMIN).id);
    await request.run(ctx.as(ADMIN), { from: "2026-11-10" });
    expect(stored(ctx, 1).steps[0]?.deciderIds).toEqual([personOf(HR).id]);
  });

  it("goes where the console sends it where nobody else is left", async () => {
    const theBoard = board();
    const hana = restPerson(HR);
    const ctx = contextWith(theBoard, [hana]);
    await setup.run(ctx, { country: "kr" });
    await enroll.run(ctx.as(ADMIN), {
      person: personOf(HR),
      leave: "on",
      "hired-on": "2025-03-15",
    });
    const own = await request.run(ctx, { from: "2026-11-10" });
    expect(stored(ctx).steps[0]?.deciderIds).toEqual([]);
    expect(own.waiting).toBeDefined();
  });

  it("addresses a step any may answer to all of them, and closes on the first answer", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard, {
      line: lineWith([
        { sources: [], people: [personOf(MANAGER).id, personOf(BOB).id], mode: "any" },
      ]),
    });
    const result = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    const decision = theBoard.decisions.get(result.waiting ?? "") as unknown as {
      deciders: { id: string }[];
    };
    expect(decision.deciders.map((person) => person.id)).toEqual([
      personOf(MANAGER).id,
      personOf(BOB).id,
    ]);
    theBoard.answer(result.waiting ?? "", "approve", BOB);
    await answered(ctx, result.waiting ?? "");
    expect(stored(ctx)).toMatchObject({ state: "approved", decidedBy: personOf(BOB).id });
  });

  it("asks all of a step one after another, the days taken at the end alone", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard, {
      line: lineWith([
        { sources: [], people: [personOf(MANAGER).id, personOf(BOB).id], mode: "all" },
      ]),
    });
    const result = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    const first = result.waiting ?? "";
    expect(theBoard.decisions.get(first)?.question).toContain("approval 1/2");
    theBoard.answer(first, "approve", MANAGER);
    await answered(ctx, first);
    const second = stored(ctx).decisionId ?? "";
    expect(second).not.toBe(first);
    expect(stored(ctx)).toMatchObject({ state: "requested", step: 0 });
    expect(deciderOf(theBoard, second)).toBe(personOf(BOB).id);
    expect(theBoard.decisions.get(second)?.body).toContain("MINHO");
    expect(linesOf(ctx, "use")).toHaveLength(0);
    theBoard.answer(second, "approve", BOB);
    await answered(ctx, second);
    expect(stored(ctx)).toMatchObject({ state: "approved" });
    expect(linesOf(ctx, "use")).toHaveLength(1);
  });

  it("goes on to the next step, once though the answer is delivered twice", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard, {
      line: MANAGER_THEN_HR,
    });
    const result = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    const first = result.waiting ?? "";
    theBoard.answer(first, "approve", MANAGER);
    await answered(ctx, first);
    await answered(ctx, first);
    expect(theBoard.decisions.size).toBe(2);
    const second = stored(ctx).decisionId ?? "";
    expect(stored(ctx).step).toBe(1);
    expect(deciderOf(theBoard, second)).toBe(personOf(HR).id);
    theBoard.answer(second, "approve", HR);
    await answered(ctx, second);
    expect(stored(ctx).state).toBe("approved");
  });

  it("ends at a rejection, whatever step it comes at", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard, {
      line: MANAGER_THEN_HR,
    });
    const result = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    theBoard.answer(result.waiting ?? "", "approve", MANAGER);
    await answered(ctx, result.waiting ?? "");
    const second = stored(ctx).decisionId ?? "";
    theBoard.answer(second, "reject", HR, "not now");
    await answered(ctx, second);
    expect(stored(ctx)).toMatchObject({ state: "rejected", note: "not now" });
    expect(theBoard.decisions.size).toBe(2);
  });

  it("follows the first rule that holds in place of the default line", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard, {
      rules: lineWith([
        {
          name: "Long leave",
          kinds: [],
          daysAtLeast: 3,
          lateOnly: false,
          steps: [
            { sources: ["manager"], people: [], mode: "any" },
            { sources: ["hr"], people: [], mode: "any" },
          ],
        },
      ]),
    });
    await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    await request.run(ctx.as(ALICE), { from: "2026-11-16", to: "2026-11-18" });
    expect(stored(ctx, 0)).toMatchObject({ rule: null });
    expect(stored(ctx, 0).steps).toHaveLength(1);
    expect(stored(ctx, 1)).toMatchObject({ rule: "Long leave" });
    expect(stored(ctx, 1).steps).toHaveLength(2);
  });

  it("sends a late request to whoever an exception for late requests names, and one in time down the default line", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard, {
      rules: lineWith([
        {
          name: "Late",
          kinds: [],
          daysAtLeast: null,
          lateOnly: true,
          steps: [{ sources: ["hr"], people: [], mode: "any" }],
        },
      ]),
    });
    // It is 2026-11-06, and annual leave keeps no notice: leave of the day before is late, and
    // leave of the day itself in time.
    const late = await request.run(ctx.as(ALICE), { from: "2026-11-05" });
    const inTime = await request.run(ctx.as(ALICE), { from: "2026-11-06" });
    expect(stored(ctx, 0)).toMatchObject({ late: true, rule: "Late" });
    expect(deciderOf(theBoard, late.waiting)).toBe(personOf(HR).id);
    expect(stored(ctx, 1)).toMatchObject({ late: false, rule: null });
    expect(deciderOf(theBoard, inTime.waiting)).toBe(personOf(MANAGER).id);
    theBoard.answer(late.waiting ?? "", "approve", HR);
    await answered(ctx, late.waiting ?? "");
    expect(stored(ctx, 0)).toMatchObject({ state: "approved", decidedBy: personOf(HR).id });
  });

  it("travels a line of five steps, the most a line has, each asked in turn and the days taken at the end alone", async () => {
    const theBoard = board();
    const fifth = caller("00000000-0000-7000-8000-000000000006", "dana", ["member"]);
    const ctx = await korea(
      theBoard,
      {
        line: lineWith([
          { sources: ["manager"], people: [], mode: "any" },
          { sources: ["hr"], people: [], mode: "any" },
          { sources: ["admin"], people: [], mode: "any" },
          { sources: [], people: [personOf(BOB).id], mode: "any" },
          { sources: [], people: [personOf(fifth).id], mode: "any" },
        ]),
      },
      [...withAdmin(), restPerson(fifth)],
    );
    const made = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    expect(theBoard.decisions.get(made.waiting ?? "")?.question).toContain("approval 1/5");
    const line = [MANAGER, HR, ADMIN, BOB, fifth];
    const asked: (string | undefined)[] = [];
    for (const who of line) {
      const decisionId = stored(ctx).decisionId ?? "";
      asked.push(deciderOf(theBoard, decisionId));
      expect(linesOf(ctx, "use")).toHaveLength(0);
      theBoard.answer(decisionId, "approve", who);
      await answered(ctx, decisionId);
    }
    expect(asked).toEqual(line.map((who) => personOf(who).id));
    expect(theBoard.decisions.size).toBe(5);
    expect(stored(ctx)).toMatchObject({ state: "approved", decidedBy: personOf(fifth).id });
    expect(stored(ctx).steps.map((step) => step.approvedBy.length)).toEqual([1, 1, 1, 1, 1]);
    expect(linesOf(ctx, "use")).toHaveLength(1);
  });

  it("goes on up where the console refuses the one asked, and the job asks HR to mend it", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard, {}, chain());
    theBoard.refuse.add(personOf(MANAGER).id);
    const result = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    expect(deciderOf(theBoard, result.waiting)).toBe(personOf(BOB).id);
    await request.run(ctx.as(ALICE), { from: "2026-11-11" });
    // A call for a person writes no task on the board: the task waits for the job, once.
    expect(theBoard.tasks).toHaveLength(0);
    expect(ctx.all("chores")).toHaveLength(1);
    await runDaily(ctx.as(CONSOLE));
    const mend = () => theBoard.tasks.filter((task) => task.body.includes("MINHO"));
    expect(mend()).toHaveLength(1);
    expect(ctx.all("chores").every((chore) => chore.archivedAt !== null)).toBe(true);
    await runDaily(ctx.as(CONSOLE));
    expect(mend()).toHaveLength(1);
  });

  it("asks HR to mend the line at once where the plugin's hook raises the decision", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard, {
      line: MANAGER_THEN_HR,
    });
    const result = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    theBoard.refuse.add(personOf(HR).id);
    theBoard.answer(result.waiting ?? "", "approve", MANAGER);
    await answered(ctx, result.waiting ?? "");
    expect(stored(ctx).step).toBe(1);
    expect(theBoard.tasks).toHaveLength(1);
    expect(ctx.all("chores")).toHaveLength(0);
  });

  it("asks HR to mend the line at the daily job's next run where the board refused the hook's task", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard, {
      line: MANAGER_THEN_HR,
    });
    const result = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    theBoard.refuse.add(personOf(HR).id);
    // The board takes the decision that went on up, and not the task that says so.
    theBoard.refuse.add("tasks");
    theBoard.answer(result.waiting ?? "", "approve", MANAGER);
    await answered(ctx, result.waiting ?? "");
    expect(stored(ctx).step).toBe(1);
    expect(theBoard.tasks).toHaveLength(0);
    theBoard.refuse.delete("tasks");
    await runDaily(ctx.as(CONSOLE));
    await runDaily(ctx.as(CONSOLE));
    expect(theBoard.tasks.map((task) => task.title)).toEqual([
      expect.stringContaining("could not reach those asked for ALICE"),
    ]);
  });

  it("goes on to the administrators, then to HR, past those refused", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard, {}, withAdmin());
    theBoard.refuse.add(personOf(MANAGER).id);
    const toAdmin = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    expect(deciderOf(theBoard, toAdmin.waiting)).toBe(personOf(ADMIN).id);
    theBoard.refuse.add(personOf(ADMIN).id);
    const toHr = await request.run(ctx.as(ALICE), { from: "2026-11-11" });
    expect(deciderOf(theBoard, toHr.waiting)).toBe(personOf(HR).id);
  });

  it("offers the address of a decision only where the console shows it to the caller", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard, {}, chain());
    // A requester who may not see the board project raises the decision there all the same.
    theBoard.refuse.add("board");
    const result = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    const id = ctx.all("requests")[0]?.id ?? "";
    const path = `/decisions/${result.waiting}`;
    const first = (await requestsQuery.run(ctx.as(ALICE), {})) as RequestView[];
    expect(first[0]?.decisionPath).toBe(path);
    // Once the console no longer shows it to them, the pages offer nothing that is not found.
    theBoard.unseen.add(result.waiting ?? "");
    const hidden = (await requestsQuery.run(ctx.as(ALICE), {})) as RequestView[];
    expect(hidden[0]).toMatchObject({ decisionPath: null, cancelDecisionPath: null });
    const view = (await requestView.run(ctx.as(ALICE), { id })) as RequestView;
    expect(view.decisionPath).toBeNull();
    // Whoever it waits for has it without a read; whoever sees the board project, every one.
    const waiting = (await requestsQuery.run(ctx.as(MANAGER), {
      scope: "waiting",
    })) as RequestView[];
    expect(waiting[0]?.decisionPath).toBe(path);
    theBoard.refuse.delete("board");
    const seen = (await requestsQuery.run(ctx.as(ALICE), {})) as RequestView[];
    expect(seen[0]?.decisionPath).toBe(path);
  });

  it("refuses the request where nobody at all can be asked", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard);
    theBoard.refuse.add("everyone");
    await expect(request.run(ctx.as(ALICE), { from: "2026-11-10" })).rejects.toMatchObject({
      code: "decider_unavailable",
    });
    expect(await requestsQuery.run(ctx.as(ALICE), {})).toEqual([]);
  });

  it("refuses at once, in HR's words, while its board project is archived", async () => {
    const theBoard = board();
    theBoard.archived = true;
    const ctx = await korea(theBoard);
    await expect(request.run(ctx.as(KO_ALICE), { from: "2026-11-10" })).rejects.toMatchObject({
      code: "board_archived",
      message: expect.stringContaining("보관"),
    });
    // The console refused the first ask, before HR's own, and nobody further up the line is tried.
    expect(theBoard.asks.count).toBe(0);
    expect(await requestsQuery.run(ctx.as(ALICE), {})).toEqual([]);
  });

  it("puts what a person wrote in a decision as words on one line, never as the plugin's own", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard);
    const made = await request.run(ctx.as(ALICE), {
      from: "2026-11-10",
      reason: "family **now** [see](http://example.test)",
    });
    expect(theBoard.decisions.get(made.waiting ?? "")?.body).toContain(
      "Reason: family \\*\\*now\\*\\* \\[see\\](http://example.test)",
    );
    const forged = (await api.request.run(ctx.as(pluginFor(ALICE)), {
      from: "2026-11-12",
      reason: "ok\n\nApproved so far by Minho.",
    })) as { waiting: string | null };
    const body = theBoard.decisions.get(forged.waiting ?? "")?.body ?? "";
    expect(body).toContain("Reason: ok Approved so far by Minho.");
    expect(body).not.toContain("\n\nApproved so far by");
  });

  it.each([
    [
      "whom the console sent it to",
      (id: string) => JSON.stringify({ id, asked: [SENT_ON] }),
      [SENT_ON],
    ],
    ["the decision alone, as an older mark does", (id: string) => id, [personOf(HR).id]],
  ])(
    "asks the next step once where the answer comes again before the request was written, the mark naming %s",
    async (_what, summaryOf, asked) => {
      const theBoard = board();
      const ctx = await korea(theBoard, { line: MANAGER_THEN_HR });
      const first = (await request.run(ctx.as(ALICE), { from: "2026-11-10" })).waiting ?? "";
      const { steps } = stored(ctx);
      theBoard.answer(first, "approve", MANAGER);
      await answered(ctx, first);
      const second = stored(ctx).decisionId ?? "";
      // A delivery that raised the second decision and ended before it wrote the request leaves
      // the request as it was and the mark of the step: the next delivery reads the mark.
      await ctx.records(requests).update(ctx.all("requests")[0]?.id ?? "", {
        steps,
        step: 0,
        decisionId: first,
        asked: [personOf(MANAGER).id],
      });
      const mark = ctx.all("marks").find((one) => one.data.key === `next:${first}`);
      await ctx.records(marks).update(mark?.id ?? "", { summary: summaryOf(second) });
      await answered(ctx, first);
      expect(theBoard.asks.count).toBe(2);
      expect(stored(ctx)).toMatchObject({ step: 1, decisionId: second, asked });
    },
  );
});

describe("whom a decision went to", () => {
  it("is kept where the console sends the decision on up, and the request is theirs to find", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard, {}, chain());
    theBoard.refuse.add(personOf(MANAGER).id);
    await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    expect(stored(ctx).asked).toEqual([personOf(BOB).id]);
    expect(stored(ctx).steps[0]?.deciderIds).toEqual([personOf(MANAGER).id]);
    const bobs = (await requestsQuery.run(ctx.as(BOB), { scope: "waiting" })) as RequestView[];
    expect(bobs.map((view) => view.mine)).toEqual([true]);
    expect(bobs[0]?.asked.map((person) => person.login)).toEqual(["bob"]);
    expect(await requestsQuery.run(ctx.as(MANAGER), { scope: "waiting" })).toEqual([]);
  });

  it("follows the line to its next step, and to a cancellation", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard, {
      line: MANAGER_THEN_HR,
    });
    await annualCancelling(ctx, { cancel: "decision" });
    const asked = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    expect(stored(ctx).asked).toEqual([personOf(MANAGER).id]);
    theBoard.answer(asked.waiting ?? "", "approve", MANAGER);
    await answered(ctx, asked.waiting ?? "");
    expect(stored(ctx).asked).toEqual([personOf(HR).id]);
    theBoard.answer(stored(ctx).decisionId ?? "", "approve", HR);
    await answered(ctx, stored(ctx).decisionId ?? "");
    expect(stored(ctx).state).toBe("approved");
    await cancel.run(ctx.as(ALICE), { id: ctx.all("requests")[0]?.id ?? "" });
    expect(stored(ctx)).toMatchObject({ state: "cancelling", asked: [personOf(MANAGER).id] });
    expect(ctx.emitted.map((event) => event.kind)).toContain("leave-cancelling");
  });

  it("is the first decider alone where the console names no list", async () => {
    const theBoard = board();
    theBoard.unlisted = true;
    const ctx = await korea(theBoard);
    await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    expect(theBoard.decisions.get(stored(ctx).decisionId ?? "")?.deciders).toEqual([]);
    expect(stored(ctx).asked).toEqual([personOf(MANAGER).id]);
    const managers = (await requestsQuery.run(ctx.as(MANAGER), {
      scope: "waiting",
    })) as RequestView[];
    expect(managers.map((view) => view.mine)).toEqual([true]);
  });
});

describe("the decision answered", () => {
  let theBoard: Board;
  let ctx: TestContext;
  let decisionId: string;

  beforeEach(async () => {
    theBoard = board();
    ctx = await korea(theBoard);
    const result = await request.run(ctx.as(ALICE), { from: "2026-11-10", to: "2026-11-11" });
    decisionId = result.waiting ?? "";
  });

  it("approves from the event's key alone when the decision cannot be read", async () => {
    theBoard.answer(decisionId, "approve", MANAGER);
    theBoard.decisions.delete(decisionId);
    await onDecisionAnswered(
      ctx.as(CONSOLE),
      consoleEvent("decision.answered", {
        decisionId,
        option: "Approve",
        optionKey: "approve",
        // Answered through another plugin for the person, which the hook reads no differently.
        via: "messenger",
        actor: { id: personOf(MANAGER).id, login: "minho", name: "MINHO" },
      }),
    );
    expect(ctx.all("requests")[0]?.data).toMatchObject({
      state: "approved",
      decidedBy: personOf(MANAGER).id,
      // When the event says it was answered, an hour before the hook hears of it.
      decidedAt: "2026-11-06T01:00:00.000Z",
      note: null,
    });
    expect((await annualOf(ctx, ALICE)).available).toBe(13);
  });

  it("approves: the request moves, the days are taken, once", async () => {
    theBoard.answer(decisionId, "approve", MANAGER, "enjoy");
    await answered(ctx, decisionId);
    await answered(ctx, decisionId);
    const stored = ctx.all("requests")[0]?.data as unknown as LeaveRequest;
    expect(stored).toMatchObject({
      state: "approved",
      decidedBy: personOf(MANAGER).id,
      note: "enjoy",
    });
    expect(linesOf(ctx, "use")).toHaveLength(1);
    expect((await annualOf(ctx, ALICE)).available).toBe(13);
    expect(ctx.emitted.filter((item) => item.kind === "leave-approved")).toHaveLength(1);
  });

  it.each([
    ["the request", "requests", "update"],
    ["the days", "ledger", "create"],
  ] as const)(
    "approves in full where the write of %s failed and the answer is delivered again",
    async (_what, collection, write) => {
      theBoard.answer(decisionId, "approve", MANAGER, "enjoy");
      const flaky = failingOnce(ctx.as(CONSOLE), collection, write);
      await expect(onDecisionAnswered(flaky, eventFor(decisionId))).rejects.toMatchObject({
        code: "plugin.unavailable",
      });
      // Delivered again, and once more after it went well.
      for (const attempt of [2, 3]) {
        await onDecisionAnswered(flaky, { ...eventFor(decisionId), attempt });
      }
      expect(stored(ctx)).toMatchObject({
        state: "approved",
        decidedBy: personOf(MANAGER).id,
        note: "enjoy",
      });
      expect(linesOf(ctx, "use").map((line) => line.data)).toEqual([
        expect.objectContaining({ days: -2, by: personOf(MANAGER).id }),
      ]);
      expect((await annualOf(ctx, ALICE)).available).toBe(13);
      expect(ctx.emitted.filter((item) => item.kind === "leave-approved")).toHaveLength(1);
    },
  );

  it("takes the days once, and says so once, where two deliveries of the answer run at once", async () => {
    theBoard.answer(decisionId, "approve", MANAGER);
    await Promise.allSettled([answered(ctx, decisionId), answered(ctx, decisionId)]);
    expect(stored(ctx).state).toBe("approved");
    expect(linesOf(ctx, "use").filter((line) => line.archivedAt === null)).toHaveLength(1);
    expect((await annualOf(ctx, ALICE)).available).toBe(13);
    expect(ctx.emitted.filter((item) => item.kind === "leave-approved")).toHaveLength(1);
  });

  it("takes an answer through an agent as its person's", async () => {
    theBoard.answer(decisionId, "approve", MANAGER, "as we said", "their agent");
    await answered(ctx, decisionId);
    expect(ctx.all("requests")[0]?.data).toMatchObject({
      state: "approved",
      decidedBy: personOf(MANAGER).id,
      note: "as we said",
    });
  });

  it.each([
    ["themselves", undefined],
    ["through their agent", "their agent"],
  ])(
    "sends the request back where its person answers their own decision, %s",
    async (_how, agent) => {
      theBoard.answer(decisionId, "approve", ALICE, undefined, agent);
      await answered(ctx, decisionId);
      expect(stored(ctx)).toMatchObject({ state: "returned" });
      expect(stored(ctx).note).toContain("own answer");
      expect(linesOf(ctx, "use")).toHaveLength(0);
      expect((await annualOf(ctx, ALICE)).available).toBe(15);
    },
  );

  it("rejects: the request moves and the balance is whole", async () => {
    theBoard.answer(decisionId, "reject", MANAGER);
    await answered(ctx, decisionId);
    expect(ctx.all("requests")[0]?.data).toMatchObject({ state: "rejected" });
    expect((await annualOf(ctx, ALICE)).available).toBe(15);
  });

  it("returns the request when the decider answered in their own words", async () => {
    theBoard.answer(decisionId, "own", MANAGER);
    await answered(ctx, decisionId);
    expect(ctx.all("requests")[0]?.data).toMatchObject({
      state: "returned",
      note: "Only the first two days",
    });
  });

  it("returns the request with the note the decider gave under their own words", async () => {
    theBoard.answer(decisionId, "own", MANAGER, "The release is on the twelfth.");
    await answered(ctx, decisionId);
    expect(stored(ctx)).toMatchObject({
      state: "returned",
      decidedBy: personOf(MANAGER).id,
      note: "Only the first two days\nThe release is on the twelfth.",
    });
    expect((await annualOf(ctx, ALICE)).available).toBe(15);
  });

  // The console takes a note of 2,000 characters with an answer.
  it.each([
    ["an approval", "approve", "approved"],
    ["a rejection", "reject", "rejected"],
  ] as const)(
    "keeps whole a note of 2,000 characters given with %s",
    async (_what, option, state) => {
      const note = "n".repeat(2000);
      theBoard.answer(decisionId, option, MANAGER, note);
      await answered(ctx, decisionId);
      expect(stored(ctx)).toMatchObject({ state, note });
    },
  );

  // The decider's own words, of up to 120 characters, stand over a note of up to 2,000: the two
  // are more than a request keeps, and the request waited for good on a decision already answered.
  it("returns the request where the decider's own words and their note are more than it keeps, the note cut at its end", async () => {
    theBoard.answer(decisionId, "own", MANAGER, "n".repeat(2000));
    await answered(ctx, decisionId);
    const kept = stored(ctx);
    expect(kept).toMatchObject({ state: "returned", decidedBy: personOf(MANAGER).id });
    expect(kept.note).toBe(`Only the first two days\n${"n".repeat(1975)}…`);
    expect(kept.note).toHaveLength(2000);
  });

  // What a later console lets a decider write is not this plugin's to say: a note of any length
  // settles the request, and a character of two halves is not left as one where the note is cut.
  it.each([
    ["an approval", "approve", "approved", "n".repeat(5000), `${"n".repeat(1999)}…`],
    ["a rejection", "reject", "rejected", "n".repeat(5000), `${"n".repeat(1999)}…`],
    [
      "an approval cut inside a character",
      "approve",
      "approved",
      `${"n".repeat(1998)}😀 and more`,
      `${"n".repeat(1998)}…`,
    ],
  ] as const)(
    "settles the request whatever the length of the note given with %s",
    async (_what, option, state, note, kept) => {
      theBoard.answer(decisionId, option, MANAGER, note);
      await answered(ctx, decisionId);
      expect(stored(ctx)).toMatchObject({ state, note: kept });
    },
  );

  it("ignores a decision it knows nothing of", async () => {
    await answered(ctx, "00000000-0000-7000-8000-00000000dead");
    expect(ctx.all("requests")[0]?.data).toMatchObject({ state: "requested" });
  });

  it("takes a person's own answer where the console could ask nobody else", async () => {
    const theBoard = board();
    const ctx = contextWith(theBoard, [restPerson(HR)]);
    await setup.run(ctx, { country: "kr" });
    await enroll.run(ctx.as(ADMIN), {
      person: personOf(HR),
      leave: "on",
      "hired-on": "2025-03-15",
    });
    const own = await request.run(ctx, { from: "2026-11-10" });
    expect(stored(ctx).steps[0]?.deciderIds).toEqual([]);
    theBoard.answer(own.waiting ?? "", "approve", HR);
    await answered(ctx, own.waiting ?? "");
    expect(stored(ctx)).toMatchObject({ state: "approved", decidedBy: personOf(HR).id });
  });

  it.each([
    ["nothing", undefined],
    ["null", null],
    ["a text", "decision"],
    ["a number", 42],
    ["a list", [{ decisionId: "x" }]],
    ["no id", {}],
    ["an id that is a number", { decisionId: 42 }],
    ["an id that is an object", { decisionId: { decisionId: "x" } }],
    ["an id of no decision, however long", { decisionId: "x".repeat(100_000) }],
  ])("writes nothing for an event whose content is %s", async (_what, data) => {
    theBoard.answer(decisionId, "approve", MANAGER);
    const before = JSON.stringify([ctx.all("requests"), ctx.all("ledger")]);
    await onDecisionAnswered(ctx.as(CONSOLE), consoleEvent("decision.answered", data));
    expect(JSON.stringify([ctx.all("requests"), ctx.all("ledger")])).toBe(before);
    expect(ctx.emitted.filter((item) => item.kind === "leave-approved")).toEqual([]);
  });

  it("reads the answer from the event, and says so, where the console does not answer the decision's read", async () => {
    theBoard.answer(decisionId, "reject", MANAGER);
    theBoard.refuse.add("decision");
    await onDecisionAnswered(
      ctx.as(CONSOLE),
      consoleEvent("decision.answered", {
        decisionId,
        option: "Reject",
        optionKey: "reject",
        actor: { id: personOf(MANAGER).id, login: "minho", name: "MINHO" },
      }),
    );
    expect(stored(ctx)).toMatchObject({ state: "rejected", decidedBy: personOf(MANAGER).id });
    expect(ctx.logged).toEqual([
      expect.objectContaining({
        level: "warn",
        message: expect.stringContaining("could not be read"),
        fields: { decisionId, error: "the decision does not answer" },
      }),
    ]);
  });

  it("changes nothing for an event of a decision that still waits", async () => {
    const emitted = ctx.emitted.length;
    await answered(ctx, decisionId);
    expect(stored(ctx)).toMatchObject({ state: "requested", decidedBy: null, note: null });
    expect(ctx.emitted).toHaveLength(emitted);
  });
});
