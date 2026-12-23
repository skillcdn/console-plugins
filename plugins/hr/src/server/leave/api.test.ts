// The api other plugins call, against the console's test context: what it does for the person a
// plugin calls for, what a plugin calling as itself reads, and the input it refuses.
import { z } from "@skillcdn/console/plugin";
import { describe, expect, it } from "vitest";
import type { BalanceReport, RequestPreview, RequestView } from "../../shared/contracts.js";
import { api, enroll, request, requestsQuery } from "../index.js";
import {
  ALICE,
  approvedBy,
  BOB,
  board,
  CONSOLE,
  caller,
  HR,
  idIn,
  KO_ALICE,
  korea,
  MANAGER,
  PLUGIN_ITSELF,
  personOf,
  pluginFor,
  stored,
} from "../test-fakes.js";

describe("the api other plugins call", () => {
  it("requests, previews, reads and cancels as the commands and the queries do, for the caller", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard);
    const kinds = (await api.types.run(ctx.as(ALICE), {})) as { key: string }[];
    expect(kinds.map((kind) => kind.key)).toContain("annual");
    const previewed = (await api.preview.run(ctx.as(ALICE), {
      from: "2026-11-10",
    })) as RequestPreview;
    expect(previewed).toMatchObject({ refusal: null, days: 1 });
    const made = (await api.request.run(ctx.as(ALICE), {
      from: "2026-11-10",
      reason: "rest",
      approved: true,
    })) as { text: string; request: RequestView; waiting: string | null };
    expect(made.waiting).toBe(stored(ctx).decisionId);
    expect(made.request).toMatchObject({
      person: { login: "alice" },
      request: { state: "requested", reason: "rest" },
      mine: false,
    });
    expect(made.text).toContain(made.request.id);
    const report = (await api.balance.run(ctx.as(MANAGER), {
      personId: personOf(ALICE).id,
    })) as BalanceReport;
    expect(report.person.login).toBe("alice");
    const cancelled = (await api.cancel.run(ctx.as(ALICE), { id: made.request.id })) as {
      request: RequestView;
    };
    expect(cancelled.request.request.state).toBe("cancelled");
  });

  it("refuses what the commands and the queries refuse, and what only a person does to the console", async () => {
    const ctx = await korea(board());
    await expect(
      api.balance.run(ctx.as(BOB), { personId: personOf(ALICE).id }),
    ).rejects.toMatchObject({ code: "not_visible" });
    await expect(
      api.balance.run(ctx.as(ALICE), { personId: "00000000-0000-7000-8000-0000000000ff" }),
    ).rejects.toMatchObject({ code: "unknown_person" });
    await expect(api.request.run(ctx.as(CONSOLE), { from: "2026-11-10" })).rejects.toMatchObject({
      code: "person_only",
    });
    await expect(
      api.types.run(ctx.as(caller("00000000-0000-7000-8000-0000000000aa", "zed", [])), {}),
    ).rejects.toMatchObject({ code: "forbidden" });
    expect(ctx.all("requests")).toHaveLength(0);
  });

  it.each([
    ["request", "a day the calendar does not have", { from: "2026-02-30" }],
    ["request", "a last day the calendar does not have", { from: "2026-11-10", to: "2026-11-31" }],
    ["request", "a reason past its length", { from: "2026-11-10", reason: "x".repeat(2001) }],
    ["request", "a kind that is no key", { from: "2026-11-10", type: "Not A Key" }],
    ["request", "a part of a day there is none of", { from: "2026-11-10", part: "evening" }],
    ["request", "a person's id past its length", { from: "2026-11-10", personId: "x".repeat(65) }],
    ["request", "a day that is an object", { from: { from: "2026-11-10" } }],
    ["request", "no day", {}],
    ["preview", "a day the calendar does not have", { from: "2027-02-01", to: "2027-02-30" }],
    ["preview", "a reason past its length", { from: "2026-11-10", reason: "x".repeat(2001) }],
    ["cancel", "an empty id", { id: "" }],
    ["cancel", "an id past its length", { id: "x".repeat(65) }],
    ["cancel", "a reason past its length", { id: "an-id", reason: "x".repeat(2001) }],
    ["request-view", "no id", {}],
    ["request-view", "an id that is a list", { id: ["an-id"] }],
    ["balance", "a person's id past its length", { personId: "x".repeat(65) }],
    ["balance", "a day the calendar does not have", { on: "2026-02-30" }],
    ["balance", "a word for a yes", { buckets: "yes" }],
    ["requests", "a scope there is none of", { scope: "everyone" }],
    ["requests", "more than it lists at most", { limit: 201 }],
    ["requests", "none to list", { limit: 0 }],
    ["requests", "half a request", { limit: 1.5 }],
    ["requests", "a day the calendar does not have", { from: "2026-02-30" }],
    ["requests", "a kind that is no key", { type: "Not A Key" }],
    ["requests", "a state there is none of", { state: "gone" }],
    ["requests", "a person's id past its length", { personId: "x".repeat(65) }],
  ] as const)(
    "refuses %s given %s, before anything is read or written",
    async (name, _what, input) => {
      const ctx = await korea(board());
      await expect(api[name].run(ctx.as(pluginFor(ALICE)), input as never)).rejects.toBeInstanceOf(
        z.ZodError,
      );
      expect(ctx.all("requests")).toHaveLength(0);
    },
  );
});

describe("a plugin that calls for a person", () => {
  const forAlice = pluginFor(KO_ALICE);

  it("requests and cancels as the person, in their language, and the request says through what", async () => {
    const ctx = await korea(board());
    const made = (await api.request.run(ctx.as(forAlice), { from: "2026-11-10" })) as {
      text: string;
      request: RequestView;
    };
    expect(made.text).toContain("신청했습니다");
    expect(made.request.request.requestedVia).toBe("messenger");
    expect(stored(ctx)).toMatchObject({
      personId: personOf(ALICE).id,
      requestedBy: personOf(ALICE).id,
      requestedVia: "messenger",
    });
    const mine = (await requestsQuery.run(ctx.as(ALICE), {})) as RequestView[];
    expect(mine[0]?.request.requestedVia).toBe("messenger");
    const cancelled = (await api.cancel.run(ctx.as(forAlice), { id: made.request.id })) as {
      request: RequestView;
    };
    expect(cancelled.request.request.state).toBe("cancelled");
  });

  it("is refused what the person is refused, in their language", async () => {
    const ctx = await korea(board());
    await expect(
      api.request.run(ctx.as(forAlice), { from: "2026-11-10", to: "2027-01-29" }),
    ).rejects.toMatchObject({ code: "insufficient", message: expect.stringMatching(/[가-힣]/) });
    await enroll.run(ctx, { person: personOf(BOB), leave: "on", "hired-on": "2025-03-15" });
    const bobs = await request.run(ctx.as(BOB), { from: "2026-11-12" });
    await expect(api.cancel.run(ctx.as(forAlice), { id: idIn(bobs) })).rejects.toMatchObject({
      code: "not_yours",
    });
    await expect(
      api.balance.run(ctx.as(forAlice), { personId: personOf(BOB).id }),
    ).rejects.toMatchObject({ code: "not_visible" });
  });

  it("never records leave as approved outright, for HR either", async () => {
    const ctx = await korea(board());
    await expect(
      request.run(ctx.as(pluginFor(HR, ["member", "hr"])), {
        from: "2026-11-10",
        person: personOf(ALICE),
        approved: true,
      }),
    ).rejects.toMatchObject({ code: "approved_through_plugin" });
    expect(ctx.all("requests")).toHaveLength(0);
  });

  it("calling as itself, reads with the roles granted to it and does nothing a person does", async () => {
    const ctx = await korea(board());
    await request.run(ctx.as(ALICE), { from: "2026-11-10", reason: "family" });
    const id = ctx.all("requests")[0]?.id ?? "";
    const view = (await api["request-view"].run(ctx.as(PLUGIN_ITSELF), { id })) as RequestView;
    expect(view.request).toMatchObject({ state: "requested", reason: "family" });
    await expect(
      api["request-view"].run(ctx.as({ ...PLUGIN_ITSELF, roles: ["member"] }), { id }),
    ).rejects.toMatchObject({ code: "not_found" });
    const report = (await api.balance.run(ctx.as(PLUGIN_ITSELF), {
      personId: personOf(ALICE).id,
    })) as BalanceReport;
    expect(report.person.login).toBe("alice");
    await expect(api.balance.run(ctx.as(PLUGIN_ITSELF), {})).rejects.toMatchObject({
      code: "person_only",
    });
    await expect(
      api.request.run(ctx.as(PLUGIN_ITSELF), { from: "2026-11-12" }),
    ).rejects.toMatchObject({
      code: "person_only",
    });
    await expect(api.cancel.run(ctx.as(PLUGIN_ITSELF), { id })).rejects.toMatchObject({
      code: "person_only",
    });
  });

  it("gives a plugin calling for a manager nothing of the people below them", async () => {
    const ctx = await korea(board());
    await request.run(ctx.as(ALICE), { from: "2026-11-10", reason: "family" });
    expect(
      ((await requestsQuery.run(ctx.as(MANAGER), { scope: "team" })) as RequestView[]).length,
    ).toBe(1);
    expect(await api.requests.run(ctx.as(pluginFor(MANAGER)), { scope: "team" })).toEqual([]);
    await expect(
      api.request.run(ctx.as(pluginFor(MANAGER)), {
        from: "2026-11-12",
        personId: personOf(ALICE).id,
      }),
    ).rejects.toMatchObject({ code: "not_their_manager" });
  });
});

describe("one's own requests, through the api", () => {
  const forAlice = pluginFor(KO_ALICE);

  it("answers the person's requests as the query does, with what cancelling each comes to", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard);
    await enroll.run(ctx, { person: personOf(BOB), leave: "on", "hired-on": "2025-03-15" });
    await request.run(ctx.as(BOB), { from: "2026-11-11" });
    const waiting = await request.run(ctx.as(ALICE), { from: "2026-11-12" });
    const approvedId = await approvedBy(ctx, theBoard, "2026-11-10");
    const mine = (await api.requests.run(ctx.as(forAlice), {})) as RequestView[];
    expect(mine.map((view) => view.request.from)).toEqual(["2026-11-12", "2026-11-10"]);
    expect(mine.map((view) => [view.cancellable, view.cancellation])).toEqual([
      [true, "now"],
      [true, "now"],
    ]);
    expect(mine.find((view) => view.id === approvedId)?.request.state).toBe("approved");
    const ahead = (await api.requests.run(ctx.as(forAlice), {
      state: "requested",
      from: "2026-11-12",
      limit: 1,
    })) as RequestView[];
    expect(ahead.map((view) => view.id)).toEqual([idIn(waiting)]);
    expect(await api.requests.run(ctx.as(ALICE), {})).toEqual(
      await requestsQuery.run(ctx.as(ALICE), {}),
    );
  });

  it("refuses what the query refuses, and a plugin as itself", async () => {
    const ctx = await korea(board());
    await expect(api.requests.run(ctx.as(PLUGIN_ITSELF), {})).rejects.toMatchObject({
      code: "person_only",
    });
    await expect(api.requests.run(ctx.as(forAlice), { scope: "all" })).rejects.toMatchObject({
      code: "hr_only",
    });
    await expect(
      api.requests.run(ctx.as(forAlice), { personId: personOf(BOB).id }),
    ).rejects.toMatchObject({ code: "not_visible" });
  });
});
