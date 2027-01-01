// A member the console erased: no read of its finds them, and the event says their id alone. What
// HR removes, what it keeps under the id, and how everything that still names the id reads.
import { ERASED_LOGIN as THE_CONSOLES } from "@skillcdn/console/api";
import { PLUGIN_LIST_LIMIT } from "@skillcdn/console/plugin";
import type { TestContext } from "@skillcdn/console/plugin/testing";
import { describe, expect, it } from "vitest";
import type {
  AnnouncementList,
  CalendarReport,
  LeaveRequest,
  RequestView,
} from "../shared/contracts.js";
import { people as peopleRecords } from "./collections.js";
import {
  adjust,
  announcement,
  announcementsQuery,
  calendar,
  enroll,
  onPersonErased,
  overview,
  request,
  requestsQuery,
  reverse,
  runDaily,
} from "./index.js";
import { ASKED_A_DAY, forgetErased } from "./leave/hooks.js";
import { lineReadback } from "./leave/readback.js";
import { briefIn, type Directory, directoryOf, ERASED_LOGIN } from "./store.js";
import {
  ALICE,
  answered,
  BOB,
  type Board,
  board,
  CONSOLE,
  chain,
  consoleEvent,
  everyone,
  HR,
  idIn,
  KO_HR,
  korea,
  lineWith,
  MANAGER,
  personOf,
  type RestPerson,
  stored,
  viewAs,
} from "./test-fakes.js";
import { serverWords } from "./words.js";

const ALICE_ID = personOf(ALICE).id;
const REMOVED = { id: ALICE_ID, login: "removed member", name: null, erased: true };

/** The console erases someone: no read finds them from here on, and the plugin is told their id. */
async function erase(ctx: TestContext, people: RestPerson[], id: string): Promise<void> {
  const at = people.findIndex((person) => person.id === id);
  if (at >= 0) {
    people.splice(at, 1);
  }
  await onPersonErased(ctx.as(CONSOLE), consoleEvent("person.erased", { personId: id }));
}

/** Alice with leave approved by Minho and a request that waits, in a directory a test may change. */
async function aliceWithLeave(config: Parameters<typeof korea>[1] = {}, people = everyone()) {
  const theBoard: Board = board();
  const ctx = await korea(theBoard, config, people);
  const approved = await request.run(ctx.as(ALICE), { from: "2026-11-10", reason: "Moving house" });
  theBoard.answer(approved.waiting ?? "", "approve", MANAGER);
  await answered(ctx, approved.waiting ?? "");
  const waiting = await request.run(ctx.as(ALICE), { from: "2026-11-17", reason: "A trip" });
  return { theBoard, ctx, people, approved: idIn(approved), waiting };
}

describe("a member the console erased", () => {
  it("names them as the console does, by its own stand-in for a login", () => {
    expect(ERASED_LOGIN).toBe(THE_CONSOLES);
  });

  it("is forgotten by name, their record gone with its versions, their leave and its ledger kept under the id", async () => {
    const { ctx, people } = await aliceWithLeave();
    const before = {
      requests: JSON.stringify(ctx.all("requests")),
      ledger: JSON.stringify(ctx.all("ledger")),
    };
    await erase(ctx, people, ALICE_ID);
    expect(ctx.all("people").some((record) => record.data.personId === ALICE_ID)).toBe(false);
    expect(JSON.stringify(ctx.all("requests"))).toBe(before.requests);
    expect(JSON.stringify(ctx.all("ledger"))).toBe(before.ledger);
    // Neither the name nor the login is anywhere in what is left.
    expect(`${before.requests}${before.ledger}`).not.toMatch(/alice/i);
  });

  it("removes a record that was archived too, once though the event comes twice, and nothing for an id that is none", async () => {
    const { ctx, people } = await aliceWithLeave();
    await enroll.run(ctx, { person: personOf(BOB), leave: "on", "hired-on": "2025-03-15" });
    const record = ctx.all("people").find((one) => one.data.personId === ALICE_ID);
    await ctx.records(peopleRecords).archive(record?.id ?? "");
    const others = JSON.stringify(ctx.all("people").filter((one) => one.id !== record?.id));
    for (const data of [undefined, null, "alice", {}, { personId: 3 }, { personId: ["a"] }]) {
      await onPersonErased(ctx.as(CONSOLE), consoleEvent("person.erased", data));
    }
    const archived = await ctx.records(peopleRecords).list({ archived: true, limit: 100 });
    expect(archived.items.some((one) => one.data.personId === ALICE_ID)).toBe(true);
    await erase(ctx, people, ALICE_ID);
    await erase(ctx, people, ALICE_ID);
    const left = await ctx.records(peopleRecords).list({ archived: true, limit: 100 });
    expect(left.items.some((one) => one.data.personId === ALICE_ID)).toBe(false);
    expect(JSON.stringify(ctx.all("people"))).toBe(others);
  });

  it("is named by no name in what HR reads of their leave, and by the console's stand-in for a login", async () => {
    const { ctx, people, approved } = await aliceWithLeave();
    await erase(ctx, people, ALICE_ID);
    const list = (await requestsQuery.run(ctx.as(HR), { scope: "all" })) as RequestView[];
    expect(list.map((view) => view.person)).toEqual([REMOVED, REMOVED]);
    expect((await viewAs(ctx, HR, approved)).person).toEqual(REMOVED);
    const month = (await calendar.run(ctx.as(HR), {
      from: "2026-11-01",
      to: "2026-11-30",
    })) as CalendarReport;
    expect(month.entries.map((entry) => entry.person)).toEqual([REMOVED, REMOVED]);
    // Whoever is still here is named as before.
    expect((await viewAs(ctx, HR, approved)).decidedBy).toMatchObject({ login: "minho" });
    expect(JSON.stringify(list)).not.toContain('"login":"alice"');
  });

  it("is named the same where they decided, recorded or wrote for someone who is still here", async () => {
    const people = chain();
    const { ctx, approved } = await aliceWithLeave({}, people);
    const written = await announcement.run(ctx.as(HR), { title: "Party", body: "On Friday." });
    await announcement.run(ctx.as(HR), { id: idIn(written), publish: true });
    // Minho approved Alice's leave, and Hana wrote the announcement: both are erased.
    await erase(ctx, people, personOf(MANAGER).id);
    await erase(ctx, people, personOf(HR).id);
    const view = await viewAs(ctx, ALICE, approved);
    const gone = { login: "removed member", name: null, erased: true };
    expect(view.decidedBy).toEqual({ id: personOf(MANAGER).id, ...gone });
    expect(view.line[0]?.approvedBy).toEqual([{ id: personOf(MANAGER).id, ...gone }]);
    expect(view.person).toMatchObject({ login: "alice" });
    const read = (await announcementsQuery.run(ctx.as(ALICE), {})) as AnnouncementList;
    expect(read.items[0]?.author).toEqual({ id: personOf(HR).id, ...gone });
  });

  it("is not guessed where the directory does not answer: the id stands, and nobody is called erased", async () => {
    const { theBoard, ctx, approved } = await aliceWithLeave();
    theBoard.refuse.add("directory");
    const view = await viewAs(ctx, ALICE, approved);
    expect(view.person).toEqual({ id: ALICE_ID, login: "alice", name: "ALICE" });
    expect(view.decidedBy).toEqual({
      id: personOf(MANAGER).id,
      login: personOf(MANAGER).id,
      name: null,
    });
    // An answer the console gave itself is nobody's, erased or not.
    theBoard.refuse.delete("directory");
    const steps = (ctx.all("requests")[0]?.data as unknown as LeaveRequest | undefined)?.steps;
    await ctx.records("requests").update(approved, {
      steps: (steps ?? []).map((step) => ({
        ...step,
        approvedBy: [{ id: "a", by: "console", at: "2026-11-06T01:00:00.000Z" }],
      })),
    });
    expect((await viewAs(ctx, HR, approved)).line[0]?.approvedBy).toEqual([
      { id: "console", login: "console", name: null },
    ]);
  });

  it.each([
    [PLUGIN_LIST_LIMIT - 1, REMOVED],
    [PLUGIN_LIST_LIMIT, null],
  ])(
    "is called erased by a directory that holds everyone, and not by a whole page of it: %i people",
    (size, brief) => {
      const others: Directory = new Map(
        Array.from({ length: size }, (_, at) => {
          const id = `person-${at}`;
          return [id, { ...everyone()[0], id, login: id } as RestPerson];
        }),
      );
      expect(briefIn(others, ALICE_ID)).toEqual(brief);
      expect(briefIn(others, "person-0")).toMatchObject({ id: "person-0", login: "person-0" });
    },
  );

  it("is said so, and by no id, in the line that still names them and in a line of theirs reversed", async () => {
    const { ctx, people } = await aliceWithLeave();
    const line = await adjust.run(ctx.as(HR), { person: personOf(ALICE), days: 1, note: "a gift" });
    await erase(ctx, people, ALICE_ID);
    for (const [caller, removed] of [
      [HR, "a removed member"],
      [KO_HR, "삭제된 구성원"],
    ] as const) {
      const words = serverWords(ctx.as(caller).language);
      const steps = [{ sources: [], people: [ALICE_ID, personOf(BOB).id], mode: "any" as const }];
      const said = await lineReadback(ctx.as(caller), { line: steps, rules: [] }, words);
      expect(said).toContain(removed);
      expect(said).toContain("BOB");
      expect(said).not.toContain(ALICE_ID);
    }
    const undone = await reverse.run(ctx.as(HR), { line: idIn(line), note: "not that one" });
    expect(undone.text).toContain("for a removed member.");
    expect(undone.text).not.toContain(ALICE_ID);
  });

  it("is forgotten by the day's job where the event never came, on the console's own answer alone", async () => {
    const { theBoard, ctx, people } = await aliceWithLeave();
    await enroll.run(ctx, { person: personOf(BOB), leave: "on", "hired-on": "2025-03-15" });
    const theirs = () => ctx.all("people").some((record) => record.data.personId === ALICE_ID);
    // Still in the console: the job forgets nobody.
    expect((await runDaily(ctx.as(CONSOLE))).forgotten).toBe(0);
    // Erased, and the console does not answer for them: nobody is forgotten, and the job goes on.
    people.splice(
      people.findIndex((person) => person.id === ALICE_ID),
      1,
    );
    theBoard.refuse.add(`person:${ALICE_ID}`);
    expect(await runDaily(ctx.as(CONSOLE))).toMatchObject({ forgotten: 0, people: 2 });
    expect(theirs()).toBe(true);
    // A list that does not answer says nothing of anybody.
    theBoard.refuse.delete(`person:${ALICE_ID}`);
    theBoard.refuse.add("directory");
    expect((await runDaily(ctx.as(CONSOLE))).forgotten).toBe(0);
    expect(theirs()).toBe(true);
    theBoard.refuse.delete("directory");
    expect(await runDaily(ctx.as(CONSOLE))).toMatchObject({ forgotten: 1, people: 1 });
    expect(theirs()).toBe(false);
    expect(ctx.all("people").some((record) => record.data.personId === personOf(BOB).id)).toBe(
      true,
    );
    expect((await runDaily(ctx.as(CONSOLE))).forgotten).toBe(0);
  });

  it("is not taken for erased where the console's list left them out and it still answers for them", async () => {
    const { ctx } = await aliceWithLeave();
    const directory = await directoryOf(ctx.as(CONSOLE));
    const page = new Map([...directory].filter(([id]) => id !== ALICE_ID));
    expect(await forgetErased(ctx.as(CONSOLE), page)).toBe(0);
    expect(ctx.all("people").some((record) => record.data.personId === ALICE_ID)).toBe(true);
    expect(await forgetErased(ctx.as(CONSOLE), new Map())).toBe(0);
  });

  it("asks the console of a day's share of those its list leaves out, and of the rest the day after", async () => {
    let now = new Date("2026-11-06T03:00:00.000Z");
    const ctx = await korea(board(), {}, everyone(), { now: () => now });
    const gone = Array.from(
      { length: ASKED_A_DAY + 1 },
      (_, at) => `gone-${String(at).padStart(3, "0")}`,
    );
    for (const personId of gone) {
      await ctx.records(peopleRecords).create({
        ...(ctx.all("people")[0]?.data ?? {}),
        personId,
        login: personId,
      } as never);
    }
    const left = () =>
      ctx.all("people").filter((record) => gone.includes(record.data.personId as string)).length;
    const directory = await directoryOf(ctx.as(CONSOLE));
    expect(await forgetErased(ctx.as(CONSOLE), directory)).toBe(ASKED_A_DAY);
    expect(left()).toBe(1);
    now = new Date("2026-11-07T03:00:00.000Z");
    expect(await forgetErased(ctx.as(CONSOLE), directory)).toBe(1);
    expect(left()).toBe(0);
  });

  it("is named in a decision that goes on after them, in the words of whoever answers it", async () => {
    const line = lineWith([
      { sources: ["manager"], people: [], mode: "any" },
      { sources: ["manager"], people: [], mode: "any" },
    ]);
    const people = chain();
    const theBoard = board();
    const ctx = await korea(theBoard, { line }, people);
    const made = await request.run(ctx.as(ALICE), { from: "2026-11-10", reason: "Moving" });
    // Bob, who answers the second step, reads Korean; Alice is erased before the first is answered.
    const bob = people.findIndex((person) => person.id === personOf(BOB).id);
    people[bob] = { ...(people[bob] as RestPerson), language: "ko" };
    await erase(ctx, people, ALICE_ID);
    theBoard.answer(made.waiting ?? "", "approve", MANAGER);
    await answered(ctx, made.waiting ?? "");
    const second = theBoard.decisions.get(stored(ctx).decisionId ?? "");
    expect(second?.id).not.toBe(made.waiting);
    expect(second?.question).toContain("삭제된 구성원");
    expect(second?.body).toContain("삭제된 구성원");
    expect(`${second?.question}${second?.body}`).not.toContain(ALICE_ID);
  });

  it("does not stand in HR's way: what waits is still counted, approved and cancelled by the id", async () => {
    const { theBoard, ctx, people, waiting } = await aliceWithLeave();
    await erase(ctx, people, ALICE_ID);
    const home = (await overview.run(ctx.as(KO_HR), {})) as { counts: { waiting: number } };
    expect(home.counts.waiting).toBe(1);
    theBoard.answer(waiting.waiting ?? "", "approve", MANAGER);
    await answered(ctx, waiting.waiting ?? "");
    expect(stored(ctx, 1).state).toBe("approved");
    expect(
      ctx.all("ledger").filter((line) => line.data.ref === `use:${idIn(waiting)}`),
    ).toHaveLength(1);
  });
});
