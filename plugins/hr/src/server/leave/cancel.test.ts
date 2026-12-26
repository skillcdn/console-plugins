import { describe, expect, it } from "vitest";
import type { LeaveType, OverviewReport, RequestView, TypeView } from "../../shared/contracts.js";
import {
  cancel,
  onDecisionAnswered,
  overview,
  request,
  requestsQuery,
  type,
  typesQuery,
} from "../index.js";
import {
  ALICE,
  annualCancelling,
  annualOf,
  answered,
  approvedBy,
  BOB,
  board,
  CONSOLE,
  deciderOf,
  eventFor,
  failingOnce,
  HR,
  heldOnce,
  idIn,
  KO_ALICE,
  KO_HR,
  kindOf,
  korea,
  linesOf,
  MANAGER,
  personOf,
  stored,
  viewAs,
  writtenLeave,
} from "../test-fakes.js";

describe("cancel", () => {
  it("cancels a request still waiting at once, whatever the rule, and gives nothing back since nothing was taken", async () => {
    const ctx = await korea(board());
    await annualCancelling(ctx, { cancel: "hr", "cancel-late": "hr" });
    const made = await request.run(ctx.as(ALICE), { from: "2026-11-20" });
    const id = idIn(made);
    expect(made.waiting).toBeDefined();
    expect((await viewAs(ctx, ALICE, id)).cancellation).toBe("now");
    const cancelled = await cancel.run(ctx.as(ALICE), { id });
    expect(cancelled.text).toContain("Cancelled");
    expect(stored(ctx).state).toBe("cancelled");
    expect(linesOf(ctx, "reverse")).toHaveLength(0);
    expect((await annualOf(ctx, ALICE)).available).toBe(15);
  });

  it("says that a request still waiting is cancelled, though it took no days to give back", async () => {
    const ctx = await korea(board());
    const made = await request.run(ctx.as(ALICE), { from: "2026-11-20" });
    await cancel.run(ctx.as(ALICE), { id: idIn(made) });
    expect(ctx.emitted.filter((event) => event.kind === "leave-cancelled")).toEqual([
      { kind: "leave-cancelled", data: { requestId: idIn(made) } },
    ]);
  });

  it("says who cancelled it at once, its person or HR, and nobody where a decision did", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard);
    const waiting = idIn(await request.run(ctx.as(ALICE), { from: "2026-11-20" }));
    expect((await viewAs(ctx, HR, waiting)).cancelledBy).toBeNull();
    await cancel.run(ctx.as(ALICE), { id: waiting });
    expect((await viewAs(ctx, HR, waiting)).cancelledBy?.id).toBe(personOf(ALICE).id);
    const byHr = await approvedBy(ctx, theBoard, "2026-11-10");
    await cancel.run(ctx.as(HR), { id: byHr });
    expect((await viewAs(ctx, ALICE, byHr)).cancelledBy?.id).toBe(personOf(HR).id);
    await annualCancelling(ctx, { cancel: "decision" });
    const decided = await approvedBy(ctx, theBoard, "2026-11-12");
    const asked = await cancel.run(ctx.as(ALICE), { id: decided });
    theBoard.answer(asked.waiting ?? "", "approve", MANAGER);
    await answered(ctx, asked.waiting ?? "");
    const view = await viewAs(ctx, ALICE, decided);
    expect(view.request.state).toBe("cancelled");
    expect(view.cancelledBy).toBeNull();
  });

  it("gives the days back when approved leave that has not begun is cancelled freely", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard);
    const id = await approvedBy(ctx, theBoard, "2026-11-10", "2026-11-11");
    expect((await annualOf(ctx, ALICE)).available).toBe(13);
    await cancel.run(ctx.as(ALICE), { id, reason: "plans changed" });
    expect(ctx.all("requests")[0]?.data).toMatchObject({
      state: "cancelled",
      note: "plans changed",
    });
    expect(linesOf(ctx, "reverse")).toHaveLength(1);
    expect((await annualOf(ctx, ALICE)).available).toBe(15);
  });

  it("raises a decision where the kind's rule asks for one, and keeps the leave when refused", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard);
    await annualCancelling(ctx, { cancel: "decision" });
    const id = await approvedBy(ctx, theBoard, "2026-11-10", "2026-11-11");
    const result = await cancel.run(ctx.as(ALICE), { id });
    expect(result.waiting).toBeDefined();
    expect(ctx.all("requests")[0]?.data).toMatchObject({
      state: "cancelling",
      cancelDecisionId: result.waiting,
    });
    theBoard.answer(result.waiting ?? "", "reject", MANAGER);
    await answered(ctx, result.waiting ?? "");
    expect(ctx.all("requests")[0]?.data).toMatchObject({ state: "approved" });
    expect((await annualOf(ctx, ALICE)).available).toBe(13);
  });

  it.each([
    [
      "allowed with a note, the note",
      "approve",
      "Next week, then.",
      "cancelled",
      "Next week, then.",
    ],
    [
      "allowed with none, the reason it was asked with",
      "approve",
      undefined,
      "cancelled",
      "plans changed",
    ],
    ["refused with a note, the note", "reject", "Not that day.", "approved", "Not that day."],
    [
      "refused with none, the words of the refusal",
      "reject",
      undefined,
      "approved",
      "Keep the leave as approved",
    ],
    [
      "answered in the decider's own words, those words",
      "own",
      undefined,
      "approved",
      "Only the first two days",
    ],
    [
      "answered in the decider's own words with a note, the words and the note under them",
      "own",
      "The release is that week.",
      "approved",
      "Only the first two days\nThe release is that week.",
    ],
    [
      "allowed with a note past what a request keeps, the note cut at its end",
      "approve",
      "n".repeat(5000),
      "cancelled",
      `${"n".repeat(1999)}…`,
    ],
    [
      "refused with a note past what a request keeps, the note cut at its end",
      "reject",
      "n".repeat(5000),
      "approved",
      `${"n".repeat(1999)}…`,
    ],
  ] as const)(
    "writes on the request what its cancellation was answered with: %s",
    async (_what, option, given, state, note) => {
      const theBoard = board();
      const ctx = await korea(theBoard);
      await annualCancelling(ctx, { cancel: "decision" });
      const id = await approvedBy(ctx, theBoard, "2026-11-10");
      const asked = await cancel.run(ctx.as(ALICE), { id, reason: "plans changed" });
      expect(stored(ctx)).toMatchObject({ state: "cancelling", note: "plans changed" });
      theBoard.answer(asked.waiting ?? "", option, MANAGER, given);
      await answered(ctx, asked.waiting ?? "");
      expect(stored(ctx)).toMatchObject({ state, note });
    },
  );

  // The console holds a decider's own words to a line of its own length, which is not this
  // plugin's to rely on: words past what a request keeps settle the cancellation all the same.
  it("keeps the leave where the words its cancellation was answered in are more than a request keeps", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard);
    await annualCancelling(ctx, { cancel: "decision" });
    const id = await approvedBy(ctx, theBoard, "2026-11-10");
    const asked = await cancel.run(ctx.as(ALICE), { id });
    theBoard.answer(asked.waiting ?? "", "own", MANAGER);
    const decision = theBoard.decisions.get(asked.waiting ?? "");
    if (decision === undefined) {
      throw new Error("no decision was raised");
    }
    theBoard.decisions.set(decision.id, {
      ...decision,
      options: decision.options.map((option) =>
        option.id === decision.answer?.option ? { ...option, label: "w".repeat(3000) } : option,
      ),
    });
    await answered(ctx, decision.id);
    expect(stored(ctx)).toMatchObject({ state: "approved", note: `${"w".repeat(1999)}…` });
  });

  it("waits for whoever approved the leave, and finds its way to their list", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard);
    await annualCancelling(ctx, { cancel: "decision" });
    const asked = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    theBoard.answer(asked.waiting ?? "", "approve", MANAGER);
    await answered(ctx, asked.waiting ?? "");
    const id = ctx.all("requests")[0]?.id ?? "";
    const cancelling = await cancel.run(ctx.as(ALICE), { id });
    expect(deciderOf(theBoard, cancelling.waiting)).toBe(personOf(MANAGER).id);
    const views = (await requestsQuery.run(ctx.as(MANAGER), {
      scope: "waiting",
    })) as RequestView[];
    expect(views.map((view) => view.request.state)).toEqual(["cancelling"]);
    const report = (await overview.run(ctx.as(MANAGER), {})) as OverviewReport;
    expect(report.waiting.map((view) => view.id)).toEqual([id]);
  });

  it("keeps the leave where its person allows their own cancellation, and lets anyone asked allow it", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard);
    await annualCancelling(ctx, { cancel: "decision" });
    const id = await approvedBy(ctx, theBoard, "2026-11-10");
    const first = await cancel.run(ctx.as(ALICE), { id });
    theBoard.answer(first.waiting ?? "", "approve", ALICE);
    await answered(ctx, first.waiting ?? "");
    expect(stored(ctx)).toMatchObject({ state: "approved" });
    expect(stored(ctx).note).toContain("own answer");
    expect(linesOf(ctx, "reverse")).toHaveLength(0);
    const second = await cancel.run(ctx.as(ALICE), { id });
    theBoard.answer(second.waiting ?? "", "approve", MANAGER);
    await answered(ctx, second.waiting ?? "");
    expect(stored(ctx)).toMatchObject({ state: "cancelled" });
    expect(linesOf(ctx, "reverse")).toHaveLength(1);
  });

  it.each([
    ["the days", "ledger", "create"],
    ["the request", "requests", "update"],
  ] as const)(
    "cancels in full by a decision where the write of %s failed and the answer is delivered again",
    async (_what, collection, write) => {
      const theBoard = board();
      const ctx = await korea(theBoard);
      await annualCancelling(ctx, { cancel: "decision" });
      const id = await approvedBy(ctx, theBoard, "2026-11-10", "2026-11-11");
      const decisionId = (await cancel.run(ctx.as(ALICE), { id })).waiting ?? "";
      theBoard.answer(decisionId, "approve", MANAGER);
      const flaky = failingOnce(ctx.as(CONSOLE), collection, write);
      await expect(onDecisionAnswered(flaky, eventFor(decisionId))).rejects.toMatchObject({
        code: "plugin.unavailable",
      });
      // Delivered again, and once more after it went well.
      for (const attempt of [2, 3]) {
        await onDecisionAnswered(flaky, { ...eventFor(decisionId), attempt });
      }
      expect(stored(ctx).state).toBe("cancelled");
      expect(linesOf(ctx, "reverse")).toHaveLength(1);
      expect((await annualOf(ctx, ALICE)).available).toBe(15);
      expect(ctx.emitted.filter((event) => event.kind === "leave-cancelled")).toHaveLength(1);
    },
  );

  it("refuses another person's request, and one that is not there", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard);
    const id = await approvedBy(ctx, theBoard, "2026-11-10", "2026-11-11");
    await expect(cancel.run(ctx.as(BOB), { id })).rejects.toMatchObject({
      code: "not_yours",
    });
    await expect(
      cancel.run(ctx.as(ALICE), { id: "00000000-0000-7000-8000-00000000beef" }),
    ).rejects.toMatchObject({
      code: "not_found",
    });
  });

  it("refuses a cancellation that already waits, and of a request that is closed", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard);
    await annualCancelling(ctx, { cancel: "decision" });
    const waiting = await approvedBy(ctx, theBoard, "2026-11-10");
    await cancel.run(ctx.as(ALICE), { id: waiting });
    await expect(cancel.run(ctx.as(ALICE), { id: waiting })).rejects.toMatchObject({
      code: "already_cancelling",
    });
    expect(theBoard.asks.count).toBe(2);
    const rejected = await request.run(ctx.as(ALICE), { from: "2026-11-12" });
    theBoard.answer(rejected.waiting ?? "", "reject", MANAGER);
    await answered(ctx, rejected.waiting ?? "");
    const cancelled = idIn(await request.run(ctx.as(ALICE), { from: "2026-11-13" }));
    await cancel.run(ctx.as(ALICE), { id: cancelled });
    for (const id of [idIn(rejected), cancelled]) {
      await expect(cancel.run(ctx.as(ALICE), { id })).rejects.toMatchObject({ code: "closed" });
      await expect(cancel.run(ctx, { id })).rejects.toMatchObject({ code: "closed" });
    }
  });

  it.each([
    ["the request", "requests", "update"],
    ["the days", "ledger", "create"],
  ] as const)(
    "cancels in full where the write of %s failed and the cancellation is asked again",
    async (_what, collection, write) => {
      const theBoard = board();
      const ctx = await korea(theBoard);
      const id = await approvedBy(ctx, theBoard, "2026-11-10", "2026-11-11");
      const said = () => ctx.emitted.filter((event) => event.kind === "leave-cancelled");
      const flaky = failingOnce(ctx.as(ALICE), collection, write);
      await expect(cancel.run(flaky, { id, reason: "plans changed" })).rejects.toMatchObject({
        code: "plugin.unavailable",
      });
      // Whoever may not cancel it is refused as before, and finishes nothing.
      await expect(cancel.run(ctx.as(BOB), { id })).rejects.toMatchObject({ code: "not_yours" });
      expect(linesOf(ctx, "reverse")).toHaveLength(0);
      const again = await cancel.run(flaky, { id, reason: "plans changed" });
      expect(again.text).toContain("Cancelled");
      expect(idIn(again)).toBe(id);
      expect(stored(ctx)).toMatchObject({ state: "cancelled", note: "plans changed" });
      expect((await annualOf(ctx, ALICE)).available).toBe(15);
      // Asked once more, by the person or by HR, it is closed: nothing more is written or said.
      await expect(cancel.run(ctx.as(ALICE), { id })).rejects.toMatchObject({ code: "closed" });
      await expect(cancel.run(ctx, { id })).rejects.toMatchObject({ code: "closed" });
      expect(linesOf(ctx, "reverse")).toHaveLength(1);
      expect(said()).toHaveLength(1);
    },
  );

  it("gives the days back once, and says so once, where two cancellations are asked at once", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard);
    const id = await approvedBy(ctx, theBoard, "2026-11-10", "2026-11-11");
    await Promise.allSettled([
      cancel.run(ctx.as(ALICE), { id }),
      cancel.run(ctx.as(ALICE), { id }),
    ]);
    expect(stored(ctx).state).toBe("cancelled");
    expect(linesOf(ctx, "reverse").filter((line) => line.archivedAt === null)).toHaveLength(1);
    expect((await annualOf(ctx, ALICE)).available).toBe(15);
    expect(ctx.emitted.filter((event) => event.kind === "leave-cancelled")).toHaveLength(1);
  });

  it("gives the days back once where the cancellation is asked again while the first is still writing", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard);
    const id = await approvedBy(ctx, theBoard, "2026-11-10", "2026-11-11");
    // The first call has closed the request and is held before it writes the reversal.
    const slow = heldOnce(ctx.as(ALICE), "ledger", "create");
    const first = cancel.run(slow.ctx, { id });
    await slow.reached;
    expect(stored(ctx).state).toBe("cancelled");
    // Asked again meanwhile, it cannot tell a call still writing from one that failed: it finishes.
    await expect(cancel.run(ctx.as(ALICE), { id })).resolves.toMatchObject({
      text: expect.stringContaining("Cancelled"),
    });
    slow.release();
    await expect(first).resolves.toMatchObject({ text: expect.stringContaining("Cancelled") });
    expect(linesOf(ctx, "reverse").filter((line) => line.archivedAt === null)).toHaveLength(1);
    expect((await annualOf(ctx, ALICE)).available).toBe(15);
    expect(ctx.emitted.filter((event) => event.kind === "leave-cancelled")).toHaveLength(1);
  });

  it("keeps the leave, and says why, where the board is archived when the cancellation is asked", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard);
    await annualCancelling(ctx, { cancel: "decision" });
    const id = await approvedBy(ctx, theBoard, "2026-11-10");
    theBoard.archived = true;
    await expect(cancel.run(ctx.as(ALICE), { id })).rejects.toMatchObject({
      code: "board_archived",
    });
    expect(stored(ctx)).toMatchObject({ state: "approved", cancelDecisionId: null });
    expect((await annualOf(ctx, ALICE)).available).toBe(14);
    // Restored, the same cancellation is asked of the manager.
    theBoard.archived = false;
    const asked = await cancel.run(ctx.as(ALICE), { id });
    expect(deciderOf(theBoard, asked.waiting)).toBe(personOf(MANAGER).id);
  });
});

// NOW is Friday 2026-11-06 09:00 in Seoul: a deadline of 08:00 on the first day has passed for
// leave of today, one of 10:00 has not; Monday's leave is still ahead.
describe("cancelling by the rule of a kind", () => {
  it("cancels at once by the deadline, by a decision after it through the first day, and leaves the day after to HR", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard, { line: "[]" });
    await annualCancelling(ctx, {
      "cancel-notice": "sameDay",
      "cancel-notice-time": "08:00",
      cancel: "now",
      "cancel-late": "decision",
    });
    const tomorrow = await writtenLeave(ctx, "2026-11-09");
    const today = await writtenLeave(ctx, "2026-11-06");
    const begun = await writtenLeave(ctx, "2026-11-04", "2026-11-05");
    expect(await viewAs(ctx, ALICE, tomorrow)).toMatchObject({
      cancellable: true,
      cancellation: "now",
      cancelDeciders: [],
    });
    const late = await viewAs(ctx, ALICE, today);
    expect(late).toMatchObject({ cancellable: true, cancellation: "decision" });
    expect(late.cancelDeciders.map((person) => person.login)).toEqual(["minho"]);
    expect(await viewAs(ctx, ALICE, begun)).toMatchObject({
      cancellable: false,
      cancellation: null,
    });
    expect((await viewAs(ctx, HR, begun)).cancellation).toBe("now");

    expect((await cancel.run(ctx.as(ALICE), { id: tomorrow })).waiting).toBeUndefined();
    expect(ctx.all("requests").find((item) => item.id === tomorrow)?.data.state).toBe("cancelled");
    const asked = await cancel.run(ctx.as(ALICE), { id: today, reason: "back early" });
    // Leave nobody had to approve goes to the person's manager, as the view said.
    expect(deciderOf(theBoard, asked.waiting)).toBe(personOf(MANAGER).id);
    expect(ctx.all("requests").find((item) => item.id === today)?.data.state).toBe("cancelling");
    await expect(cancel.run(ctx.as(ALICE), { id: begun })).rejects.toMatchObject({
      code: "started",
    });
    await cancel.run(ctx, { id: begun });
    expect(ctx.all("requests").find((item) => item.id === begun)?.data.state).toBe("cancelled");
  });

  it("is the rule by the deadline until its time on the first day", async () => {
    const ctx = await korea(board(), { line: "[]" });
    await annualCancelling(ctx, {
      "cancel-notice": "sameDay",
      "cancel-notice-time": "10:00",
      cancel: "now",
      "cancel-late": "decision",
    });
    const today = await writtenLeave(ctx, "2026-11-06");
    expect((await viewAs(ctx, ALICE, today)).cancellation).toBe("now");
    await cancel.run(ctx.as(ALICE), { id: today });
    expect(ctx.all("requests")[0]?.data.state).toBe("cancelled");
  });

  it("leaves leave past the deadline to HR where the rule says so, and says until when it could be cancelled", async () => {
    const ctx = await korea(board(), { line: "[]" });
    await annualCancelling(ctx, {
      "cancel-notice": "dayBefore",
      "cancel-notice-time": "18:00",
      cancel: "now",
      "cancel-late": "hr",
    });
    const today = await writtenLeave(ctx, "2026-11-06");
    expect((await viewAs(ctx, ALICE, today)).cancellation).toBeNull();
    await expect(cancel.run(ctx.as(ALICE), { id: today })).rejects.toMatchObject({
      code: "hr_only",
      message: expect.stringContaining("until 18:00 the day before, Asia/Seoul time"),
    });
    await expect(cancel.run(ctx.as(KO_ALICE), { id: today })).rejects.toMatchObject({
      message: expect.stringContaining("전날 18:00까지(Asia/Seoul 기준)"),
    });
    expect(ctx.all("requests")[0]?.data.state).toBe("approved");
  });

  it("cancels short leave at once and sends longer leave to a decision, for up to some days", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard);
    await annualCancelling(ctx, { cancel: "upTo", "cancel-days": 1 });
    const short = await approvedBy(ctx, theBoard, "2026-11-10");
    const long = await approvedBy(ctx, theBoard, "2026-11-11", "2026-11-12");
    expect((await viewAs(ctx, ALICE, short)).cancellation).toBe("now");
    const view = await viewAs(ctx, ALICE, long);
    expect(view.cancellation).toBe("decision");
    expect(view.cancelDeciders.map((person) => person.login)).toEqual(["minho"]);
    expect((await cancel.run(ctx.as(ALICE), { id: short })).waiting).toBeUndefined();
    expect((await cancel.run(ctx.as(ALICE), { id: long })).waiting).toBeDefined();
  });

  it("is HR's alone where the rule gives it to HR", async () => {
    const ctx = await korea(board(), { line: "[]" });
    await annualCancelling(ctx, { cancel: "hr", "cancel-late": "hr" });
    const later = await writtenLeave(ctx, "2026-11-20");
    expect((await viewAs(ctx, ALICE, later)).cancellation).toBeNull();
    await expect(cancel.run(ctx.as(ALICE), { id: later })).rejects.toMatchObject({
      code: "hr_only",
    });
    expect((await viewAs(ctx, HR, later)).cancellation).toBe("now");
  });

  it("cancels a kind's leave at once only until the day before where its requests keep no notice", async () => {
    const ctx = await korea(board(), { line: "[]" });
    expect(kindOf(ctx, "annual")?.cancel).toEqual({
      deadline: { mode: "dayBefore", days: 0, time: "23:59" },
      within: "now",
      days: 0,
      after: "decision",
    });
    await type.run(ctx, { key: "outing", name: ["en=Outing"] });
    expect(kindOf(ctx, "outing")?.cancel.deadline.mode).toBe("dayBefore");
    const today = await writtenLeave(ctx, "2026-11-06");
    const monday = await writtenLeave(ctx, "2026-11-09");
    expect((await viewAs(ctx, ALICE, today)).cancellation).toBe("decision");
    expect((await viewAs(ctx, ALICE, monday)).cancellation).toBe("now");
  });
});

describe("a kind's rule of cancelling, as HR writes it", () => {
  it("cancels a new kind by the deadline its requests keep, and reads the rule back", async () => {
    const ctx = await korea(board());
    const saved = await type.run(ctx, {
      key: "outing",
      name: ["en=Outing", "ko=외출"],
      notice: "sameDay",
      "notice-time": "09:00",
    });
    const written = ctx.all("types").find((record) => record.data.key === "outing")?.data;
    expect((written as unknown as LeaveType | undefined)?.cancel).toEqual({
      deadline: { mode: "sameDay", days: 0, time: "09:00" },
      within: "now",
      days: 0,
      after: "decision",
    });
    expect(saved.text).toContain(
      "Approved leave is cancelled at once until 09:00 on its first day, Asia/Seoul time; after that, through its first day, by a decision; once that day has gone by, by HR.",
    );
    await type.run(ctx, { key: "outing", "cancel-late": "hr" });
    const korean = await type.run(ctx.as(KO_HR), { key: "outing" });
    expect(korean.text).toContain(
      "승인된 휴가는 당일 09:00까지(Asia/Seoul 기준) 바로 취소하고, 그 뒤에는 인사 담당이 취소합니다.",
    );
  });

  it("says each kind's rules in a sentence of the caller's language", async () => {
    const ctx = await korea(board());
    await annualCancelling(ctx, {
      "cancel-notice": "none",
      cancel: "upTo",
      "cancel-days": 2,
      "cancel-late": "hr",
    });
    const english = (await typesQuery.run(ctx.as(ALICE), {})) as TypeView[];
    const annual = english.find((kind) => kind.key === "annual");
    expect(annual?.summary).toContain("Requested any time;");
    expect(annual?.summary).toContain(
      "Approved leave is cancelled at once up to 2 days, longer leave by a decision through its first day; once that day has gone by, by HR.",
    );
    const korean = (await typesQuery.run(ctx.as(KO_ALICE), {})) as TypeView[];
    expect(korean.find((kind) => kind.key === "annual")?.summary).toContain(
      "승인된 휴가는 첫날까지 2일 이하는 바로, 그보다 긴 휴가는 결재를 거쳐 취소하고, 첫날이 지나면 인사 담당이 취소합니다.",
    );
  });

  it("refuses a time that is no time, and a number past its bounds, writing nothing", async () => {
    const ctx = await korea(board());
    const before = ctx.all("types").find((record) => record.data.key === "annual")?.version;
    await expect(
      type.run(ctx, { key: "annual", "cancel-notice": "sameDay", "cancel-notice-time": "24:00" }),
    ).rejects.toMatchObject({ code: "time" });
    await expect(
      type.run(ctx, { key: "annual", "cancel-notice-time": `9:00${String.fromCodePoint(0)}` }),
    ).rejects.toMatchObject({ code: "time" });
    expect(ctx.all("types").find((record) => record.data.key === "annual")?.version).toBe(before);
    await expect(type.run(ctx.as(ALICE), { key: "annual", cancel: "now" })).rejects.toMatchObject({
      code: "hr_only",
    });
  });

  it("refuses cancelling at once up to no days", async () => {
    const ctx = await korea(board());
    await expect(type.run(ctx, { key: "annual", cancel: "upTo" })).rejects.toMatchObject({
      code: "cancel_days",
    });
    await expect(
      type.run(ctx, { key: "annual", cancel: "upTo", "cancel-days": 1 }),
    ).resolves.toBeTruthy();
  });
});
