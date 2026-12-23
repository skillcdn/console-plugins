import { describe, expect, it } from "vitest";
import type { BalanceReport, ConfigReport, EntryView } from "../shared/contracts.js";
import {
  adjust,
  balance,
  cancel,
  configQuery,
  configure,
  enroll,
  ledgerQuery,
  offboard,
  policy,
  request,
  reverse,
  runDaily,
  setup,
  type,
} from "./index.js";
import {
  ALICE,
  BOB,
  board,
  CONSOLE,
  contextWith,
  everyone,
  HR,
  idIn,
  KO_ALICE,
  KO_HR,
  korea,
  MANAGER,
  personOf,
  type RestPerson,
  restPerson,
} from "./test-fakes.js";
import { noteIn, serverWords } from "./words.js";

describe("what every member hears", () => {
  it("names nobody in an event, whatever HR and a person do of their leave", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard);
    const asked = await request.run(ctx.as(ALICE), { from: "2026-11-10", reason: "a surgery" });
    await cancel.run(ctx.as(ALICE), { id: idIn(asked), reason: "put off" });
    await request.run(ctx.as(MANAGER), { from: "2026-11-12", person: personOf(ALICE) });
    const line = await adjust.run(ctx, { person: personOf(ALICE), days: -1, note: "a correction" });
    await reverse.run(ctx, { line: idIn(line), note: "not that one" });
    await enroll.run(ctx, { person: personOf(ALICE), note: "for HR alone" });
    await policy.run(ctx, { key: "executives", preset: "manual" });
    await type.run(ctx, { key: "burnout", name: ["en=Burnout"], enabled: "off" });
    await configure.run(ctx, { "balance-visibility": "self" });
    await offboard.run(ctx, { person: personOf(ALICE), on: "2026-12-31" });
    const kinds = new Set(ctx.emitted.map((event) => event.kind));
    for (const kind of [
      "leave-requested",
      "leave-recorded",
      "balance-adjusted",
      "person-changed",
    ]) {
      expect(kinds).toContain(kind);
    }
    const heard = JSON.stringify(ctx.emitted.map((event) => event.data));
    for (const who of [ALICE, MANAGER, HR]) {
      expect(heard).not.toContain(personOf(who).id);
    }
    for (const word of ["executives", "burnout", "balanceVisibility", "surgery", "correction"]) {
      expect(heard).not.toContain(word);
    }
  });
});

describe("the language of what the plugin writes", () => {
  it("writes a decision in the language of whoever is to answer it", async () => {
    const theBoard = board();
    const people = everyone();
    people[1] = restPerson(MANAGER, { name: "민호", language: "ko" });
    const ctx = await korea(theBoard, {}, people);
    const result = await request.run(ctx.as(ALICE), { from: "2026-11-10", reason: "family" });
    const decision = theBoard.decisions.get(result.waiting ?? "");
    expect(decision?.question).toContain("휴가 결재");
    expect(decision?.question).toContain("연차");
    expect(decision?.body).toContain("사유: family");
    expect(decision?.options.map((option) => option.label)).toEqual(["승인", "반려"]);
    expect(result.text).toContain("Requested");
  });

  it("writes in the caller's language for a decider the pages have not seen", async () => {
    const theBoard = board();
    const people = everyone();
    people[1] = restPerson(MANAGER, { name: "민호", language: null });
    people[2] = restPerson(ALICE, { language: "ko", managerId: personOf(MANAGER).id });
    const ctx = await korea(theBoard, {}, people);
    const result = await request.run(ctx.as(KO_ALICE), { from: "2026-11-10" });
    expect(theBoard.decisions.get(result.waiting ?? "")?.question).toContain("휴가 결재");
    expect(result.text).toContain("신청했습니다");
  });

  it("writes a task in HR's language, and refuses in the caller's", async () => {
    const theBoard = board();
    const people = everyone();
    people[0] = restPerson(HR, { name: "하나", language: "ko" });
    people[3] = restPerson(BOB, { status: "deactivated" });
    const ctx = contextWith(theBoard, people);
    await setup.run(ctx, { country: "kr" });
    await enroll.run(ctx, { person: personOf(BOB), leave: "on", "hired-on": "2024-01-10" });
    await runDaily(ctx.as(CONSOLE));
    expect(theBoard.tasks[0]?.title).toContain("퇴직");
    await expect(setup.run(ctx.as(KO_ALICE), { country: "kr" })).rejects.toMatchObject({
      code: "hr_only",
      message: expect.stringContaining("인사 담당"),
    });
  });

  it("names a policy from a preset and says it in the reader's language", async () => {
    const ctx = await korea(board());
    const english = (await balance.run(ctx.as(ALICE), {})) as BalanceReport;
    expect(english.policy?.name).toContain("Korea");
    expect(english.policy?.summary).toContain("hire anniversary");
    const korean = (await balance.run(ctx.as(KO_ALICE), {})) as BalanceReport;
    expect(korean.policy?.name).toContain("한국");
    expect(korean.policy?.summary).toContain("입사일 기준");
    await policy.run(ctx.as(KO_HR), { key: "kr-statutory", name: "우리 규정" });
    const renamed = (await balance.run(ctx.as(ALICE), {})) as BalanceReport;
    expect(renamed.policy?.name).toBe("우리 규정");
  });

  it("says the ledger's own lines in the reader's language", async () => {
    const ctx = await korea(board());
    const lines = (await ledgerQuery.run(ctx.as(KO_ALICE), {})) as EntryView[];
    expect(lines.map((line) => line.note).join(" ")).toContain("기간이 시작되며 받은 일수");
    expect(lines.every((line) => !line.note.startsWith("~"))).toBe(true);
  });

  it("names an accrual in Korean whatever its schedule, and a payout as owed", () => {
    const ko = serverWords("ko");
    expect(noteIn("~accrual:3:26", ko)).toBe("나눠 받는 일수, 26번 중 3번째");
    expect(noteIn("~payout", ko)).toBe("기한이 지나 수당으로 정산할 일수");
  });
});

describe("the workspace's language", () => {
  it("is what the plugin writes to whoever has none of their own, once an administrator set it", async () => {
    const theBoard = board();
    const people = everyone().map((person) => ({ ...person, language: null }) as RestPerson);
    const ctx = contextWith(theBoard, people, { language: "ko" });
    await setup.run(ctx, { country: "kr" });
    await enroll.run(ctx, { person: personOf(ALICE), leave: "on", "hired-on": "2025-03-15" });
    const made = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    expect(theBoard.decisions.get(made.waiting ?? "")?.question).toContain("휴가 결재");
    expect(made.text).toContain("Requested");
    const report = (await configQuery.run(ctx, {})) as ConfigReport;
    expect(report).toMatchObject({ language: "ko", languageSet: true });
  });

  it("leaves the caller's language for whoever has none, where nobody set the workspace's", async () => {
    const theBoard = board();
    const people = everyone().map((person) => ({ ...person, language: null }) as RestPerson);
    const ctx = contextWith(theBoard, people);
    await setup.run(ctx, { country: "kr" });
    await enroll.run(ctx, { person: personOf(ALICE), leave: "on", "hired-on": "2025-03-15" });
    const made = await request.run(ctx.as(KO_ALICE), { from: "2026-11-10" });
    expect(theBoard.decisions.get(made.waiting ?? "")?.question).toContain("휴가 결재");
    const english = await request.run(ctx.as(ALICE), { from: "2026-11-12" });
    expect(theBoard.decisions.get(english.waiting ?? "")?.question).not.toContain("휴가 결재");
  });

  it("writes HR's task from the daily job in it, for HR who has none", async () => {
    const theBoard = board();
    const people = everyone().map((person) =>
      person.login === "bob"
        ? ({ ...person, status: "deactivated", language: null } as RestPerson)
        : ({ ...person, language: null } as RestPerson),
    );
    const ctx = contextWith(theBoard, people, { language: "ko" });
    await setup.run(ctx, { country: "kr" });
    await enroll.run(ctx, { person: personOf(BOB), leave: "on", "hired-on": "2024-01-10" });
    await runDaily(ctx.as(CONSOLE));
    expect(theBoard.tasks[0]?.title).toContain("퇴직");
  });
});
