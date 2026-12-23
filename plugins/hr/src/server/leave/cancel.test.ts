import type { TestContext } from "@skillcdn/console/plugin/testing";
import { beforeEach, describe, expect, it } from "vitest";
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
  type Board,
  board,
  CONSOLE,
  HR,
  idIn,
  KO_ALICE,
  KO_HR,
  kindOf,
  korea,
  MANAGER,
  NOW,
  personOf,
  stored,
  viewAs,
  writtenLeave,
} from "../test-fakes.js";

describe("cancel", () => {
  let theBoard: Board;

  beforeEach(() => {
    theBoard = board();
  });

  async function approved(ctx: TestContext, from: string, to: string): Promise<string> {
    const result = await request.run(ctx.as(ALICE), { from, to });
    theBoard.answer(result.waiting ?? "", "approve", MANAGER);
    await onDecisionAnswered(ctx.as(CONSOLE), {
      source: "console",
      id: "console:1",
      attempt: 1,
      kind: "console:decision.answered",
      at: NOW.toISOString(),
      plugin: null,
      project: null,
      data: { decisionId: result.waiting },
    });
    return (ctx.all("requests").at(-1) as { id: string }).id;
  }

  it("cancels a request still waiting at once, and gives nothing back since nothing was taken", async () => {
    const ctx = await korea(theBoard);
    const result = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    const id = (ctx.all("requests")[0] as { id: string }).id;
    const cancelled = await cancel.run(ctx.as(ALICE), { id });
    expect(cancelled.text).toContain("Cancelled");
    expect(ctx.all("requests")[0]?.data).toMatchObject({ state: "cancelled" });
    expect(result.waiting).toBeDefined();
    expect((await annualOf(ctx, ALICE)).available).toBe(15);
  });

  it("gives the days back when approved leave that has not begun is cancelled freely", async () => {
    const ctx = await korea(theBoard);
    const id = await approved(ctx, "2026-11-10", "2026-11-11");
    expect((await annualOf(ctx, ALICE)).available).toBe(13);
    await cancel.run(ctx.as(ALICE), { id, reason: "plans changed" });
    expect(ctx.all("requests")[0]?.data).toMatchObject({
      state: "cancelled",
      note: "plans changed",
    });
    expect(ctx.all("ledger").filter((line) => line.data.kind === "reverse")).toHaveLength(1);
    expect((await annualOf(ctx, ALICE)).available).toBe(15);
  });

  it("leaves leave that has begun to HR", async () => {
    const ctx = await korea(theBoard);
    const id = await approved(ctx, "2026-11-05", "2026-11-09");
    await expect(cancel.run(ctx.as(ALICE), { id })).rejects.toMatchObject({
      code: "started",
    });
    await cancel.run(ctx, { id });
    expect(ctx.all("requests")[0]?.data).toMatchObject({ state: "cancelled" });
  });

  it("raises a decision where the kind's rule asks for one, and keeps the leave when refused", async () => {
    const ctx = await korea(theBoard);
    await annualCancelling(ctx, { cancel: "decision" });
    const id = await approved(ctx, "2026-11-10", "2026-11-11");
    const result = await cancel.run(ctx.as(ALICE), { id });
    expect(result.waiting).toBeDefined();
    expect(ctx.all("requests")[0]?.data).toMatchObject({
      state: "cancelling",
      cancelDecisionId: result.waiting,
    });
    theBoard.answer(result.waiting ?? "", "reject", MANAGER);
    await onDecisionAnswered(ctx.as(CONSOLE), {
      source: "console",
      id: "console:1",
      attempt: 1,
      kind: "console:decision.answered",
      at: NOW.toISOString(),
      plugin: null,
      project: null,
      data: { decisionId: result.waiting },
    });
    expect(ctx.all("requests")[0]?.data).toMatchObject({ state: "approved" });
    expect((await annualOf(ctx, ALICE)).available).toBe(13);
  });

  it("refuses another person's request, and HR alone cancels under the kind's hr rule", async () => {
    const ctx = await korea(theBoard);
    await annualCancelling(ctx, { cancel: "hr" });
    const id = await approved(ctx, "2026-11-10", "2026-11-11");
    await expect(cancel.run(ctx.as(BOB), { id })).rejects.toMatchObject({
      code: "not_yours",
    });
    await expect(cancel.run(ctx.as(ALICE), { id })).rejects.toMatchObject({
      code: "hr_only",
    });
    await expect(
      cancel.run(ctx.as(ALICE), { id: "00000000-0000-7000-8000-00000000beef" }),
    ).rejects.toMatchObject({
      code: "not_found",
    });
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
    expect(theBoard.decisions.get(cancelling.waiting ?? "")?.decider.id).toBe(personOf(MANAGER).id);
    const views = (await requestsQuery.run(ctx.as(MANAGER), {
      scope: "waiting",
    })) as RequestView[];
    expect(views.map((view) => view.request.state)).toEqual(["cancelling"]);
    const report = (await overview.run(ctx.as(MANAGER), {})) as OverviewReport;
    expect(report.waiting.map((view) => view.id)).toEqual([id]);
  });

  it("goes to the person's manager", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard, { line: "[]" });
    await annualCancelling(ctx, { cancel: "decision" });
    await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    const id = ctx.all("requests")[0]?.id ?? "";
    const cancelling = await cancel.run(ctx.as(ALICE), { id });
    expect(theBoard.decisions.get(cancelling.waiting ?? "")?.decider.id).toBe(personOf(MANAGER).id);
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
    expect(ctx.all("ledger").filter((line) => line.data.kind === "reverse")).toHaveLength(0);
    const second = await cancel.run(ctx.as(ALICE), { id });
    theBoard.answer(second.waiting ?? "", "approve", MANAGER);
    await answered(ctx, second.waiting ?? "");
    expect(stored(ctx)).toMatchObject({ state: "cancelled" });
    expect(ctx.all("ledger").filter((line) => line.data.kind === "reverse")).toHaveLength(1);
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
    expect(theBoard.decisions.get(asked.waiting ?? "")?.decider.id).toBe(personOf(MANAGER).id);
    expect(ctx.all("requests").find((item) => item.id === today)?.data.state).toBe("cancelling");
    await expect(cancel.run(ctx.as(ALICE), { id: begun })).rejects.toMatchObject({
      code: "started",
      message: "Leave whose first day has gone by is cancelled by HR.",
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
      message:
        "Approved leave of this kind may be cancelled until 18:00 the day before, Asia/Seoul time; after that, only by HR.",
    });
    await expect(cancel.run(ctx.as(KO_ALICE), { id: today })).rejects.toMatchObject({
      message:
        "이 종류의 승인된 휴가는 전날 18:00까지(Asia/Seoul 기준) 취소할 수 있고, 그 뒤에는 인사 담당이 취소합니다.",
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

  it("is HR's alone where the rule gives it to HR, and says so", async () => {
    const ctx = await korea(board(), { line: "[]" });
    await annualCancelling(ctx, { cancel: "hr", "cancel-late": "hr" });
    const later = await writtenLeave(ctx, "2026-11-20");
    expect((await viewAs(ctx, ALICE, later)).cancellation).toBeNull();
    await expect(cancel.run(ctx.as(ALICE), { id: later })).rejects.toMatchObject({
      code: "hr_only",
      message: "Approved leave of this kind is cancelled by HR.",
    });
    expect((await viewAs(ctx, HR, later)).cancellation).toBe("now");
  });

  it("cancels a request still waiting at once, whatever the rule", async () => {
    const ctx = await korea(board());
    await annualCancelling(ctx, { cancel: "hr", "cancel-late": "hr" });
    const made = await request.run(ctx.as(ALICE), { from: "2026-11-20" });
    const id = idIn(made);
    expect((await viewAs(ctx, ALICE, id)).cancellation).toBe("now");
    await cancel.run(ctx.as(ALICE), { id });
    expect(ctx.all("requests")[0]?.data.state).toBe("cancelled");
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
