import type { TestContext } from "@skillcdn/console/plugin/testing";
import { beforeEach, describe, expect, it } from "vitest";
import type {
  BalanceReport,
  LeaveRequest,
  OverviewReport,
  PeopleReport,
  RequestView,
} from "../../shared/contracts.js";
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
  chain,
  contextWith,
  everyone,
  HR,
  KO_ALICE,
  korea,
  lineWith,
  MANAGER,
  NOW,
  personOf,
  pluginFor,
  restPerson,
  stored,
  withAdmin,
} from "../test-fakes.js";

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
    expect(theBoard.decisions.get(result.waiting ?? "")?.decider.id).toBe(personOf(MANAGER).id);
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
    expect(theBoard.decisions.get(result.waiting ?? "")?.decider.id).toBe(personOf(BOB).id);
  });

  it("ends where a directory goes round, or names someone unknown", async () => {
    const theBoard = board();
    const looped = chain().map((person) =>
      person.login === "bob" ? { ...person, managerId: personOf(ALICE).id } : person,
    );
    const ctx = await korea(theBoard, {}, looped);
    const result = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    expect(theBoard.decisions.get(result.waiting ?? "")?.decider.id).toBe(personOf(MANAGER).id);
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
    expect(theBoard.decisions.get(result.waiting ?? "")?.decider.id).toBe(personOf(MANAGER).id);
    await configure.run(ctx, {
      line: lineWith([{ sources: ["hr"], people: [], mode: "any" }]),
    });
    const toHr = await request.run(ctx.as(ALICE), { from: "2026-11-11" });
    expect(theBoard.decisions.get(toHr.waiting ?? "")?.decider.id).toBe(personOf(HR).id);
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
    expect(theBoard.decisions.get(second)?.decider.id).toBe(personOf(BOB).id);
  });

  it("asks the administrators where a person has no manager, never the person themselves", async () => {
    const theBoard = board();
    const ctx = contextWith(theBoard, withAdmin());
    await setup.run(ctx, { country: "kr" });
    await enroll.run(ctx, { person: personOf(BOB), leave: "on", "hired-on": "2025-03-15" });
    await enroll.run(ctx, { person: personOf(ADMIN), leave: "on", "hired-on": "2025-03-15" });
    const result = await request.run(ctx.as(BOB), { from: "2026-11-10" });
    expect(theBoard.decisions.get(result.waiting ?? "")?.decider.id).toBe(personOf(ADMIN).id);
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
    expect(theBoard.decisions.get(second)?.decider.id).toBe(personOf(BOB).id);
    expect(theBoard.decisions.get(second)?.body).toContain("MINHO");
    expect(ctx.all("ledger").filter((line) => line.data.kind === "use")).toHaveLength(0);
    theBoard.answer(second, "approve", BOB);
    await answered(ctx, second);
    expect(stored(ctx)).toMatchObject({ state: "approved" });
    expect(ctx.all("ledger").filter((line) => line.data.kind === "use")).toHaveLength(1);
  });

  it("goes on to the next step, once though the answer is delivered twice", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard, {
      line: lineWith([
        { sources: ["manager"], people: [], mode: "any" },
        { sources: ["hr"], people: [], mode: "any" },
      ]),
    });
    const result = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    const first = result.waiting ?? "";
    theBoard.answer(first, "approve", MANAGER);
    await answered(ctx, first);
    await answered(ctx, first);
    expect(theBoard.decisions.size).toBe(2);
    const second = stored(ctx).decisionId ?? "";
    expect(stored(ctx).step).toBe(1);
    expect(theBoard.decisions.get(second)?.decider.id).toBe(personOf(HR).id);
    theBoard.answer(second, "approve", HR);
    await answered(ctx, second);
    expect(stored(ctx).state).toBe("approved");
  });

  it("ends at a rejection, whatever step it comes at", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard, {
      line: lineWith([
        { sources: ["manager"], people: [], mode: "any" },
        { sources: ["hr"], people: [], mode: "any" },
      ]),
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

  it("sends the request back where the person answers their own decision", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard);
    const result = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    theBoard.answer(result.waiting ?? "", "approve", ALICE);
    await answered(ctx, result.waiting ?? "");
    expect(stored(ctx)).toMatchObject({ state: "returned" });
    expect(stored(ctx).note).toContain("own answer");
    expect(ctx.all("ledger").filter((line) => line.data.kind === "use")).toHaveLength(0);
  });

  it("goes on up where the console refuses the one asked, and the job asks HR to mend it", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard, {}, chain());
    theBoard.refuse.add(personOf(MANAGER).id);
    const result = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    expect(theBoard.decisions.get(result.waiting ?? "")?.decider.id).toBe(personOf(BOB).id);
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
      line: lineWith([
        { sources: ["manager"], people: [], mode: "any" },
        { sources: ["hr"], people: [], mode: "any" },
      ]),
    });
    const result = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    theBoard.refuse.add(personOf(HR).id);
    theBoard.answer(result.waiting ?? "", "approve", MANAGER);
    await answered(ctx, result.waiting ?? "");
    expect(stored(ctx).step).toBe(1);
    expect(theBoard.tasks).toHaveLength(1);
    expect(ctx.all("chores")).toHaveLength(0);
  });

  it("goes on to the administrators, then to HR, past those refused", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard, {}, withAdmin());
    theBoard.refuse.add(personOf(MANAGER).id);
    const toAdmin = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    expect(theBoard.decisions.get(toAdmin.waiting ?? "")?.decider.id).toBe(personOf(ADMIN).id);
    theBoard.refuse.add(personOf(ADMIN).id);
    const toHr = await request.run(ctx.as(ALICE), { from: "2026-11-11" });
    expect(theBoard.decisions.get(toHr.waiting ?? "")?.decider.id).toBe(personOf(HR).id);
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
      message:
        "인사의 보드 프로젝트가 보관되어 있어, 관리자가 복원할 때까지 결정을 올릴 수 없습니다.",
    });
    // The console refused the first ask, before HR's own, and nobody further up the line is tried.
    expect(theBoard.asks.count).toBe(0);
    expect(await requestsQuery.run(ctx.as(ALICE), {})).toEqual([]);
    // Restored, the same request goes to the manager as before.
    const restored = await korea(board());
    const result = (await request.run(restored.as(ALICE), { from: "2026-11-10" })) as {
      waiting?: string;
    };
    expect(result.waiting).toBeDefined();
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
      line: lineWith([
        { sources: ["manager"], people: [], mode: "any" },
        { sources: ["hr"], people: [], mode: "any" },
      ]),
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

  const event = (id: string, said: Record<string, unknown> = {}) => ({
    source: "console" as const,
    id: "console:1",
    attempt: 1,
    kind: "console:decision.answered",
    at: NOW.toISOString(),
    plugin: null,
    project: { id: "p", key: "hr" },
    data: { decisionId: id, ...said },
  });

  it("approves from the event's key alone when the decision cannot be read", async () => {
    theBoard.answer(decisionId, "approve", MANAGER);
    theBoard.decisions.delete(decisionId);
    await onDecisionAnswered(
      ctx.as(CONSOLE),
      event(decisionId, {
        option: "Approve",
        optionKey: "approve",
        actor: { id: personOf(MANAGER).id, login: "minho", name: "MINHO" },
      }),
    );
    expect(ctx.all("requests")[0]?.data).toMatchObject({
      state: "approved",
      decidedBy: personOf(MANAGER).id,
      decidedAt: NOW.toISOString(),
      note: null,
    });
    expect((await annualOf(ctx, ALICE)).available).toBe(13);
  });

  it("approves: the request moves, the days are taken, once", async () => {
    theBoard.answer(decisionId, "approve", MANAGER, "enjoy");
    await onDecisionAnswered(ctx.as(CONSOLE), event(decisionId));
    await onDecisionAnswered(ctx.as(CONSOLE), event(decisionId));
    const stored = ctx.all("requests")[0]?.data as unknown as LeaveRequest;
    expect(stored).toMatchObject({
      state: "approved",
      decidedBy: personOf(MANAGER).id,
      note: "enjoy",
    });
    expect(ctx.all("ledger").filter((line) => line.data.kind === "use")).toHaveLength(1);
    expect((await annualOf(ctx, ALICE)).available).toBe(13);
    expect(ctx.emitted.filter((item) => item.kind === "leave-approved")).toHaveLength(1);
  });

  it("takes an answer through an agent as its person's", async () => {
    theBoard.answer(decisionId, "approve", MANAGER, "as we said", "their agent");
    await onDecisionAnswered(ctx.as(CONSOLE), event(decisionId));
    expect(ctx.all("requests")[0]?.data).toMatchObject({
      state: "approved",
      decidedBy: personOf(MANAGER).id,
      note: "as we said",
    });
  });

  it("does not let a person's agent approve that person's own leave", async () => {
    theBoard.answer(decisionId, "approve", ALICE, undefined, "their agent");
    await onDecisionAnswered(ctx.as(CONSOLE), event(decisionId));
    expect(ctx.all("requests")[0]?.data).toMatchObject({ state: "returned" });
    expect((await annualOf(ctx, ALICE)).available).toBe(15);
  });

  it("rejects: the request moves and the balance is whole", async () => {
    theBoard.answer(decisionId, "reject", MANAGER);
    await onDecisionAnswered(ctx.as(CONSOLE), event(decisionId));
    expect(ctx.all("requests")[0]?.data).toMatchObject({ state: "rejected" });
    expect((await annualOf(ctx, ALICE)).available).toBe(15);
  });

  it("returns the request when the decider answered in their own words", async () => {
    theBoard.answer(decisionId, "own", MANAGER);
    await onDecisionAnswered(ctx.as(CONSOLE), event(decisionId));
    expect(ctx.all("requests")[0]?.data).toMatchObject({
      state: "returned",
      note: "Only the first two days",
    });
  });

  it("ignores a decision it knows nothing of", async () => {
    await onDecisionAnswered(ctx.as(CONSOLE), event("00000000-0000-7000-8000-00000000dead"));
    expect(ctx.all("requests")[0]?.data).toMatchObject({ state: "requested" });
  });
});
