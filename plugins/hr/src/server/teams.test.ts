// The console's teams against the console's test context: the calendar's team, an exception of the
// line for a team, an announcement for a team, and a team the console removed.
import { defineCollection, type PluginCaller, z } from "@skillcdn/console/plugin";
import { describe, expect, it } from "vitest";
import type {
  AnnouncementList,
  AnnouncementView,
  CalendarReport,
  ConfigReport,
} from "../shared/contracts.js";
import { DEFAULT_CONFIG } from "./config.js";
import {
  announcement,
  announcementsQuery,
  announcementView,
  calendar,
  configQuery,
  configure,
  enroll,
  request,
  setup,
  upgrades,
} from "./index.js";
import {
  ALICE,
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
  personOf,
  type RestPerson,
} from "./test-fakes.js";

describe("the console's teams", () => {
  const TEAMS = [
    {
      id: "00000000-0000-7000-8000-0000000000e1",
      key: "team-one",
      name: "Team One",
      memberIds: [personOf(ALICE).id, personOf(BOB).id],
      createdAt: "",
    },
    {
      id: "00000000-0000-7000-8000-0000000000e2",
      key: "team-two",
      name: "Team Two",
      memberIds: [],
      createdAt: "",
    },
  ];
  /** Alice and Bob in Team One, both reporting to Minho, Bob not enrolled until he is asked to be. */
  const teamed = (): RestPerson[] =>
    everyone().map((person) =>
      person.login === "alice" || person.login === "bob"
        ? { ...person, managerId: personOf(MANAGER).id, teams: ["team-one"] }
        : person,
    );

  async function withTeams(theBoard: Board, config: Parameters<typeof configure.run>[1] = {}) {
    const ctx = contextWith(theBoard, teamed(), { teams: TEAMS });
    await setup.run(ctx, { country: "kr" });
    await configure.run(ctx, config);
    for (const who of [ALICE, BOB]) {
      await enroll.run(ctx, { person: personOf(who), leave: "on", "hired-on": "2025-03-15" });
    }
    return ctx;
  }

  async function calendarOfBob(people: RestPerson[]): Promise<string[]> {
    const ctx = contextWith(board(), people, { teams: TEAMS });
    await setup.run(ctx, { country: "kr" });
    await configure.run(ctx, { "calendar-visibility": "team", line: "[]" });
    await enroll.run(ctx, { person: personOf(ALICE), leave: "on", "hired-on": "2025-03-15" });
    await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    const report = (await calendar.run(ctx.as(BOB), {
      from: "2026-11-01",
      to: "2026-11-30",
    })) as CalendarReport;
    return report.entries.map((entry) => entry.person.login);
  }

  it("make the calendar's team, and someone in no team keeps those who share a manager", async () => {
    expect(await calendarOfBob(teamed())).toContain("alice");
    const apart = teamed().map((person) =>
      person.login === "bob" ? { ...person, teams: ["team-two"] } : person,
    );
    expect(await calendarOfBob(apart)).not.toContain("alice");
    const teamless = teamed().map((person) => ({ ...person, teams: [] }));
    expect(await calendarOfBob(teamless)).toContain("alice");
  });

  it("make an exception hold for the people of a team, and refuse a team that is not there", async () => {
    const theBoard = board();
    const ctx = await withTeams(theBoard, {
      rules: JSON.stringify([
        {
          name: "Team One to HR",
          kinds: [],
          daysAtLeast: null,
          lateOnly: false,
          teams: ["team-one"],
          steps: [{ sources: ["hr"], people: [], mode: "any" }],
        },
      ]),
    });
    const alices = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    expect(theBoard.decisions.get(alices.waiting ?? "")?.decider.id).toBe(personOf(HR).id);
    await configure.run(ctx, {
      rules: JSON.stringify([
        {
          name: "Team Two to HR",
          kinds: [],
          daysAtLeast: null,
          lateOnly: false,
          teams: ["team-two"],
          steps: [{ sources: ["hr"], people: [], mode: "any" }],
        },
      ]),
    });
    const bobs = await request.run(ctx.as(BOB), { from: "2026-11-11" });
    expect(theBoard.decisions.get(bobs.waiting ?? "")?.decider.id).toBe(personOf(MANAGER).id);
    const said = await configQuery.run(ctx, {});
    expect((said as ConfigReport).teams.map((team) => team.name)).toEqual(["Team One", "Team Two"]);
    await expect(
      configure.run(ctx, {
        rules: JSON.stringify([
          {
            name: "Nobody's",
            kinds: [],
            daysAtLeast: null,
            lateOnly: false,
            teams: ["team-nine"],
            steps: [],
          },
        ]),
      }),
    ).rejects.toMatchObject({ code: "unknown_team" });
    const readback = await configure.run(ctx, {});
    expect(readback.text).toContain("Except Team Two to HR (every kind, for Team Two)");
  });

  it("make an announcement for a team, read by that team and HR alone, and everyone's again", async () => {
    const ctx = await withTeams(board());
    const written = await announcement.run(ctx, {
      title: "Team One offsite",
      body: "On Friday.",
      audience: ["team-one"],
      publish: true,
    });
    const id = idIn(written);
    const titles = async (who: PluginCaller) =>
      ((await announcementsQuery.run(ctx.as(who), {})) as AnnouncementList).items.map(
        (item) => item.title,
      );
    expect(await titles(ALICE)).toContain("Team One offsite");
    expect(await titles(HR)).toContain("Team One offsite");
    expect(await titles(MANAGER)).not.toContain("Team One offsite");
    const seen = (await announcementView.run(ctx.as(ALICE), { id })) as AnnouncementView;
    expect(seen.audience.map((team) => team.name)).toEqual(["Team One"]);
    await expect(announcementView.run(ctx.as(MANAGER), { id })).rejects.toMatchObject({
      code: "unknown_announcement",
    });
    await announcement.run(ctx, { id, audience: ["everyone"] });
    expect(await titles(MANAGER)).toContain("Team One offsite");
    await expect(announcement.run(ctx, { id, audience: ["team-nine"] })).rejects.toMatchObject({
      code: "unknown_team",
    });
  });

  it("keep a team the console removed where an exception named it, and refuse a key of no shape", async () => {
    const teams = [...TEAMS];
    const ctx = contextWith(board(), teamed(), { teams });
    await setup.run(ctx, { country: "kr" });
    const toHr = (name: string, team: string) => ({
      name,
      kinds: [],
      daysAtLeast: null,
      lateOnly: false,
      teams: [team],
      steps: [{ sources: ["hr"], people: [], mode: "any" }],
    });
    await configure.run(ctx, { rules: JSON.stringify([toHr("Team Two to HR", "team-two")]) });
    teams.splice(1, 1);
    const kept = await configure.run(ctx, {
      rules: JSON.stringify([
        toHr("Team Two to HR", "team-two"),
        toHr("Team One to HR", "team-one"),
      ]),
    });
    expect(kept.text).toContain("Except Team Two to HR (every kind, for team-two)");
    await expect(
      configure.run(ctx, { rules: JSON.stringify([toHr("Gone", "team-three")]) }),
    ).rejects.toMatchObject({ code: "unknown_team" });
    for (const hostile of ["Team One", "../team-one", "-team", "x".repeat(41), "팀", ""]) {
      await expect(
        configure.run(ctx, { rules: JSON.stringify([toHr("Hostile", hostile)]) }),
      ).rejects.toMatchObject({ code: "config" });
    }
  });

  it("keep an announcement for a team the console removed to HR and its writer, by the key", async () => {
    const teams = [...TEAMS];
    const ctx = contextWith(board(), teamed(), { teams });
    await setup.run(ctx, { country: "kr" });
    const written = await announcement.run(ctx, {
      title: "Team Two lunch",
      body: "At noon.",
      audience: ["Team-Two"],
      publish: true,
    });
    const id = idIn(written);
    teams.splice(1, 1);
    const seen = (await announcementView.run(ctx, { id })) as AnnouncementView;
    expect(seen.audience).toEqual([{ key: "team-two", name: "team-two" }]);
    await expect(announcementView.run(ctx.as(ALICE), { id })).rejects.toMatchObject({
      code: "unknown_announcement",
    });
    await announcement.run(ctx, { id, audience: ["team-two", "team-one"] });
    const widened = (await announcementView.run(ctx.as(ALICE), { id })) as AnnouncementView;
    expect(widened.audience.map((team) => team.key)).toEqual(["team-two", "team-one"]);
    await expect(announcement.run(ctx, { id, audience: ["team-three"] })).rejects.toMatchObject({
      code: "unknown_team",
    });
    await expect(
      announcement.run(ctx, { id, audience: ["everyone", "team-one"] }),
    ).rejects.toMatchObject({ code: "unknown_team" });
  });

  it("are written into the records the upgrade finds without them", async () => {
    const ctx = contextWith(board(), teamed(), { teams: TEAMS });
    const loose = (name: string) => defineCollection(name, { schema: z.looseObject({}) });
    const rule = { name: "Old", kinds: [], daysAtLeast: 5, lateOnly: false, steps: [] };
    await ctx.records(loose("config")).create({ ...DEFAULT_CONFIG, rules: [rule] });
    await ctx.records(loose("announcements")).create({
      title: "Old",
      body: "",
      category: "general",
      state: "draft",
      pinned: false,
      pinnedUntil: null,
      picturesId: null,
      authorId: personOf(HR).id,
      publishedBy: null,
      publishedAt: null,
      editedAt: null,
      writtenAt: NOW.toISOString(),
    });
    for (const upgrade of upgrades) {
      await upgrade.run(ctx.as(CONSOLE));
    }
    expect(ctx.all("config")[0]?.data).toMatchObject({ rules: [{ ...rule, teams: [] }] });
    expect(ctx.all("announcements")[0]?.data).toMatchObject({ audience: [] });
  });
});
