// Raising a decision on a request, in the words of whoever is to answer it: the first of the people
// it is addressed to, since a decision several may answer is one text (the console's ADR-0065). A
// plugin's decision reaches whoever it is addressed to wherever they are, and the managers above
// them (the console's ADR-0068); a request raises its first in the board project in the
// requester's own call, whether they may see the project or not, and it reaches them as its raiser
// (the console's ADR-0080). The console still refuses someone who is not an active person of the
// workspace, so a refused decision goes on up the person's managers, to the administrators, to
// HR, and to where the console sends a decision when nobody is named, with a task for HR to mend
// the line: the request is not lost.
import {
  isPluginRefusal,
  type PluginContext,
  PluginError,
  type PluginRecord,
} from "@skillcdn/console/plugin";
import {
  ANNUAL,
  type LeaveRequest,
  type LeaveType,
  type Person,
  type RequestStep,
} from "../../shared/contracts.js";
import { roundDays } from "../../shared/days.js";
import { managersOf, standingOf } from "../access.js";
import { requests } from "../collections.js";
import {
  type Clock,
  directoryOf,
  languageFor,
  languageOfHr,
  listAll,
  personRecord,
  policyFor,
  staffOf,
  typeByKey,
} from "../store.js";
import { asLine, asText } from "../texts.js";
import { daysText, nameIn, OPTION_KEYS, type ServerWords, serverWords, spanOf } from "../words.js";
import { cancelDecidersFor, DECIDERS_AT_MOST } from "./approval.js";
import { balanceOf } from "./engine.js";
import { taskOnce } from "./leavers.js";

/** The board project's key, or the refusal that it has none. */
export function boardKey(ctx: PluginContext): string {
  const board = ctx.plugin.board;
  if (board === null) {
    throw new PluginError("no_board", serverWords(ctx.language).refused.noBoard);
  }
  return board.key;
}

/**
 * A person's name as the directory has it, else the record's, else the id; nothing for a member
 * the console erased, whom it finds by no read and HR keeps no record of: a sentence then names
 * them in its own language, by `nameIn`.
 */
export async function nameOfPerson(
  ctx: PluginContext,
  id: string,
  record: Person | null = null,
): Promise<string | null> {
  try {
    const person = await ctx.console.people.get(id);
    if (person !== null) {
      return person.name ?? person.login;
    }
    // An answer the console gave itself is written as `console`, which is nobody's id.
    if (record === null && id !== "console") {
      return null;
    }
  } catch {
    // The record's name stands in where the directory cannot be read.
  }
  return record?.name ?? record?.login ?? id;
}

/** The names of several, each as `nameOfPerson` says it. */
async function namesOf(ctx: PluginContext, ids: readonly string[]): Promise<(string | null)[]> {
  const names = [];
  for (const id of ids) {
    names.push(await nameOfPerson(ctx, id));
  }
  return names;
}

/** A name in a sentence of one language: someone erased is named as the console's pages name one. */
const named = (name: string | null, words: ServerWords): string => name ?? words.removedMember;

/** Several names in a sentence, commas between. */
const listed = (names: readonly (string | null)[], words: ServerWords): string =>
  names.map((name) => named(name, words)).join(", ");

/** How many approvals a line takes, and how many it has. */
function countOf(steps: readonly RequestStep[]): { total: number; done: number } {
  let total = 0;
  let done = 0;
  for (const step of steps) {
    const needed = step.mode === "any" ? 1 : Math.max(1, step.deciderIds.length);
    total += needed;
    done += Math.min(needed, step.approvedBy.length);
  }
  return { total, done };
}

interface Figures {
  readonly available: number | null;
  readonly pending: number;
}

/** What the decider reads beside the request: the days before it, and what else waits. */
async function figuresOf(
  ctx: PluginContext,
  request: PluginRecord<LeaveRequest>,
  type: LeaveType | null,
  record: Person | null,
): Promise<Figures> {
  if (type === null || record === null || !(type.key === ANNUAL || type.balance === "own")) {
    return { available: null, pending: 0 };
  }
  const policy = await policyFor(ctx, record);
  const balance = await balanceOf(ctx, record, policy?.data ?? null, type, request.data.from);
  const waiting = await listAll<LeaveRequest>(ctx.records(requests), {
    where: { personId: request.data.personId, type: type.key, state: "requested" },
  });
  const others = waiting.reduce(
    (sum, item) => (item.id === request.id ? sum : sum + item.data.days),
    0,
  );
  return {
    available: roundDays(balance.available + request.data.days),
    pending: roundDays(others),
  };
}

/** A decision raised: its id, and whom the console addressed it to. */
export interface Raised {
  readonly id: string;
  readonly asked: string[];
}

type RestDecision = Awaited<ReturnType<PluginContext["console"]["decisions"]["ask"]>>;

/** Whom the console addressed a decision to: everyone it names, the first decider alone where it names no list. */
function askedOf(decision: RestDecision): string[] {
  const deciders = decision.deciders.map((person) => person.id);
  return deciders.length > 0 ? deciders : [decision.decider.id];
}

/** Whether the console refused because the project is archived (the console's ADR-0193), by its own code. */
export function archivedBoard(error: unknown): boolean {
  return isPluginRefusal(error) && error.code === "project.archived";
}

/** Raises a decision in the words of whoever answers it, trying who may answer it in turn. */
async function raise(
  ctx: PluginContext,
  clock: Clock,
  personId: string,
  deciders: readonly string[],
  compose: (
    words: ServerWords,
    language: string,
  ) => Promise<Parameters<PluginContext["console"]["decisions"]["ask"]>[1]>,
): Promise<Raised> {
  const directory = await directoryOf(ctx);
  const staff = await staffOf(ctx, directory);
  const managers = managersOf(personId, directory);
  const nearest = managers.indexOf(deciders[0] ?? "");
  const above = nearest < 0 ? [] : managers.slice(nearest + 1);
  const others = (ids: readonly string[]) =>
    ids.filter((id) => id !== personId && !deciders.includes(id)).slice(0, DECIDERS_AT_MOST);
  const admins = others(staff.admins);
  const hr = others(staff.hr);
  // Nobody named, the decision goes where the console sends it; else to those named, then on up.
  const tries =
    deciders.length === 0
      ? [[]]
      : [
          deciders,
          ...above.map((id) => [id]),
          ...(admins.length > 0 ? [admins] : []),
          ...(hr.length > 0 ? [hr] : []),
          [],
        ];
  let failure = "";
  for (const ids of tries) {
    const language = await languageFor(ctx, clock, [...ids, personId]);
    const ask = await compose(serverWords(language), language);
    try {
      // The question is a line and the body a text of the board's, made of names and of words
      // written before the console held them to its rule: each is made to fit there.
      const decision = await ctx.console.decisions.ask(boardKey(ctx), {
        ...ask,
        question: asLine(ask.question),
        ...(ask.body === undefined ? {} : { body: asText(ask.body) }),
        ...(ids.length === 0 ? {} : { deciderIds: ids }),
      });
      if (ids !== deciders) {
        await askToMendTheLine(ctx, clock, personId, deciders);
      }
      return { id: decision.id, asked: askedOf(decision) };
    } catch (error) {
      if (error instanceof PluginError) {
        throw error;
      }
      // An archived board refuses whoever is named alike (the console's ADR-0193): nobody further
      // up is tried, and the caller is told in HR's words what stands in the way.
      if (archivedBoard(error)) {
        throw new PluginError("board_archived", serverWords(ctx.language).refused.boardArchived);
      }
      failure = error instanceof Error ? error.message : String(error);
    }
  }
  throw new PluginError(
    "decider_unavailable",
    serverWords(ctx.language).refused.noDecision(failure),
  );
}

/** A task for HR, once a day per person: those a step named cannot be asked. */
async function askToMendTheLine(
  ctx: PluginContext,
  clock: Clock,
  personId: string,
  deciders: readonly string[],
): Promise<void> {
  const words = serverWords(await languageOfHr(ctx, clock));
  const who = named(await nameOfPerson(ctx, personId), words);
  await taskOnce(
    ctx,
    clock,
    `board:${personId}:${clock.today}`,
    words.boardTaskTitle(who),
    words.boardTaskBody(who, listed(await namesOf(ctx, deciders), words)),
  );
}

/**
 * What a person wrote, as literal words on one line of a decision's Markdown: its breaks made
 * spaces and its marks escaped, so that nothing written reads as the plugin's own line, a link or
 * emphasis.
 */
export function literal(text: string): string {
  return text
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[\\`*_[\]<>~]/g, "\\$&");
}

/** Raises the decision of the step a request waits at, for those it waits for. */
export async function askApproval(
  ctx: PluginContext,
  clock: Clock,
  request: PluginRecord<LeaveRequest>,
  deciders: readonly string[],
): Promise<Raised> {
  const data = request.data;
  const [typeRecord, record] = await Promise.all([
    typeByKey(ctx, data.type),
    personRecord(ctx, data.personId),
  ]);
  const type = typeRecord?.data ?? null;
  const requester = await nameOfPerson(ctx, data.personId, record?.data ?? null);
  const figures = await figuresOf(ctx, request, type, record?.data ?? null);
  const { total, done } = countOf(data.steps);
  const before = await namesOf(
    ctx,
    data.steps.flatMap((step) => step.approvedBy.map((entry) => entry.by)),
  );
  const recorder =
    data.requestedBy === data.personId ? "" : await nameOfPerson(ctx, data.requestedBy);
  return raise(ctx, clock, data.personId, deciders, async (words, language) => {
    const who = named(requester, words);
    const recordedBy = named(recorder, words);
    const typeName = type === null ? data.type : nameIn(type.name, language);
    const span = spanOf(data.from, data.to, data.part, words);
    return {
      question: words.leaveRequest(
        who,
        typeName,
        span,
        daysText(data.days, words),
        total > 1 ? `${done + 1}/${total}` : "",
      ),
      body: words.requestBody({
        who: literal(who),
        type: literal(typeName),
        span,
        days: daysText(data.days, words),
        reason: data.reason.length === 0 ? words.noReason : literal(data.reason),
        available: figures.available === null ? "" : daysText(figures.available, words),
        pending: figures.pending > 0 ? daysText(figures.pending, words) : "",
        late: data.late && type !== null ? words.lateNote(words.noticeText(type.notice)) : "",
        recordedBy: literal(recordedBy),
        before: literal(listed(before, words)),
        last: done + 1 >= total,
      }),
      options: [
        { label: words.approve, key: OPTION_KEYS.approve },
        { label: words.reject, key: OPTION_KEYS.reject },
      ],
      about: { collection: requests.name, id: request.id },
    };
  });
}

/** Raises the decision on cancelling approved leave, for whoever approved it. */
export async function askCancellation(
  ctx: PluginContext,
  clock: Clock,
  request: PluginRecord<LeaveRequest>,
  who: string,
  reason: string,
): Promise<Raised> {
  const data = request.data;
  const typeRecord = await typeByKey(ctx, data.type);
  // Whoever approved it first; leave nobody had to approve goes to the person's manager.
  const directory = await directoryOf(ctx);
  const deciders = cancelDecidersFor(
    data.steps,
    standingOf(data.personId, directory),
    await staffOf(ctx, directory),
  );
  return raise(ctx, clock, data.personId, deciders, async (words, language) => {
    const typeName = typeRecord === null ? data.type : nameIn(typeRecord.data.name, language);
    const span = spanOf(data.from, data.to, data.part, words);
    return {
      question: words.cancelRequest(who, typeName, span),
      body: words.cancelBody({
        who: literal(who),
        type: literal(typeName),
        span,
        reason: reason.length === 0 ? words.noReason : literal(reason),
      }),
      options: [
        { label: words.cancelApprove, key: OPTION_KEYS.approve },
        { label: words.cancelReject, key: OPTION_KEYS.reject },
      ],
      about: { collection: requests.name, id: request.id },
    };
  });
}
