// What time brings, once a day: the tasks left as chores since the last run (the line to mend
// that a request left, since a call for a person writes no task on the board, and any task the
// board refused); the requests an answer or a call left half done, finished as the hook would
// have; the credits the policies owe by today, the expiries and the carry-overs; leave
// turned off for people past the day they left, and for people deactivated in the console whose
// event the hooks missed; what names a member erased whose event the hook missed, removed; tasks
// for HR where a person must act (days about to expire, a period to
// grant by hand, a leaver to settle); and next year's holidays where a calendar is set. Every
// write is idempotent by a ref or a mark, so a run repeated on the same day changes nothing more.
import type { JobDefinition, PluginContext, PluginRecord } from "@skillcdn/console/plugin";
import { ANNUAL, type LeaveRequest, type Person, type Policy } from "../../shared/contracts.js";
import { addDays, dayIn, daysBetween, monthOf, yearOf } from "../../shared/days.js";
import { people, requests } from "../collections.js";
import { configOf } from "../config.js";
import {
  allTypes,
  balancedTypes,
  type Clock,
  clockOf,
  languageOfHr,
  listAll,
  policyFor,
  type RestPerson,
} from "../store.js";
import { daysText, serverWords } from "../words.js";
import { settle } from "./balance.js";
import { writeHolidays } from "./commands.js";
import { ledgerOf, syncPerson } from "./engine.js";
import { builtInHolidays } from "./holidays.js";
import { forgetErased, readAnswer, settleAnswer, takeDays } from "./hooks.js";
import { mark, marked, nameOf, taskOnce, turnOffLeaver, writeChores } from "./leavers.js";
import { periodOf } from "./rules.js";

/**
 * Days within which a reminder's day is still acted on, so that a job that missed a day catches
 * up, and for which approved leave that is over is still looked at for its days.
 */
const CATCH_UP_DAYS = 6;

/**
 * How long what was answered or approved is left alone. The console delivers an answer to the
 * hook within minutes, its tries again among them, and a command is between its writes for less
 * than a second; a job and a hook of one plugin may run at once, and two that go on to a next
 * step at once would each raise its decision. So the job finishes what has stood for this long,
 * and leaves the rest to its next run.
 */
const LEFT_ALONE_MS = 60 * 60 * 1000;

interface ReminderRow {
  readonly who: string;
  readonly days: string;
}

export interface DailyOutcome {
  people: number;
  /** The requests finished that an answer or a call left half done. */
  finished: number;
  written: number;
  turnedOff: number;
  /** The members erased whose event the hook missed, forgotten here. */
  forgotten: number;
  tasks: number;
  holidays: number;
  skipped: string[];
}

export async function runDaily(ctx: PluginContext): Promise<DailyOutcome> {
  const clock = await clockOf(ctx);
  const config = await configOf(ctx);
  const words = serverWords(await languageOfHr(ctx, clock));
  const outcome: DailyOutcome = {
    people: 0,
    finished: 0,
    written: 0,
    turnedOff: 0,
    forgotten: 0,
    tasks: 0,
    holidays: 0,
    skipped: [],
  };
  let directoryMap = new Map<string, RestPerson>();
  try {
    directoryMap = new Map((await ctx.console.people.list()).map((person) => [person.id, person]));
  } catch (error) {
    ctx.log.warn("the directory could not be read; leavers are not detected", {
      error: error instanceof Error ? error.message : String(error),
    });
  }
  // Before anyone is counted: whoever was erased is no one to write leave for.
  outcome.forgotten = await forgetErased(ctx, directoryMap);
  // The chores first: a task the board refuses in this run is asked of it again at the next,
  // and not a second time in this one.
  outcome.tasks += await writeChores(ctx, clock);
  // Before the people: the days taken here count in what is written and reminded of below.
  outcome.finished = await finishHalfDone(ctx, clock);
  const task = async (key: string, title: string, body: string) => {
    if (await taskOnce(ctx, clock, key, title, body)) {
      outcome.tasks += 1;
    }
  };
  const types = balancedTypes(await allTypes(ctx)).map((type) => type.data);
  const enrolled = await listAll<Person>(ctx.records(people), { where: { leave: true } });
  const reminders = new Map<string, { on: string; daysBefore: number; rows: ReminderRow[] }>();
  const manual = new Map<string, string[]>();
  for (const record of enrolled) {
    outcome.people += 1;
    const known = directoryMap.get(record.data.personId);
    const who = nameOf(record.data, known);
    if (known !== undefined && known.status === "deactivated") {
      // The hook heard it as it happened, unless the plugin was enabled after, or the event was
      // missed; the mark keeps the task from being written twice.
      const leftOn =
        known.deactivatedAt === null
          ? clock.today
          : dayIn(new Date(known.deactivatedAt), clock.timeZone);
      if (await turnOffLeaver(ctx, record, leftOn, clock, words, who)) {
        outcome.tasks += 1;
      }
      outcome.turnedOff += 1;
      continue;
    }
    if (record.data.leftOn !== null && record.data.leftOn < clock.today) {
      await ctx.records(people).update(record.id, { leave: false });
      outcome.turnedOff += 1;
      continue;
    }
    const policy = await policyFor(ctx, record.data);
    if (policy === null || record.data.hiredOn === null) {
      outcome.skipped.push(record.data.login);
      continue;
    }
    const synced = await syncPerson(ctx, record.data, policy.data, types, clock.today, "console");
    outcome.written += synced.written;
    collectManual(policy.data, record.data, clock.today, manual, who);
    await collectReminders(ctx, policy.data, record.data, clock.today, reminders, who, words);
  }
  for (const [key, reminder] of reminders) {
    await task(
      `reminder:${key}`,
      words.expiryTaskTitle(reminder.on),
      // How long is left as the task is written, which is less than the reminder's own days
      // where a run was missed.
      words.expiryTaskBody(reminder.on, reminder.rows, daysBetween(clock.today, reminder.on)),
    );
  }
  for (const [periodStart, rows] of manual) {
    await task(
      `manual:${periodStart}`,
      words.manualTaskTitle(periodStart),
      words.manualTaskBody(periodStart, rows),
    );
  }
  if (config.holidayCalendar !== "none") {
    const year = yearOf(clock.today);
    const years = monthOf(clock.today) >= 10 ? [year, year + 1] : [year];
    for (const candidate of years) {
      const key = `holidays:${config.holidayCalendar}:${candidate}`;
      if (
        (await marked(ctx, key)) ||
        builtInHolidays(config.holidayCalendar, candidate) === undefined
      ) {
        continue;
      }
      try {
        outcome.holidays += await writeHolidays(ctx, config.holidayCalendar, candidate);
        await mark(ctx, key, clock, `${config.holidayCalendar} ${candidate}`);
      } catch (error) {
        ctx.log.warn("the holidays could not be written", {
          year: candidate,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }
  }
  await mark(ctx, `daily:${clock.today}`, clock, JSON.stringify(outcome));
  ctx.log.info("daily leave run", { ...outcome, skipped: outcome.skipped.length });
  return outcome;
}

/**
 * The requests an answer or a call left half done, finished as the hook would have, each once.
 *
 * A request that waits, for its approval or its cancellation, though its decision was answered:
 * the console tells an enabled plugin of what happens from then on, so an answer given while the
 * plugin was disabled is never delivered, and an answer whose delivery failed six times is passed
 * over. The decision is read, and its answer settled as the hook settles one.
 *
 * Approved leave that took no days, the store not answering between the two writes until nothing
 * tried again, of the hook or of `request` as it wrote leave that asks nobody: looked for among
 * the leave still to come or over within the catch-up days, so that the listing stays the size of
 * the leave ahead and not of every year's. Leave approved longer after its last day is not
 * looked at.
 *
 * Each request by itself: one the console or the store refuses is said in the log and tried at
 * the next run, and the run goes on. Answers how many were finished.
 */
async function finishHalfDone(ctx: PluginContext, clock: Clock): Promise<number> {
  let finished = 0;
  const stood = (since: string | null): boolean =>
    since === null || !(clock.now.getTime() - Date.parse(since) < LEFT_ALONE_MS);
  const each = async (
    record: PluginRecord<LeaveRequest>,
    finish: () => Promise<boolean>,
  ): Promise<void> => {
    try {
      if (await finish()) {
        finished += 1;
      }
    } catch (error) {
      ctx.log.warn("a request could not be finished", {
        requestId: record.id,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  };
  for (const state of ["requested", "cancelling"] as const) {
    const waiting = await listAll<LeaveRequest>(ctx.records(requests), { where: { state } });
    for (const record of waiting) {
      const decisionId =
        state === "requested" ? record.data.decisionId : record.data.cancelDecisionId;
      if (decisionId === null) {
        continue;
      }
      await each(record, async () => {
        const decision = await ctx.console.decisions.get(decisionId);
        const given = decision?.answer ?? null;
        if (given === null || !stood(given.at)) {
          return false;
        }
        const answer = readAnswer({ data: null, at: given.at }, decision);
        return answer !== null && (await settleAnswer(ctx, clock, record, decisionId, answer));
      });
    }
  }
  const approved = await listAll<LeaveRequest>(ctx.records(requests), {
    where: { state: "approved", to: { gte: addDays(clock.today, -CATCH_UP_DAYS) } },
  });
  for (const record of approved) {
    if (!stood(record.data.decidedAt)) {
      continue;
    }
    // Whoever the line of the days would have named: the decider, else whoever wrote leave that
    // asked nobody, else the console for an answer that named nobody.
    const by =
      record.data.decidedBy ??
      (record.data.decisionId === null ? record.data.requestedBy : "console");
    await each(record, () => takeDays(ctx, record, by));
  }
  return finished;
}

function collectManual(
  policy: Policy,
  record: Person,
  today: string,
  manual: Map<string, string[]>,
  who: string,
): void {
  if (policy.accrual !== "manual" || record.hiredOn === null) {
    return;
  }
  const period = periodOf(policy, record.hiredOn, today);
  if (daysBetween(period.start, today) > CATCH_UP_DAYS) {
    return;
  }
  const rows = manual.get(period.start) ?? [];
  rows.push(`${who} (${record.login})`);
  manual.set(period.start, rows);
}

async function collectReminders(
  ctx: PluginContext,
  policy: Policy,
  record: Person,
  today: string,
  reminders: Map<string, { on: string; daysBefore: number; rows: ReminderRow[] }>,
  who: string,
  words: ReturnType<typeof serverWords>,
): Promise<void> {
  if (policy.reminderDays.length === 0) {
    return;
  }
  const { lines, pending } = await ledgerOf(ctx, record.personId, ANNUAL);
  const settlement = settle(lines, pending);
  const byExpiry = new Map<string, number>();
  for (const bucket of settlement.buckets) {
    if (bucket.remaining > 0 && bucket.expiresOn !== null && bucket.expiresOn >= today) {
      byExpiry.set(bucket.expiresOn, (byExpiry.get(bucket.expiresOn) ?? 0) + bucket.remaining);
    }
  }
  for (const [expiresOn, remaining] of byExpiry) {
    for (const daysBefore of policy.reminderDays) {
      const due = addDays(expiresOn, -daysBefore);
      const late = daysBetween(due, today);
      if (late < 0 || late > CATCH_UP_DAYS) {
        continue;
      }
      const key = `${expiresOn}:${daysBefore}`;
      const group = reminders.get(key) ?? { on: expiresOn, daysBefore, rows: [] };
      group.rows.push({ who: `${who} (${record.login})`, days: daysText(remaining, words) });
      reminders.set(key, group);
    }
  }
}

export const daily: JobDefinition = {
  about:
    "Writes what the policies owe, finishes requests whose answer went unheard, turns leave off for leavers, reminds HR of expiring days and periods to grant by hand, and writes next year's holidays.",
  every: "P1D",
  at: "03:00",
  async run(ctx) {
    await runDaily(ctx);
  },
};

export const jobs = { daily };
