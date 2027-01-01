// What the console tells the plugin, and what the plugin does about it, once. A decision it
// raised was answered: the request goes to the next step of its line, or is settled. Someone was
// deactivated in the console: their leave is off, and HR settles. Someone came back: HR says whether their leave is on again. Delivery is
// at least once, so each hook reads the record's state before acting and leaves one that has
// moved as it is, but for what a delivery that failed left half done, which the next finishes.
// An answer the console never delivered, or gave up delivering, is the daily job's to settle as
// the hook would have (`settleAnswer` and `takeDays`, which the two share). The plugin never
// answers a decision itself.
import type { PluginContext, PluginHookEvent, PluginRecord } from "@skillcdn/console/plugin";
import type { LeaveRequest, Person } from "../../shared/contracts.js";
import { dayIn } from "../../shared/days.js";
import { chores, marks, NOTE_AT_MOST, people, requests } from "../collections.js";
import { emit } from "../events.js";
import {
  type Clock,
  clockOf,
  languageFor,
  languageOfHr,
  listAll,
  type RestPerson,
  stamp,
} from "../store.js";
import { OPTION_KEYS, serverWords } from "../words.js";
import { approvedAt, nextOf } from "./approval.js";
import { reverseUse, writeUse } from "./commands.js";
import { askApproval, type Raised } from "./decisions.js";
import { askAboutReturner, mark, nameOf, turnOffLeaver } from "./leavers.js";

type RestDecision = NonNullable<Awaited<ReturnType<PluginContext["console"]["decisions"]["get"]>>>;

/** A field of an event's data, where the console sent it as a non-empty string. */
function field(data: unknown, name: string): string | null {
  if (data === null || typeof data !== "object") {
    return null;
  }
  const value = (data as Record<string, unknown>)[name];
  return typeof value === "string" && value.length > 0 ? value : null;
}

/** Who caused the event, where the console sent the actor with the content. */
function actorIdOf(data: unknown): string | null {
  if (data === null || typeof data !== "object") {
    return null;
  }
  const actor = (data as { actor?: unknown }).actor;
  return actor !== null && typeof actor === "object" ? field(actor, "id") : null;
}

/** The day an instant falls on in the workspace, or today for an instant that does not parse. */
function dayOfInstant(instant: string, clock: Clock): string {
  const at = new Date(instant);
  return Number.isNaN(at.getTime()) ? clock.today : dayIn(at, clock.timeZone);
}

export interface Answer {
  readonly verdict: "approve" | "reject" | "own";
  /** The chosen option's label, or the decider's own words. */
  readonly words: string;
  readonly by: string | null;
  readonly at: string;
  readonly note: string | null;
}

/**
 * What the answer chose, read by the key the plugin gave the option: from the event, where the
 * console sends it (`optionKey`), else from the decision's own option. Anything else is words of
 * the decider's own. Nothing while the decision still waits. The daily job, which reads an answer
 * no event told of, gives the decision with no content and the moment of its answer.
 */
export function readAnswer(
  event: Pick<PluginHookEvent, "data" | "at">,
  decision: RestDecision | null,
): Answer | null {
  const answer = decision?.answer ?? null;
  const chosen =
    answer === null ? undefined : decision?.options.find((option) => option.id === answer.option);
  const eventKey = field(event.data, "optionKey");
  const eventLabel = field(event.data, "option");
  if (answer === null && eventKey === null && eventLabel === null) {
    return null;
  }
  const key = eventKey ?? chosen?.key ?? null;
  const label = chosen?.label ?? eventLabel ?? "";
  let verdict: Answer["verdict"] = "own";
  if (key === OPTION_KEYS.approve) {
    verdict = "approve";
  } else if (key === OPTION_KEYS.reject) {
    verdict = "reject";
  }
  return {
    verdict,
    words: label,
    by: answer?.by.id ?? actorIdOf(event.data),
    at: answer?.at ?? event.at,
    note: answer?.note ?? null,
  };
}

/**
 * What a request keeps of what a decider said, within its bound. The console holds an answer's
 * note to a length of its own, and the decider's own words stand over it: a text the record
 * refused would leave the request waiting on a decision that cannot be answered again. A longer
 * one is cut at its end, marked as cut, and never inside a character.
 */
function kept(text: string | null): string | null {
  if (text === null || text.length <= NOTE_AT_MOST) {
    return text;
  }
  const cut = text.slice(0, NOTE_AT_MOST - 1);
  const last = cut.charCodeAt(cut.length - 1);
  return `${last >= 0xd800 && last <= 0xdbff ? cut.slice(0, -1) : cut}…`;
}

/** What a decider said in their own words, with their note under them. */
const inOwnWords = (answer: Answer): string | null =>
  kept(answer.note === null ? answer.words : `${answer.words}\n${answer.note}`);

/** The request a decision was raised for: its approval, else its cancellation. */
async function requestOfDecision(
  ctx: PluginContext,
  decisionId: string,
): Promise<PluginRecord<LeaveRequest> | undefined> {
  const byApproval = await ctx.records(requests).list({ where: { decisionId }, limit: 1 });
  if (byApproval.items[0] !== undefined) {
    return byApproval.items[0];
  }
  const byCancel = await ctx
    .records(requests)
    .list({ where: { cancelDecisionId: decisionId }, limit: 1 });
  return byCancel.items[0];
}

/**
 * What a mark of a next step holds: the decision and whom it went to, as JSON; a mark written
 * before the request kept whom it was addressed to holds the id alone, and the step stands in.
 */
function raisedOf(summary: string, deciders: readonly string[]): Raised {
  if (summary.startsWith("{")) {
    try {
      const parsed = JSON.parse(summary) as { id?: unknown; asked?: unknown };
      if (typeof parsed.id === "string" && Array.isArray(parsed.asked)) {
        return {
          id: parsed.id,
          asked: parsed.asked.filter((id): id is string => typeof id === "string"),
        };
      }
    } catch {
      // A mark that does not parse is read as an id below.
    }
  }
  return { id: summary, asked: [...deciders] };
}

/**
 * The next step's decision, once: a delivery repeated after the decision was raised but before
 * the request was written finds it by the mark, and raises no second one.
 */
async function goOn(
  ctx: PluginContext,
  clock: Clock,
  found: PluginRecord<LeaveRequest>,
  answered: string,
  steps: LeaveRequest["steps"],
  next: { readonly step: number; readonly deciders: readonly string[] },
): Promise<void> {
  const key = `next:${answered}`;
  const marked = await ctx.records(marks).list({ where: { key }, limit: 1 });
  const summary = marked.items[0]?.data.summary;
  let raised: Raised;
  if (summary === undefined) {
    const advanced = { ...found, data: { ...found.data, steps, step: next.step } };
    raised = await askApproval(ctx, clock, advanced, next.deciders);
    await mark(ctx, key, clock, JSON.stringify(raised));
  } else {
    raised = raisedOf(summary, next.deciders);
  }
  await ctx
    .records(requests)
    .update(
      found.id,
      { steps, step: next.step, decisionId: raised.id, asked: raised.asked },
      { baseVersion: found.version },
    );
  await emit(ctx, "leave-advanced", { requestId: found.id });
}

/**
 * The days of leave approved at the end of its line, and the word of it: taken once, and said
 * by the delivery whose line stands. A delivery that fails after the line and before the event
 * leaves the leave approved and its days taken with `leave-approved` unsaid: no later delivery
 * says it, since none can tell that failure from a delivery that said it, and would say it twice.
 * Answers whether this call took them.
 */
export async function takeDays(
  ctx: PluginContext,
  request: PluginRecord<LeaveRequest>,
  by: string,
): Promise<boolean> {
  if (!(await writeUse(ctx, request, by))) {
    return false;
  }
  await emit(ctx, "leave-approved", { requestId: request.id });
  return true;
}

export async function onDecisionAnswered(
  ctx: PluginContext,
  event: PluginHookEvent,
): Promise<void> {
  const decisionId = field(event.data, "decisionId");
  if (decisionId === null) {
    return;
  }
  const found = await requestOfDecision(ctx, decisionId);
  if (found === undefined) {
    return;
  }
  // Approved by this decision already. The request is written first, under its version, and the
  // ledger after it: a delivery that failed between the two, the store not answering, left
  // approved leave that took no days, and the console delivers again. The request says who
  // approved it, so the days are taken here whatever this delivery could read of the answer; a
  // delivery that finished finds its line and changes nothing.
  if (found.data.state === "approved" && found.data.decisionId === decisionId) {
    await takeDays(ctx, found, found.data.decidedBy ?? "console");
    return;
  }
  // The decision itself carries the decider's note, which the event does not; a console that
  // refuses the read still told the answer in the event.
  let decision: RestDecision | null = null;
  try {
    decision = await ctx.console.decisions.get(decisionId);
  } catch (error) {
    ctx.log.warn("the decision could not be read; the answer is read from the event", {
      decisionId,
      error: error instanceof Error ? error.message : String(error),
    });
  }
  const answer = readAnswer(event, decision);
  if (answer === null) {
    return;
  }
  await settleAnswer(ctx, await clockOf(ctx), found, decisionId, answer);
}

/**
 * What an answer does to the request its decision was raised for, at the step it waits at or on
 * its cancellation: for the hook, which hears the answer as it is given, and for the daily job,
 * which reads the answer of a decision the hook never heard. Every write of the request is under
 * the version it was read at, so that of two who settle it at once one does. Answers whether the
 * request waited for this decision.
 */
export async function settleAnswer(
  ctx: PluginContext,
  clock: Clock,
  found: PluginRecord<LeaveRequest>,
  decisionId: string,
  answer: Answer,
): Promise<boolean> {
  const by = answer.by ?? "console";
  const note = kept(answer.note);
  if (found.data.state === "requested" && found.data.decisionId === decisionId) {
    const current = found.data.steps[found.data.step];
    // Nobody approves their own leave. The decision is answered and cannot be asked again, so
    // the request goes back to the person, unless nobody else could have answered it.
    if (
      answer.verdict === "approve" &&
      answer.by === found.data.personId &&
      (current?.deciderIds.length ?? 0) > 0
    ) {
      const language = await languageFor(ctx, clock, [found.data.personId]);
      await ctx.records(requests).update(
        found.id,
        {
          state: "returned",
          decidedBy: answer.by,
          decidedAt: answer.at,
          note: serverWords(language).ownAnswer,
        },
        { baseVersion: found.version },
      );
      await emit(ctx, "leave-returned", { requestId: found.id });
      return true;
    }
    if (answer.verdict === "approve") {
      const steps = approvedAt(found.data.steps, found.data.step, by, answer.at);
      const next = nextOf(steps);
      if (next !== null) {
        await goOn(ctx, clock, found, decisionId, steps, next);
        return true;
      }
      const updated = await ctx
        .records(requests)
        .update(
          found.id,
          { state: "approved", steps, decidedBy: answer.by, decidedAt: answer.at, note },
          { baseVersion: found.version },
        );
      await takeDays(ctx, updated, by);
    } else if (answer.verdict === "reject") {
      await ctx
        .records(requests)
        .update(
          found.id,
          { state: "rejected", decidedBy: answer.by, decidedAt: answer.at, note },
          { baseVersion: found.version },
        );
      await emit(ctx, "leave-rejected", { requestId: found.id });
    } else {
      await ctx.records(requests).update(
        found.id,
        {
          state: "returned",
          decidedBy: answer.by,
          decidedAt: answer.at,
          note: inOwnWords(answer),
        },
        { baseVersion: found.version },
      );
      await emit(ctx, "leave-returned", { requestId: found.id });
    }
    return true;
  }
  if (found.data.state === "cancelling" && found.data.cancelDecisionId === decisionId) {
    // Nobody allows the cancellation of their own leave, unless nobody else was asked. The
    // decision is answered and cannot be asked again, so the leave stands and they ask again.
    const others = found.data.asked.filter((id) => id !== found.data.personId);
    if (answer.verdict === "approve" && answer.by === found.data.personId && others.length > 0) {
      const language = await languageFor(ctx, clock, [found.data.personId]);
      await ctx
        .records(requests)
        .update(
          found.id,
          { state: "approved", note: serverWords(language).ownCancelAnswer },
          { baseVersion: found.version },
        );
      await emit(ctx, "leave-kept", { requestId: found.id });
      return true;
    }
    if (answer.verdict === "approve") {
      await reverseUse(ctx, found, by);
      // Allowed with nothing said, the request keeps what it was asked with: the reason of a
      // cancellation is why the leave is gone, as it is where one closes at once.
      await ctx
        .records(requests)
        .update(
          found.id,
          { state: "cancelled", cancelledAt: stamp(clock), ...(note === null ? {} : { note }) },
          { baseVersion: found.version },
        );
      await emit(ctx, "leave-cancelled", { requestId: found.id });
    } else {
      await ctx.records(requests).update(
        found.id,
        {
          state: "approved",
          note: answer.verdict === "own" ? inOwnWords(answer) : (note ?? kept(answer.words)),
        },
        { baseVersion: found.version },
      );
      await emit(ctx, "leave-kept", { requestId: found.id });
    }
    return true;
  }
  return false;
}

/** The enrolled record of a login, among the people whose leave is on or off as asked. */
async function enrolledByLogin(
  ctx: PluginContext,
  login: string,
  leave: boolean,
): Promise<PluginRecord<Person> | undefined> {
  const records = await listAll<Person>(ctx.records(people), { where: { leave } });
  return records.find((record) => record.data.login === login);
}

/** The person as the directory has them, or nothing where the directory cannot be read. */
async function directoryPerson(ctx: PluginContext, login: string): Promise<RestPerson | undefined> {
  try {
    const found = await ctx.console.people.list({ q: login });
    return found.find((person) => person.login === login);
  } catch {
    return undefined;
  }
}

/** Someone was deactivated in the console: their leave is off from that day, and HR settles. */
export async function onPersonDeactivated(
  ctx: PluginContext,
  event: PluginHookEvent,
): Promise<void> {
  const login = field(event.data, "login");
  if (login === null) {
    return;
  }
  const record = await enrolledByLogin(ctx, login, true);
  if (record === undefined) {
    return;
  }
  const clock = await clockOf(ctx);
  const known = await directoryPerson(ctx, login);
  const leftOn =
    known !== undefined && known.deactivatedAt !== null
      ? dayOfInstant(known.deactivatedAt, clock)
      : dayOfInstant(event.at, clock);
  const words = serverWords(await languageOfHr(ctx, clock));
  await turnOffLeaver(ctx, record, leftOn, clock, words, nameOf(record.data, known));
}

/** Someone enrolled before came back to the console: HR is asked whether their leave is on again. */
export async function onPersonReactivated(
  ctx: PluginContext,
  event: PluginHookEvent,
): Promise<void> {
  const login = field(event.data, "login");
  if (login === null) {
    return;
  }
  const record = await enrolledByLogin(ctx, login, false);
  if (record === undefined) {
    return;
  }
  const clock = await clockOf(ctx);
  const known = await directoryPerson(ctx, login);
  const words = serverWords(await languageOfHr(ctx, clock));
  await askAboutReturner(ctx, record, clock, words, nameOf(record.data, known));
}

/**
 * Removes what says the name of a member who was erased: the mark and the waiting task of their
 * leaving, then their record here with its versions. The record goes last, so that a try that ends
 * before it leaves what the day's job finds them by. Their leave and its ledger stay under the id
 * alone, until it is decided how long HR has to keep them.
 */
export async function forgetPerson(ctx: PluginContext, personId: string): Promise<void> {
  const ofTheirs = (record: PluginRecord<{ key: string }>) =>
    record.data.key.split(":")[1] === personId;
  for (const record of await listAll(ctx.records(marks), { archived: true })) {
    if (ofTheirs(record)) {
      await ctx.records(marks).remove(record.id);
    }
  }
  for (const record of await listAll(ctx.records(chores), { archived: true })) {
    if (ofTheirs(record)) {
      await ctx.records(chores).remove(record.id);
    }
  }
  for (const record of await listAll(ctx.records(people), {
    where: { personId },
    archived: true,
  })) {
    await ctx.records(people).remove(record.id);
  }
}

/** A member was erased: what says their name here is removed; an event that names nobody does nothing. */
export async function onPersonErased(ctx: PluginContext, event: PluginHookEvent): Promise<void> {
  const personId = field(event.data, "personId");
  if (personId !== null) {
    await forgetPerson(ctx, personId);
  }
}

/** How many of those the console's list leaves out one day asks it of, each by themselves. */
export const ASKED_A_DAY = 50;

/**
 * Forgets whoever has a record here and the console has no more: a member erased whose event
 * failed its five tries. Nobody is forgotten but on the console's own answer that no such member
 * is there, asked of each alone, since its list is one page and may leave out someone who is; a
 * directory that was not read says nothing of anybody, and a read that fails forgets nobody. Where
 * more are left out than a day asks of, each day begins where the one before ended. Answers how
 * many were forgotten.
 */
export async function forgetErased(
  ctx: PluginContext,
  directory: ReadonlyMap<string, unknown>,
): Promise<number> {
  if (directory.size === 0) {
    return 0;
  }
  const kept = await listAll(ctx.records(people), { archived: true });
  const unlisted = [...new Set(kept.map((record) => record.data.personId))]
    .filter((personId) => !directory.has(personId))
    .sort();
  const from = Math.floor(ctx.now().getTime() / (24 * 60 * 60 * 1000)) * ASKED_A_DAY;
  let forgotten = 0;
  for (let index = 0; index < Math.min(ASKED_A_DAY, unlisted.length); index += 1) {
    const personId = unlisted[(from + index) % unlisted.length];
    if (personId === undefined) {
      continue;
    }
    try {
      if ((await ctx.console.people.get(personId)) === null) {
        await forgetPerson(ctx, personId);
        forgotten += 1;
      }
    } catch (error) {
      // One the console did not answer for is the next day's, and keeps nobody after them waiting.
      ctx.log.warn("a member the console's list leaves out was not looked up", {
        error: error instanceof Error ? error.name : "unknown",
      });
    }
  }
  return forgotten;
}

export const hooks = {
  "console:decision.answered": onDecisionAnswered,
  "console:person.deactivated": onPersonDeactivated,
  "console:person.reactivated": onPersonReactivated,
  "console:person.erased": onPersonErased,
};
