// For the tests alone, never imported by the module: the people every test knows, a console that
// answers what a test gives it (a directory, teams, a board with its decisions and tasks, a
// workspace) and refuses what the test says it refuses, and the steps most tests begin with: a
// workspace set up, leave requested, a decision answered. Every value here is invented.
import { type TextKind, textProblem, textProblemWords } from "@skillcdn/console/api";
import type { PluginCaller, PluginContext, PluginHookEvent } from "@skillcdn/console/plugin";
import { PluginRefusal } from "@skillcdn/console/plugin";
import { createTestContext, type TestContext } from "@skillcdn/console/plugin/testing";
import type { BalanceReport, LeaveRequest, LeaveType, RequestView } from "../shared/contracts.js";
import {
  balance,
  collections,
  configure,
  enroll,
  onDecisionAnswered,
  policy,
  request,
  requestView,
  setup,
  type,
} from "./index.js";

export type RestPerson = Awaited<ReturnType<PluginContext["console"]["people"]["list"]>>[number];
export type RestDecision = NonNullable<
  Awaited<ReturnType<PluginContext["console"]["decisions"]["get"]>>
>;
export type RestTeam = Awaited<ReturnType<PluginContext["console"]["teams"]["list"]>>[number];
type RestTask = Awaited<ReturnType<PluginContext["console"]["tasks"]["create"]>>;

/** Friday 2026-11-06, 09:00 in Seoul: what a context says it is unless a test gives it a clock. */
export const NOW = new Date("2026-11-06T09:00:00+09:00");

/** A person calling, named in capitals after their login unless the test names them. */
export function caller(
  id: string,
  login: string,
  roles: string[],
  more: { admin?: boolean; language?: string; agent?: string } = {},
): PluginCaller {
  return {
    kind: "person",
    person: {
      id,
      login,
      name: login.toUpperCase(),
      language: more.language ?? "en",
      admin: more.admin ?? false,
    },
    agent: more.agent ?? null,
    roles,
    run: null,
    project: null,
  };
}

const HR_ID = "00000000-0000-7000-8000-000000000001";
const ALICE_ID = "00000000-0000-7000-8000-000000000003";

export const HR = caller(HR_ID, "hana", ["hr", "member"]);
export const MANAGER = caller("00000000-0000-7000-8000-000000000002", "minho", ["member"]);
export const ALICE = caller(ALICE_ID, "alice", ["member"]);
export const BOB = caller("00000000-0000-7000-8000-000000000004", "bob", ["member"]);
export const ADMIN = caller("00000000-0000-7000-8000-000000000005", "ada", ["hr", "member"], {
  admin: true,
});
/** Hana and Alice reading in Korean. */
export const KO_HR = caller(HR_ID, "hana", ["hr", "member"], { language: "ko" });
export const KO_ALICE = caller(ALICE_ID, "alice", ["member"], { language: "ko" });
/** The console itself, as it runs a hook or a job. */
export const CONSOLE: PluginCaller = {
  kind: "console",
  roles: ["member", "hr"],
  project: null,
};

export function personOf(who: PluginCaller) {
  if (who.kind !== "person") {
    throw new Error("a person");
  }
  return { id: who.person.id, login: who.person.login, name: who.person.name };
}

/** Another plugin calling for a person, with the roles the console found the person to hold. */
export function pluginFor(who: PluginCaller, roles: string[] = ["member"]): PluginCaller {
  if (who.kind !== "person") {
    throw new Error("a person");
  }
  return { kind: "plugin", plugin: "messenger", roles, for: who.person, project: null };
}

/** Another plugin calling as itself, for nobody, whatever roles it is granted. */
export const PLUGIN_ITSELF: PluginCaller = {
  kind: "plugin",
  plugin: "messenger",
  roles: ["member", "hr"],
  for: null,
  project: null,
};

/**
 * A person as the directory of a console 0.8 answers them, every field of it, from the caller they
 * are in a test: a person and not an agent, with no handle, title or picture unless the test says.
 */
export function restPerson(who: PluginCaller, more: Partial<RestPerson> = {}): RestPerson {
  const status = more.status ?? "active";
  return {
    ...personOf(who),
    managerId: null,
    teams: [],
    language: "en",
    avatar: null,
    role: "member",
    status,
    source: "listed",
    deactivatedAt: status === "deactivated" ? "2026-11-01T00:00:00.000Z" : null,
    kind: "person",
    handle: null,
    title: null,
    avatarParts: null,
    ...more,
  };
}

export interface Board {
  readonly decisions: Map<string, RestDecision>;
  readonly tasks: { title: string; body: string }[];
  /**
   * The people the console refuses a decision to; "everyone" refuses it to all; "board" is a
   * caller who may not see the board project, whose tasks are then not found to them; "directory"
   * is a console whose list of people does not answer, "person:<id>" one that does not answer
   * for that one person, "decision" one that does not answer the read of a decision, and "tasks"
   * one that does not answer the writing of a task.
   */
  readonly refuse: Set<string>;
  /**
   * Whether the board project is archived, where nothing is written (the console's ADR-0193): a
   * decision or a task asked for while it is, before or after the context is made, is refused as
   * a console refuses it.
   */
  archived: boolean;
  /**
   * Whether the console answers a decision with no list of whom it went to: the plugin reads the
   * list where there is one and the first decider where there is none, and this is the second.
   */
  unlisted: boolean;
  /** How many decisions were asked for, those refused among them. */
  readonly asks: { count: number };
  /** The decisions the console does not show the caller. */
  readonly unseen: Set<string>;
  answer(
    id: string,
    option: "approve" | "reject" | "own",
    by: PluginCaller,
    note?: string,
    agent?: string,
  ): void;
}

export function board(): Board {
  const decisions = new Map<string, RestDecision>();
  const tasks: { title: string; body: string }[] = [];
  return {
    decisions,
    tasks,
    refuse: new Set(),
    archived: false,
    unlisted: false,
    unseen: new Set(),
    asks: { count: 0 },
    answer(id, option, by, note, agent) {
      const decision = decisions.get(id);
      if (decision === undefined) {
        throw new Error(`no decision ${id}`);
      }
      const options = [...decision.options];
      let chosen = option === "approve" ? options[0] : options[1];
      if (option === "own") {
        chosen = { id: "own-1", label: "Only the first two days", own: true };
        options.push(chosen);
      }
      decisions.set(id, {
        ...decision,
        options,
        answer: {
          option: chosen?.id ?? "",
          note: note ?? null,
          by: restPerson(by),
          agent: agent ?? null,
          at: "2026-11-06T01:00:00.000Z",
        },
      });
    },
  };
}

/** The directory: Alice reports to Minho, and nobody else reports to anyone. */
export const everyone = (): RestPerson[] =>
  [HR, MANAGER, ALICE, BOB].map((who) =>
    restPerson(who, who === ALICE ? { managerId: personOf(MANAGER).id } : {}),
  );

/** The directory with Minho reporting to Bob, who stands above Alice too. */
export const chain = (): RestPerson[] =>
  everyone().map((person) =>
    person.login === "minho" ? { ...person, managerId: personOf(BOB).id } : person,
  );

/** The directory with an administrator in it. */
export const withAdmin = (people: RestPerson[] = everyone()): RestPerson[] => [
  ...people,
  restPerson(ADMIN, { role: "admin" }),
];

/**
 * A console that keeps its people apart (the console's ADR-0168). The test context answers every
 * caller alike, so a test says whom the console shows the caller it is about to run as.
 */
export interface Apart {
  /** The ids a read with `seenByCaller` answers. */
  seen: ReadonlySet<string>;
  /** The reads of people made with `seenByCaller`, each by its method. */
  readonly asked: string[];
}

export function apartFor(...shown: PluginCaller[]): Apart {
  return { seen: new Set(shown.map((who) => personOf(who).id)), asked: [] };
}

/** What a test says of the console around it, beyond its board and its people. */
export interface Around {
  /** The workspace's time zone; Asia/Seoul where not given. */
  readonly timeZone?: string;
  /** Whether an administrator set the zone; true unless the zone is UTC, a console's default. */
  readonly timeZoneSet?: boolean;
  readonly teams?: readonly RestTeam[];
  /** The workspace's language where an administrator set one; English, unset, where not given. */
  readonly language?: string;
  /** Where given, the console keeps its people apart, and shows the caller those it names. */
  readonly apart?: Apart;
  /** The clock; NOW where not given. */
  readonly now?: () => Date;
  /** The address people reach the console at, where it has one. */
  readonly url?: string;
}

/**
 * Refuses what a plugin writes on the board as a console of 0.9 does, by its own rule: a question,
 * a label or a title that is no line, a body that is no text, for the first character it does not
 * take, before anything else is looked at.
 */
function refuseUnfit(
  what: string,
  texts: readonly (readonly [string | undefined, TextKind])[],
): void {
  for (const [text, kind] of texts) {
    const problem = text === undefined ? undefined : textProblem(text, kind);
    if (problem !== undefined) {
      throw new PluginRefusal(
        "plugin.invalid_args",
        `the ${what} does not fit: ${textProblemWords(problem)}`,
      );
    }
  }
}

export function contextWith(
  theBoard: Board,
  people: RestPerson[] = everyone(),
  around: Around = {},
): TestContext {
  const { timeZone = "Asia/Seoul", teams = [], language, apart } = around;
  let counter = 0;
  // What a read of people answers: everyone, or with `seenByCaller` whom the console shows.
  const shown = (method: string, options?: { readonly seenByCaller?: boolean }): RestPerson[] => {
    if (options?.seenByCaller !== true) {
      return people;
    }
    apart?.asked.push(method);
    return apart === undefined ? people : people.filter((person) => apart.seen.has(person.id));
  };
  // The test context refuses a board archived when it is made; one archived later is refused here.
  const refuseWhileArchived = (): void => {
    if (theBoard.archived) {
      throw new PluginRefusal(
        "project.archived",
        "the project is archived, and nothing is written in it",
      );
    }
  };
  return createTestContext({
    collections,
    caller: HR,
    now: around.now ?? (() => NOW),
    plugin: {
      key: "hr",
      settings: {},
      board: { id: "00000000-0000-7000-8000-00000000b0a4", key: "hr" },
    },
    console: {
      archived: theBoard.archived ? ["hr"] : [],
      workspace: async () => ({
        name: "Test",
        language: language ?? "en",
        languageSet: language !== undefined,
        languages: language === "ko" ? ["ko", "en"] : ["en", "ko"],
        timeZone,
        timeZoneSet: around.timeZoneSet ?? timeZone !== "UTC",
        weekStart: "auto",
        peopleVisibility: apart === undefined ? "everyone" : "shared_projects",
        url: around.url ?? null,
        services: [],
        categories: [],
      }),
      teams: {
        list: async () => teams,
        get: async (key) => teams.find((team) => team.key === key) ?? null,
      },
      people: {
        list: async (options) => {
          if (theBoard.refuse.has("directory")) {
            throw new Error("the directory does not answer");
          }
          return shown("list", options);
        },
        get: async (id, options) => {
          if (theBoard.refuse.has(`person:${id}`)) {
            throw new Error("the console does not answer for that person");
          }
          return shown("get", options).find((person) => person.id === id) ?? null;
        },
        granted: async (role) =>
          role === "hr" ? people.filter((person) => person.id === personOf(HR).id) : [],
      },
      decisions: {
        ask: async (_project, ask) => {
          refuseWhileArchived();
          theBoard.asks.count += 1;
          refuseUnfit("decision", [
            [ask.question, "line"],
            [ask.body, "text"],
            ...ask.options.map((option) => [option.label, "line"] as const),
          ]);
          if (
            theBoard.refuse.has("everyone") ||
            ask.deciderIds?.some((id) => theBoard.refuse.has(id))
          ) {
            throw new Error("the person named to decide may not work in the project");
          }
          counter += 1;
          const id = `00000000-0000-7000-8000-00000000d${String(counter).padStart(3, "0")}`;
          // Everyone the decision is addressed to, the first of them first, as a console answers:
          // whoever is named and is in the directory, or the person the call is made as.
          const named = (ask.deciderIds ?? (ask.deciderId === undefined ? [] : [ask.deciderId]))
            .map((one) => people.find((person) => person.id === one))
            .filter((person) => person !== undefined);
          const deciders = named.length > 0 ? named : [restPerson(HR)];
          const decision: RestDecision = {
            id,
            question: ask.question,
            body: ask.body ?? "",
            options: ask.options.map((option, index) => ({
              id: `${id}-o${index}`,
              label: option.label,
              ...(option.key === undefined ? {} : { key: option.key }),
            })),
            taskId: null,
            taskNumber: null,
            raisedBy: restPerson(HR),
            decider: deciders[0] ?? restPerson(HR),
            deciders: theBoard.unlisted ? [] : deciders,
            run: null,
            plugin: "hr",
            answer: null,
            outcome: null,
            outcomeBy: null,
            outcomeAgent: null,
            outcomeAt: null,
            files: [],
            createdAt: "2026-11-06T00:00:00.000Z",
            updatedAt: "2026-11-06T00:00:00.000Z",
          };
          theBoard.decisions.set(id, decision);
          return decision;
        },
        get: async (id) => {
          if (theBoard.refuse.has("decision")) {
            throw new Error("the decision does not answer");
          }
          return theBoard.unseen.has(id) ? null : (theBoard.decisions.get(id) ?? null);
        },
      },
      tasks: {
        list: async () => {
          if (theBoard.refuse.has("board")) {
            throw new PluginRefusal("plugin.not_found", "no project hr the call may see");
          }
          return [];
        },
        create: async (_project, task) => {
          refuseWhileArchived();
          refuseUnfit("task", [
            [task.title, "line"],
            [task.body, "text"],
          ]);
          if (theBoard.refuse.has("tasks")) {
            throw new Error("the board does not answer");
          }
          theBoard.tasks.push({ title: task.title, body: task.body ?? "" });
          const written: RestTask = {
            id: `00000000-0000-7000-8000-0000000007${String(theBoard.tasks.length).padStart(2, "0")}`,
            number: theBoard.tasks.length,
            title: task.title,
            body: task.body ?? "",
            state: "ready",
            priority: "normal",
            owner: restPerson(HR),
            plugin: "hr",
            agent: null,
            workers: [],
            reviewer: null,
            parentId: null,
            category: null,
            goalId: null,
            startsOn: null,
            dueOn: null,
            startedAt: null,
            doneAt: null,
            lastRunEndedAt: null,
            archivedAt: null,
            links: [],
            openDecisions: 0,
            openRuns: 0,
            createdAt: "2026-11-06T00:00:00.000Z",
            updatedAt: "2026-11-06T00:00:00.000Z",
          };
          return written;
        },
      },
    },
  });
}

/** A write of a record that a test fails or holds. */
type Write = "create" | "update" | "archive";

/** The context with something done before the next write of one kind in a collection, once. */
function beforeNext(
  real: PluginContext,
  collection: string,
  write: Write,
  act: () => Promise<void>,
): PluginContext {
  let waiting = true;
  const once = async (made: Write): Promise<void> => {
    if (waiting && made === write) {
      waiting = false;
      await act();
    }
  };
  // One function for both ways the contract names a collection, as the test context has it.
  const records = ((named: string | { readonly name: string }) => {
    const name = typeof named === "string" ? named : named.name;
    const handle = real.records(name);
    if (name !== collection) {
      return handle;
    }
    return {
      ...handle,
      create: async (...given: Parameters<typeof handle.create>) => {
        await once("create");
        return handle.create(...given);
      },
      update: async (...given: Parameters<typeof handle.update>) => {
        await once("update");
        return handle.update(...given);
      },
      archive: async (...given: Parameters<typeof handle.archive>) => {
        await once("archive");
        return handle.archive(...given);
      },
    };
  }) as PluginContext["records"];
  return { ...real, records };
}

/**
 * The context with one write refused the next time it is made, once, as a store that does not
 * answer refuses it: what the call wrote before it stays written, and the call made again, on
 * this context or another of the same records, finds it.
 */
export function failingOnce(real: PluginContext, collection: string, write: Write): PluginContext {
  return beforeNext(real, collection, write, async () => {
    throw new PluginRefusal("plugin.unavailable", "the store does not answer");
  });
}

/** A call held between two of its writes, for another to be made meanwhile. */
export interface Held {
  readonly ctx: PluginContext;
  /** Settles once the call has come to the write it is held at. */
  readonly reached: Promise<void>;
  /** Lets the write, and the call, go on. */
  release(): void;
}

/** The context with one write held the next time it is made, until the test lets it go. */
export function heldOnce(
  real: PluginContext,
  collection: string,
  write: "create" | "update",
): Held {
  const gate = Promise.withResolvers<void>();
  const reached = Promise.withResolvers<void>();
  const ctx = beforeNext(real, collection, write, async () => {
    reached.resolve();
    await gate.promise;
  });
  return { ctx, reached: reached.promise, release: () => gate.resolve() };
}

/** A clock a test moves: 09:00 in Seoul on the day it was set to last. */
export function clockAt(day: string): { now: () => Date; set: (day: string) => void } {
  const nine = (on: string): Date => new Date(`${on}T09:00:00+09:00`);
  let at = nine(day);
  return {
    now: () => at,
    set: (on) => {
      at = nine(on);
    },
  };
}

/** A workspace set up for Korea by hire date, with Alice enrolled since 2025-03-15 under Minho. */
export async function korea(
  theBoard: Board,
  config: Parameters<typeof configure.run>[1] = {},
  people?: RestPerson[],
  around?: Around,
): Promise<TestContext> {
  const ctx = contextWith(theBoard, people, around);
  await setup.run(ctx, { country: "kr" });
  await configure.run(ctx, config);
  await enroll.run(ctx, {
    person: personOf(ALICE),
    leave: "on",
    "hired-on": "2025-03-15",
  });
  return ctx;
}

/** A workspace set up for Korea by the calendar year, the first year's days in full, with Alice enrolled since 2025-06-23. */
export async function byCalendarYear(theBoard: Board): Promise<TestContext> {
  const ctx = contextWith(theBoard);
  await setup.run(ctx, { country: "kr", basis: "fiscal" });
  await policy.run(ctx, { key: "kr-fiscal-year", "first-period": "full" });
  await enroll.run(ctx, { person: personOf(ALICE), leave: "on", "hired-on": "2025-06-23" });
  return ctx;
}

/** Annual leave's rule of cancelling, as HR writes it with `type`. */
export async function annualCancelling(
  ctx: TestContext,
  args: Omit<Parameters<typeof type.run>[1], "key">,
): Promise<void> {
  await type.run(ctx, { key: "annual", ...args });
}

export async function annualOf(ctx: TestContext, who: PluginCaller) {
  const report = (await balance.run(ctx.as(who), {})) as BalanceReport;
  const annual = report.types.find((item) => item.type === "annual");
  if (annual === undefined) {
    throw new Error("no annual balance");
  }
  return annual;
}

/** What the figures of a balance come to, which is what is left when they tell the truth. */
export function addedUp(annual: Awaited<ReturnType<typeof annualOf>>): number {
  return (
    annual.carriedIn +
    annual.granted +
    annual.adjusted -
    annual.used -
    annual.pending -
    annual.expired
  );
}

/** A line of approval as `configure` and `enroll` take one. */
export const lineWith = (steps: unknown[]): string => JSON.stringify(steps);

/** The line that asks the manager, then HR. */
export const MANAGER_THEN_HR = lineWith([
  { sources: ["manager"], people: [], mode: "any" },
  { sources: ["hr"], people: [], mode: "any" },
]);

/** Whom the console asked a decision of, first. */
export const deciderOf = (theBoard: Board, decisionId: string | undefined) =>
  theBoard.decisions.get(decisionId ?? "")?.decider.id;

/** The lines of one kind in the ledger, those undone among them. */
export const linesOf = (ctx: TestContext, kind: string) =>
  ctx.all("ledger").filter((line) => line.data.kind === kind);

/** The month the calendars of these tests are read for. */
export const NOVEMBER = { from: "2026-11-01", to: "2026-11-30" };

/** A request as it is stored, the first unless another is named. */
export const stored = (ctx: TestContext, index = 0) =>
  ctx.all("requests")[index]?.data as unknown as LeaveRequest;

/** A kind of leave as it is stored. */
export const kindOf = (ctx: TestContext, key: string) =>
  ctx.all("types").find((record) => record.data.key === key)?.data as unknown as
    | LeaveType
    | undefined;

/** The exceptions of the line as the configuration stores them. */
export const rulesOf = (ctx: TestContext) =>
  (ctx.all("config")[0]?.data as unknown as { rules: Record<string, unknown>[] } | undefined)
    ?.rules ?? [];

/** The id a command answers of what it wrote. */
export const idIn = (result: { data?: unknown }): string => (result.data as { id: string }).id;

/** An event of the console as a hook is handed one, in the envelope of a console 0.8. */
export const consoleEvent = (kind: string, data: unknown): PluginHookEvent => ({
  source: "console",
  id: "console:1",
  attempt: 1,
  kind: `console:${kind}`,
  at: "2026-11-06T01:00:00.000Z",
  plugin: null,
  project: null,
  data,
});

/** The console's event that a decision was answered. */
export const eventFor = (decisionId: string): PluginHookEvent =>
  consoleEvent("decision.answered", { decisionId });

/** The hook run as the console runs it, once the board holds the answer. */
export const answered = (ctx: TestContext, decisionId: string) =>
  onDecisionAnswered(ctx.as(CONSOLE), eventFor(decisionId));

/** The request of a day as it stands, and what the person reads of it. */
export async function viewAs(
  ctx: TestContext,
  who: PluginCaller,
  id: string,
): Promise<RequestView> {
  return (await requestView.run(ctx.as(who), { id })) as RequestView;
}

/** Alice's leave from a day, approved as it is written: the line asks nobody. */
export async function writtenLeave(ctx: TestContext, from: string, to = from): Promise<string> {
  await request.run(ctx.as(ALICE), { from, to });
  const made = ctx.all("requests").find((record) => record.data.from === from);
  if (made?.data.state !== "approved") {
    throw new Error(`leave of ${from} was not approved as written`);
  }
  return made.id;
}

/** Alice's leave approved by her manager's decision. */
export async function approvedBy(
  ctx: TestContext,
  theBoard: Board,
  from: string,
  to = from,
): Promise<string> {
  const made = await request.run(ctx.as(ALICE), { from, to });
  theBoard.answer(made.waiting ?? "", "approve", MANAGER);
  await answered(ctx, made.waiting ?? "");
  return idIn(made);
}
