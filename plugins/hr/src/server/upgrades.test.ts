// The upgrades of the records against the console's test context: records as an earlier version
// wrote them, brought to what this version reads, once.
import { defineCollection, z } from "@skillcdn/console/plugin";
import { describe, expect, it } from "vitest";
import type { LeaveRequest, LeaveType, TypeView } from "../shared/contracts.js";
import { rule as exceptionRule } from "./collections.js";
import {
  cancel,
  config,
  preview,
  request,
  requests,
  type,
  types,
  typesQuery,
  upgrades,
} from "./index.js";
import {
  ALICE,
  board,
  CONSOLE,
  korea,
  MANAGER,
  personOf,
  rulesOf,
  viewAs,
  writtenLeave,
} from "./test-fakes.js";

describe("the upgrade of the records", () => {
  it("writes whom a waiting decision went to, as the console holds it, and no plugin, once", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard);
    const old = defineCollection("requests", {
      schema: requests.schema.omit({ asked: true, requestedVia: true }),
    });
    const made = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    const {
      asked: _asked,
      requestedVia: _via,
      ...before
    } = (made.data as { data: LeaveRequest }).data;
    const waiting = await ctx.records(old).create(before, { owner: before.personId });
    await ctx
      .records(old)
      .create(
        { ...before, state: "rejected", from: "2026-11-12", to: "2026-11-12" },
        { owner: before.personId },
      );
    for (const upgrade of upgrades) {
      await upgrade.run(ctx.as(CONSOLE));
      await upgrade.run(ctx.as(CONSOLE));
    }
    const records = ctx.all("requests").map((record) => record.data as unknown as LeaveRequest);
    expect(records.every((data) => data.requestedVia === null)).toBe(true);
    const upgraded = ctx.all("requests").find((record) => record.id === waiting.id);
    expect(upgraded?.data).toMatchObject({ asked: [personOf(MANAGER).id] });
    expect(records.find((data) => data.state === "rejected")?.asked).toEqual([]);
  });
});

describe("the upgrade of the rule of cancelling", () => {
  const oldTypes = defineCollection("types", { schema: types.schema.omit({ cancel: true }) });
  const oldConfig = defineCollection("config", {
    schema: config.schema.extend({ cancellation: z.enum(["free", "approval", "hr"]) }),
  });

  it.each([
    [
      "free",
      {
        deadline: { mode: "dayBefore", days: 0, time: "23:59" },
        within: "now",
        days: 0,
        after: "hr",
      },
    ],
    [
      "approval",
      {
        deadline: { mode: "none", days: 0, time: "18:00" },
        within: "decision",
        days: 0,
        after: "decision",
      },
    ],
    [
      "hr",
      { deadline: { mode: "none", days: 0, time: "18:00" }, within: "hr", days: 0, after: "hr" },
    ],
  ])("writes what %s meant on every kind, and the setting goes, once", async (setting, rule) => {
    const ctx = await korea(board());
    for (const record of ctx.all("types")) {
      await ctx.records(oldTypes).update(record.id, {});
    }
    const configId = ctx.all("config")[0]?.id ?? "";
    await ctx.records(oldConfig).update(configId, { cancellation: setting as "free" });
    expect(ctx.all("types").every((record) => !("cancel" in record.data))).toBe(true);
    expect(ctx.all("config")[0]?.data).toHaveProperty("cancellation", setting);
    for (const upgrade of upgrades) {
      await upgrade.run(ctx.as(CONSOLE));
      await upgrade.run(ctx.as(CONSOLE));
    }
    expect(ctx.all("types").map((record) => (record.data as unknown as LeaveType).cancel)).toEqual(
      ctx.all("types").map(() => rule),
    );
    expect(ctx.all("config")[0]?.data).not.toHaveProperty("cancellation");
    expect(ctx.all("config")[0]?.data).toMatchObject({ backdatingDays: 30 });
  });

  it("cancels as the setting free did: at once before the first day, by HR from it", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard, { line: "[]" });
    for (const record of ctx.all("types")) {
      await ctx.records(oldTypes).update(record.id, {});
    }
    for (const upgrade of upgrades) {
      await upgrade.run(ctx.as(CONSOLE));
    }
    const monday = await writtenLeave(ctx, "2026-11-09");
    const today = await writtenLeave(ctx, "2026-11-06");
    expect((await viewAs(ctx, ALICE, monday)).cancellation).toBe("now");
    expect((await viewAs(ctx, ALICE, today)).cancellation).toBeNull();
    await expect(cancel.run(ctx.as(ALICE), { id: today })).rejects.toMatchObject({
      code: "hr_only",
    });
  });

  // A deployment whose upgrade failed is loaded all the same: the code reads the kinds of before.

  it("reads a kind the upgrade did not reach with the rule the setting meant, and writes it at the kind's next change", async () => {
    const ctx = await korea(board(), { line: "[]" });
    const monday = await writtenLeave(ctx, "2026-11-09");
    for (const record of ctx.all("types")) {
      await ctx.records(oldTypes).update(record.id, {});
    }
    const configId = ctx.all("config")[0]?.id ?? "";
    await ctx.records(oldConfig).update(configId, { cancellation: "approval" });
    expect(ctx.all("types").every((record) => !("cancel" in record.data))).toBe(true);
    const asked = { deadline: { mode: "none", days: 0, time: "18:00" }, within: "decision" };
    const listed = (await typesQuery.run(ctx.as(ALICE), {})) as TypeView[];
    expect(listed.length).toBeGreaterThan(0);
    for (const kind of listed) {
      expect(kind.cancel).toMatchObject({ ...asked, after: "decision" });
    }
    // The request form's preview and a request's own view read the kind too.
    await expect(
      preview.run(ctx.as(ALICE), { from: "2026-11-16", to: "2026-11-16" }),
    ).resolves.toBeDefined();
    expect((await viewAs(ctx, ALICE, monday)).cancellation).toBe("decision");
    // HR changes one thing of the kind, and the rule it stood on is written with it.
    await type.run(ctx, { key: "annual", late: "refuse" });
    const annual = ctx.all("types").find((record) => record.data.key === "annual")?.data;
    expect(annual).toMatchObject({ late: "refuse", cancel: { ...asked, after: "decision" } });
  });

  it("keeps the rule of cancelling of a configuration brought up from 0.1.0, its exceptions without teams", async () => {
    const oldTypes = defineCollection("types", { schema: types.schema.omit({ cancel: true }) });
    const oldConfig = defineCollection("config", {
      schema: config.schema.extend({
        rules: z.array(exceptionRule.omit({ teams: true })).max(20),
        cancellation: z.enum(["free", "approval", "hr"]),
      }),
    });
    const ctx = await korea(board());
    for (const record of ctx.all("types")) {
      await ctx.records(oldTypes).update(record.id, {});
    }
    await ctx.records(oldConfig).update(ctx.all("config")[0]?.id ?? "", {
      rules: [
        {
          name: "Long leave",
          kinds: [],
          daysAtLeast: 5,
          lateOnly: false,
          steps: [{ sources: ["hr"], people: [], mode: "any" }],
        },
      ],
      cancellation: "hr",
    });
    expect(rulesOf(ctx)[0]).not.toHaveProperty("teams");
    for (const upgrade of upgrades) {
      await upgrade.run(ctx.as(CONSOLE));
    }
    const rules = ctx.all("types").map((record) => (record.data as unknown as LeaveType).cancel);
    expect(rules.map((rule) => [rule.within, rule.after])).toEqual(rules.map(() => ["hr", "hr"]));
    expect(ctx.all("config")[0]?.data).not.toHaveProperty("cancellation");
    expect(rulesOf(ctx)[0]).toMatchObject({ teams: [] });
  });
});
