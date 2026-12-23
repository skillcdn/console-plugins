import { describe, expect, it } from "vitest";
import type { EntryView } from "../../shared/contracts.js";
import {
  accrue,
  adjust,
  cancel,
  enroll,
  exportQuery,
  ledgerQuery,
  policy,
  recount,
  request,
  reverse,
  setup,
} from "../index.js";
import {
  ALICE,
  addedUp,
  annualOf,
  BOB,
  board,
  byCalendarYear,
  contextWith,
  idIn,
  korea,
  linesOf,
  MANAGER,
  personOf,
  writtenLeave,
} from "../test-fakes.js";

describe("adjust and accrue", () => {
  it("writes a credit and a debit, in quarters, for HR alone, of a kind that keeps a balance", async () => {
    const ctx = await korea(board());
    await adjust.run(ctx, {
      person: personOf(ALICE),
      days: 2.5,
      note: "overtime in October",
      kind: "grant",
    });
    expect((await annualOf(ctx, ALICE)).available).toBe(17.5);
    await adjust.run(ctx, { person: personOf(ALICE), days: -1, note: "correction" });
    expect((await annualOf(ctx, ALICE)).available).toBe(16.5);
    await expect(
      adjust.run(ctx, { person: personOf(ALICE), days: 0.3, note: "x" }),
    ).rejects.toMatchObject({ code: "days" });
    await expect(
      adjust.run(ctx, { person: personOf(ALICE), days: 1, note: "x", kind: "payout" }),
    ).rejects.toMatchObject({
      code: "days",
    });
    await expect(
      adjust.run(ctx.as(MANAGER), { person: personOf(ALICE), days: 1, note: "x" }),
    ).rejects.toMatchObject({
      code: "hr_only",
    });
    await expect(
      adjust.run(ctx, { person: personOf(ALICE), days: 1, note: "x", type: "unpaid" }),
    ).rejects.toMatchObject({
      code: "no_balance",
    });
  });

  it("writes nothing twice", async () => {
    const ctx = await korea(board());
    const before = ctx.all("ledger").length;
    const result = await accrue.run(ctx, {});
    expect(result.data).toMatchObject({ written: 0, people: 1 });
    expect(ctx.all("ledger")).toHaveLength(before);
  });

  it("lets a credit expire on the day HR says, with its period where none is said, and a debit never", async () => {
    const ctx = await korea(board());
    const alice = { person: personOf(ALICE) };
    await adjust.run(ctx, { ...alice, days: 2, note: "a reward", expires: "2026-12-31" });
    await adjust.run(ctx, { ...alice, days: 1, note: "overtime" });
    await adjust.run(ctx, { ...alice, days: -1, note: "a correction" });
    const expiry = Object.fromEntries(
      linesOf(ctx, "adjust").map((line) => [line.data.note, line.data.expiresOn]),
    );
    expect(expiry).toEqual({
      "a reward": "2026-12-31",
      overtime: "2027-03-14",
      "a correction": null,
    });
    await expect(
      adjust.run(ctx, { ...alice, days: 1, note: "x", on: "2026-11-10", expires: "2026-11-09" }),
    ).rejects.toMatchObject({ code: "expires" });
    // The day it takes effect is the last a credit can expire on.
    await adjust.run(ctx, {
      ...alice,
      days: 1,
      note: "today",
      on: "2026-11-10",
      expires: "2026-11-10",
    });
  });

  it("refuses a line for someone with no record, of a kind there is none of, of no days, and a grant that takes", async () => {
    const ctx = await korea(board());
    const alice = { person: personOf(ALICE), note: "x" };
    const lines = ctx.all("ledger").length;
    await expect(
      adjust.run(ctx, { person: personOf(BOB), days: 1, note: "x" }),
    ).rejects.toMatchObject({ code: "not_enrolled" });
    await expect(adjust.run(ctx, { ...alice, days: 1, type: "sabbatical" })).rejects.toMatchObject({
      code: "unknown_type",
    });
    await expect(adjust.run(ctx, { ...alice, days: 0 })).rejects.toMatchObject({ code: "days" });
    await expect(adjust.run(ctx, { ...alice, days: -1, kind: "grant" })).rejects.toMatchObject({
      code: "days",
    });
    expect(ctx.all("ledger")).toHaveLength(lines);
  });

  it("writes nothing for a person whose leave is off, and names them as skipped", async () => {
    const ctx = await korea(board());
    await enroll.run(ctx, { person: personOf(BOB), leave: "off", "hired-on": "2024-01-10" });
    const lines = ctx.all("ledger").length;
    const outcome = await accrue.run(ctx, { person: personOf(BOB) });
    expect(outcome.data).toEqual({ written: 0, people: 0, skipped: ["bob"] });
    expect(ctx.all("ledger")).toHaveLength(lines);
  });
});

describe("what a policy caps and carries over", () => {
  it("stops what accrues at the policy's cap", async () => {
    const ctx = contextWith(board());
    await setup.run(ctx, { country: "kr" });
    // Hired 2026-01-10: nine months are completed by 2026-11-06, a day for each.
    await enroll.run(ctx, { person: personOf(BOB), leave: "on", "hired-on": "2026-01-10" });
    expect((await annualOf(ctx, BOB)).available).toBe(9);
    await policy.run(ctx, { key: "kr-statutory", cap: 4 });
    await enroll.run(ctx, { person: personOf(ALICE), leave: "on", "hired-on": "2026-01-10" });
    expect((await annualOf(ctx, ALICE)).available).toBe(4);
  });

  it("carries over no more than the days the policy says, for the months it says", async () => {
    // Alice's eleven first-year days went unused when their year ended on 2026-03-14.
    const carried = async (months?: number) => {
      const ctx = contextWith(board());
      await setup.run(ctx, { country: "kr" });
      await policy.run(ctx, {
        key: "kr-statutory",
        "carry-over": "upTo",
        "carry-over-days": 3,
        ...(months === undefined ? {} : { "carry-over-months": months }),
      });
      await enroll.run(ctx, { person: personOf(ALICE), leave: "on", "hired-on": "2025-03-15" });
      const [carry, ...more] = linesOf(ctx, "carry").map((line) => line.data);
      expect(more).toEqual([]);
      return { carry, annual: await annualOf(ctx, ALICE) };
    };
    const whole = await carried();
    expect(whole.carry).toMatchObject({ days: 3, on: "2026-03-15", expiresOn: "2027-03-14" });
    expect(whole.annual).toMatchObject({ carriedIn: 3, available: 18 });
    const brief = await carried(2);
    expect(brief.carry).toMatchObject({ days: 3, on: "2026-03-15", expiresOn: "2026-05-14" });
    expect(brief.annual.available).toBe(15);
  });
});

describe("the ledger", () => {
  it("shows the ledger under the same rule", async () => {
    const ctx = await korea(board());
    const lines = (await ledgerQuery.run(ctx.as(ALICE), { limit: 200 })) as EntryView[];
    // Eleven first-year days, each paid out unused at the first anniversary, and the year's grant.
    expect(lines).toHaveLength(23);
    expect(lines.filter((line) => line.kind === "payout")).toHaveLength(11);
    expect(lines.filter((line) => line.kind === "grant")).toHaveLength(1);
    // Each line says what was left once it was written: the lines before it and itself, summed.
    let running = 0;
    for (const line of [...lines].reverse()) {
      running += line.days;
      expect(line.after).toBe(running);
    }
    expect(lines[0]?.after).toBe(15);
    await expect(ledgerQuery.run(ctx.as(BOB), { person: personOf(ALICE) })).rejects.toMatchObject({
      code: "not_visible",
    });
  });

  it("answers the newest lines of the ledger, each as it is read", async () => {
    const ctx = await korea(board());
    const lines = (await ledgerQuery.run(ctx.as(ALICE), {})) as EntryView[];
    expect(lines).toHaveLength(20);
    expect(Object.keys(lines[0] ?? {}).sort()).toEqual([
      "after",
      "days",
      "expiresOn",
      "id",
      "kind",
      "note",
      "on",
      "requestId",
      "reversed",
      "reversible",
    ]);
  });

  it("reads a reversal after the line it undoes, each with the balance it left", async () => {
    const ctx = await korea(board(), { line: "[]" });
    const id = await writtenLeave(ctx, "2026-11-09");
    await cancel.run(ctx.as(ALICE), { id });
    const lines = (await ledgerQuery.run(ctx.as(ALICE), {})) as EntryView[];
    const day = lines.filter((line) => line.on === "2026-11-09");
    expect(day.map((line) => line.kind)).toEqual(["reverse", "use"]);
    expect((day[0]?.after ?? 0) - (day[1]?.after ?? 0)).toBe(1);
    expect(lines[0]?.after).toBe((await annualOf(ctx, ALICE)).available);
  });
});

describe("a history entered after the credits were closed", () => {
  it("counts as expired what the expiries really took", async () => {
    const ctx = await byCalendarYear(board());
    // Enrolling wrote the first year's days and closed them, no use being known yet.
    await request.run(ctx, {
      person: personOf(ALICE),
      from: "2026-02-10",
      to: "2026-02-11",
      approved: true,
    });
    const annual = await annualOf(ctx, ALICE);
    expect(annual).toMatchObject({
      carriedIn: 6,
      granted: 20,
      used: 2,
      expired: 9,
      adjusted: 0,
      available: 15,
    });
    expect(addedUp(annual)).toBe(annual.available);
  });

  it("counts nothing as expired where HR adjusted the credits away", async () => {
    const ctx = await byCalendarYear(board());
    const accruals = linesOf(ctx, "accrual");
    expect(accruals).toHaveLength(11);
    for (const line of accruals) {
      await adjust.run(ctx, {
        person: personOf(ALICE),
        days: -1,
        note: "not given here",
        on: line.data.on as string,
      });
    }
    await request.run(ctx, { person: personOf(ALICE), from: "2026-02-10", approved: true });
    const annual = await annualOf(ctx, ALICE);
    expect(annual).toMatchObject({
      carriedIn: 0,
      granted: 20,
      used: 1,
      expired: 0,
      adjusted: -5,
      available: 14,
    });
    expect(addedUp(annual)).toBe(annual.available);
  });

  it("carries in what the period before left, and the figures add up with nothing entered", async () => {
    const ctx = await byCalendarYear(board());
    const annual = await annualOf(ctx, ALICE);
    expect(annual).toMatchObject({ carriedIn: 6, granted: 20, expired: 11, available: 15 });
    expect(addedUp(annual)).toBe(annual.available);
  });

  it("lists in the ledger what each expiry took, so that its lines come to the balance", async () => {
    const ctx = await byCalendarYear(board());
    await request.run(ctx, {
      person: personOf(ALICE),
      from: "2026-02-10",
      to: "2026-02-11",
      approved: true,
    });
    const lines = (await ledgerQuery.run(ctx.as(ALICE), { limit: 200 })) as EntryView[];
    // Two of the eleven had nothing left to close: they changed nothing, and are not listed.
    expect(lines.filter((line) => line.kind === "payout")).toHaveLength(9);
    expect(linesOf(ctx, "payout")).toHaveLength(11);
    const total = lines.reduce((sum, line) => sum + line.days, 0);
    expect(total).toBe((await annualOf(ctx, ALICE)).available);
  });

  it("gives payroll the days each payout took, not the days it said", async () => {
    const ctx = await byCalendarYear(board());
    await request.run(ctx, {
      person: personOf(ALICE),
      from: "2026-02-10",
      to: "2026-02-11",
      approved: true,
    });
    const file = (await exportQuery.run(ctx, { year: 2026 })) as {
      file: { bytes: Uint8Array };
    };
    const paid = new TextDecoder()
      .decode(file.file.bytes)
      .split("\n")
      .map((row) => row.split(","))
      .filter((cells) => cells[3] === "payout")
      .reduce((sum, cells) => sum + Number(cells[4]), 0);
    expect(paid).toBe(-9);
  });
});

describe("a person's lines after the policy changed", () => {
  it("takes back what the policy no longer owes, and what closed it, once", async () => {
    const ctx = await korea(board());
    const before = await annualOf(ctx, ALICE);
    await policy.run(ctx, { key: "kr-statutory", monthly: "off" });
    const said = (await recount.run(ctx, { person: personOf(ALICE) })).text;
    expect(said).toContain("ALICE: recounted by the policy kr-statutory.");
    expect(said).toContain(
      "Reversed, as the policy no longer owes them: 11 days of first-year monthly days, 11 days paid out.",
    );
    expect(said).toContain("Nothing written to the ledger.");
    const after = await annualOf(ctx, ALICE);
    expect(after.available).toBe(before.available);
    const reversals = linesOf(ctx, "reverse");
    expect(reversals).toHaveLength(22);
    expect(reversals.every((line) => line.data.note === "~recount")).toBe(true);
    const again = (await recount.run(ctx, { person: personOf(ALICE) })).text;
    expect(again).toContain("Nothing to reverse");
    expect(linesOf(ctx, "reverse")).toHaveLength(22);
    expect(ctx.emitted.map((event) => event.kind)).toContain("person-changed");
  });

  it("writes a grant again where the policy now owes another number of days", async () => {
    const ctx = await korea(board());
    const before = await annualOf(ctx, ALICE);
    await policy.run(ctx, { key: "kr-statutory", tiers: "1:16,3:17" });
    const said = (await recount.run(ctx, { person: personOf(ALICE) })).text;
    expect(said).toContain("15 days granted");
    expect(said).toContain("Written: 16 days granted.");
    expect((await annualOf(ctx, ALICE)).available).toBe(before.available + 1);
    await accrue.run(ctx, { person: personOf(ALICE) });
    expect((await annualOf(ctx, ALICE)).available).toBe(before.available + 1);
  });

  it("is HR's alone, for someone enrolled", async () => {
    const ctx = await korea(board());
    await expect(recount.run(ctx.as(ALICE), { person: personOf(ALICE) })).rejects.toMatchObject({
      code: "hr_only",
    });
    await expect(recount.run(ctx, { person: personOf(BOB) })).rejects.toMatchObject({
      code: "not_enrolled",
    });
  });
});

describe("a line reversed by hand", () => {
  it("undoes a line written with adjust, once, with HR's note, and the ledger says so", async () => {
    const ctx = await korea(board());
    const before = await annualOf(ctx, ALICE);
    const written = await adjust.run(ctx, {
      person: personOf(ALICE),
      days: -1,
      note: "offset a monthly day",
    });
    const id = idIn(written);
    const lines = (await ledgerQuery.run(ctx, { person: personOf(ALICE) })) as EntryView[];
    expect(lines.find((line) => line.id === id)).toMatchObject({
      reversed: false,
      reversible: true,
    });
    const said = await reverse.run(ctx, { line: id, note: "the policy changed instead" });
    expect(said.text).toContain("Reversed a line of -1 day");
    expect((await annualOf(ctx, ALICE)).available).toBe(before.available);
    const after = (await ledgerQuery.run(ctx, { person: personOf(ALICE) })) as EntryView[];
    expect(after.find((line) => line.id === id)).toMatchObject({
      reversed: true,
      reversible: false,
    });
    expect(after.find((line) => line.kind === "reverse")?.note).toBe("the policy changed instead");
    await expect(reverse.run(ctx, { line: id, note: "again" })).rejects.toMatchObject({
      code: "already_reversed",
    });
    expect(ctx.emitted.filter((event) => event.kind === "balance-adjusted")).toHaveLength(2);
  });

  it("refuses the policy's lines, a request's, one that does not exist, and anyone but HR", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard);
    const grant = ctx.all("ledger").find((line) => line.data.kind === "grant");
    await expect(reverse.run(ctx, { line: grant?.id ?? "", note: "no" })).rejects.toMatchObject({
      code: "not_reversible",
    });
    await request.run(ctx, { from: "2026-11-10", person: personOf(ALICE), approved: true });
    const use = ctx.all("ledger").find((line) => line.data.kind === "use");
    await expect(reverse.run(ctx, { line: use?.id ?? "", note: "no" })).rejects.toMatchObject({
      code: "not_reversible",
    });
    await expect(reverse.run(ctx, { line: "ledger-999999", note: "no" })).rejects.toMatchObject({
      code: "not_found",
    });
    const hand = await adjust.run(ctx, { person: personOf(ALICE), days: 1, note: "a gift" });
    await expect(
      reverse.run(ctx.as(ALICE), { line: idIn(hand), note: "mine" }),
    ).rejects.toMatchObject({ code: "hr_only" });
    const own = (await ledgerQuery.run(ctx.as(ALICE), {})) as EntryView[];
    expect(own.every((line) => !line.reversible)).toBe(true);
  });
});

describe("the export", () => {
  it("exports a year's ledger as CSV for HR", async () => {
    const ctx = await korea(board());
    const file = (await exportQuery.run(ctx, { year: 2026 })) as {
      file: { name: string; type: string; bytes: Uint8Array };
    };
    expect(file.file.name).toBe("hr-ledger-2026.csv");
    const text = new TextDecoder().decode(file.file.bytes);
    expect(text.split("\n")[0]).toBe(
      "on,person,type,kind,days,period,expires_on,ref,request_id,note,by",
    );
    expect(text).toContain("alice");
    await expect(exportQuery.run(ctx.as(ALICE), { year: 2026 })).rejects.toMatchObject({
      code: "hr_only",
    });
  });

  it("writes a text a spreadsheet would take for a formula as text in the export", async () => {
    const ctx = await korea(board(), { line: "[]" });
    const id = await writtenLeave(ctx, "2026-11-09");
    await cancel.run(ctx.as(ALICE), { id, reason: '=HYPERLINK("http://example.test")' });
    const file = (await exportQuery.run(ctx, { year: 2026, what: "requests" })) as {
      file: { bytes: Uint8Array };
    };
    const text = new TextDecoder().decode(file.file.bytes);
    expect(text).toContain(`"'=HYPERLINK(""http://example.test"")"`);
    expect(text).not.toContain(",=HYPERLINK");
  });
});
