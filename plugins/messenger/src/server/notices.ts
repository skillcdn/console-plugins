// What the console told a member of, sent on to them in a messenger (ADR-0017). The console decides who
// is told of what happens on the board and keeps the record (the console's ADR-0157): a task given to them,
// ready to begin, up for their verdict or back from review with its verdict (the console's ADR-0215),
// moved, changed, commented or put away, a run of theirs it ended for silence (the console's ADR-0299), a
// decision waiting for them or one of theirs answered, an agent account that reports to them
// standing otherwise. With each of its events it hands this plugin whom it told and under which
// kind, and the messenger sends that on, to nobody else and of nothing more: never to someone the
// console woke itself, an agent account, and not what a member turned off here, which is what the
// messenger lets them choose, of what the console tells them, on a page of its own and with the
// command `notify`. A message says what happened first, in a few words, then the thing, its name
// the link to it on the console, then who did it; a day's message says each thing once, with
// everything that happened to it, what waits on the person first. In a direct message, in the
// workspace the project is told in where they have an account there, else the default, else
// another they have one in (ADR-0014); at Discord where they have no account in Slack, or chose
// it over Slack: in one of the two and never in both (ADR-0035). At once, or in one message a day
// at a time of the workspace's zone. An agent account that goes unheard, or that its usage limit
// stops, is told once it lasted and once it is back, where the console says it each time it
// changes.
import {
  arg,
  defineCommand,
  defineQuery,
  type HookHandler,
  type JobDefinition,
  type PluginContext,
  PluginError,
  type PluginHookEvent,
  type PluginRecord,
  satisfiesRange,
  z,
} from "@skillcdn/console/plugin";
import {
  ADMINISTRATORS_KIND,
  CADENCES,
  FOLLOWED,
  type Language,
  languageOf,
  MESSENGERS,
  type Messenger,
  NOTICE_CHOICES,
  NOTICE_KINDS,
  type NoticeChoice,
  type NoticeKind,
  type NoticesView,
  type ProjectNoticesView,
} from "../shared/contracts.js";
import { administers, MEMBER, ROLE } from "./access.js";
import { OPTION_ID } from "./answers.js";
import {
  asked,
  channelId,
  type HappenedData,
  type LimitData,
  limits,
  type PreferenceData,
  preferences,
  type SilenceData,
  silences,
  slackTs,
  TOLD_AT_MOST,
  type WaitingData,
  waiting,
} from "./collections.js";
import {
  changesOf,
  commentOf,
  DESCRIPTION,
  type Detail,
  detailBlocks,
  excerptOf,
  idsNamed,
  type Members,
  type Named,
  namedMarkup,
  noteOf,
  SAID,
  summaryOf,
  unheardHoursOf,
} from "./details.js";
import { DiscordError } from "./discord/api.js";
import {
  accountOf,
  askedAtDiscord,
  type Direct,
  discordSends,
  drawAgain,
  sendDirect,
} from "./discord/direct.js";
import { fits } from "./discord/message.js";
import { discordAsked } from "./discord/records.js";
import { accountsBeside, type DiscordLinkRecord } from "./discord/store.js";
import {
  HR,
  HR_VERSIONS,
  hrGranted,
  hrOf,
  LEAVE_OUTCOMES,
  type LeaveOutcome,
  MY_LEAVE,
  refusalCode,
} from "./integrations/hr/contract.js";
import { languageOfPerson } from "./people.js";
import {
  type FileRef,
  notShown,
  type PictureBox,
  type Pictures,
  pictureBox,
  picturesOf,
  type Share,
  type Shown,
  sendPictures,
  shownAmong,
  showPictures,
  toFollow,
  WHOSE,
} from "./pictures.js";
import { bot, isUnanswered, SlackError, slack, textOf } from "./slack/api.js";
import {
  type Block,
  clean,
  context,
  fallback,
  link,
  plain,
  safe,
  section,
} from "./slack/blocks.js";
import { markupOf } from "./slack/markdown.js";
import {
  accountIn,
  type ConnectionRecord,
  connectionsOf,
  defaultOf,
  deliver,
  deliveryOf,
  type LinkRecord,
  linksOf,
  linksOfPerson,
} from "./store.js";
import { serverWords } from "./words.js";

/** The press of a message's button that turns its kind off. */
export const NOTICE_OFF = "notice-off";
/** The press of a decision's option in its message: the prefix, the option's place after it. */
export const DECIDE = "decide-";
/** The press that opens the form of an answer in one's own words; its value the decision's id. */
export const ANSWER_OWN = "answer-own";
/**
 * A decision's question, an option's label and its options as the console holds them at most
 * (its `MAX_QUESTION_LENGTH`, `MAX_OPTION_LABEL_LENGTH`, `MAX_OPTIONS`); a button's words as
 * Slack does.
 */
const QUESTION_AT_MOST = 500;
const LABEL_AT_MOST = 120;
const OPTIONS_AT_MOST = 10;
const BUTTON_AT_MOST = 75;
/**
 * A decision's body as the console holds it at most (its `MAX_BODY_LENGTH`), and what of it a
 * message says: Slack's bound of a section, less room for the mark of a body cut short.
 */
const BODY_READ_AT_MOST = 20_000;
const BODY_AT_MOST = 2900;
/** What Slack answers a message whose blocks it will not take, a copy it does not show among them. */
const REFUSED_BLOCKS = new Set(["invalid_blocks", "invalid_blocks_format"]);
/**
 * How long a message that shows a copy waits before Slack is asked again, each time it refuses it:
 * Slack reads a copy for a moment after it is put in the workspace and refuses a message that
 * shows it until then, so the pictures follow the message only where seven seconds were not
 * enough (ADR-0029).
 */
const SHOWN_WAITS_MS = [1000, 2000, 4000] as const;

/** The things of a day's message, at most; the rest said as a count. */
const DAY_THINGS_AT_MOST = 20;
/** What a comment's excerpt or a decision's question is held to. */
const EXCERPT_AT_MOST = 200;
/** A thing's comments quoted in a day's message, the last ones, and what each is held to there. */
const DAY_QUOTES = { count: 2, each: 140 } as const;
/** The end of a run, which the console tells its member of where it ended the run itself. */
const RUN_ENDED = "run.ended";
/** The states a thing's moves are written out to; a longer way is its first and its last. */
const STATES_AT_MOST = 4;
/** The state a task waits in for a person's look at what was done. */
const IN_REVIEW = "in_review";
/** Where a task passed in review goes, and where one sent back to work on does. */
const DONE = "done";
const AT_WORK = new Set(["ready", "in_progress"]);
/**
 * How an agent account stands whose runner the console does not hear from, and one it does; and
 * why the console ended a run it had not heard from, its event's `reason`.
 */
const UNHEARD = "unheard";
const RUNNING = "running";
/** The state a task waits in to be taken, and what told of a task since says that it is so no more. */
const READY = "ready";
const MOVES_ON: ReadonlySet<NoticeKind> = new Set(["moved", "review", "archived"]);
/**
 * How long an agent account goes unheard before its manager is told, counted from the console
 * saying so, and how long it is heard from again before that is told: a machine that wakes for
 * a few minutes in its sleep, or is off the network as long, tells nobody anything. The words
 * say the first (`agentStates.unheard`).
 */
const UNHEARD_AFTER_MS = 30 * 60_000;
const BACK_AFTER_MS = 10 * 60_000;
/**
 * An agent account its product's usage limit stopped: the console says it failed, with this word
 * for why and, where the product named one, the moment the limit resets. A manager is told it in
 * words of its own, as how the account stands.
 */
const FAILED = "failed";
const USAGE_LIMIT = "usage_limit";
/**
 * How much later than its manager was told a limit must reset to be told again: the next window
 * of an allowance, hours on, and not a moment the product names a little otherwise each time.
 */
const RESET_MOVED_MS = 30 * 60_000;
/** The longest name of a window the console gives (the console's ADR-0232); a longer one is no name. */
const WINDOW_AT_MOST = 40;
/**
 * An agent account whose sign-in to its product ends within days, as its runner said (the
 * console's ADR-0261): told under the account's kind, with the day it ends.
 */
const SIGN_IN_ENDING = "sign_in_ending";

type PreferenceRecord = PluginRecord<PreferenceData>;

/**
 * What someone who never chose stands on: everything the console tells them is sent on, as it
 * happens, in Slack where they have an account in both messengers. What they are told at all is
 * the console's to say, and for a person who chose nothing there it is their agent accounts, the
 * decisions addressed to them and the tasks up for their verdict, with the verdict on their own
 * (the console's ADR-0215).
 */
export function defaultPreference(personId: string): PreferenceData {
  return { personId, off: [], cadence: "now", at: "09:00", sentOn: null, to: null };
}

/**
 * The kinds a record of before data version 4 kept on for whoever never chose, by the names the
 * console gives them now: one of these a member had off, they turned off themselves.
 */
const ON_BEFORE: Readonly<Record<string, NoticeKind>> = {
  assigned: "assigned",
  moved: "moved",
  commented: "commented",
  decisions: "decision",
  agents: "agent",
};

/**
 * What a record keeps off, whichever shape it has. One of data version 4 says it. One of before
 * kept every kind on or off, the ones nobody had chosen among them, so that only a kind that was
 * on unless turned off is read as a choice: the rest follows the console, as for everyone.
 */
export function offOf(data: unknown): NoticeChoice[] {
  const record = (data ?? {}) as { readonly off?: unknown; readonly kinds?: unknown };
  if (Array.isArray(record.off)) {
    return NOTICE_CHOICES.filter((choice) => (record.off as unknown[]).includes(choice));
  }
  const kinds = (record.kinds ?? {}) as Readonly<Record<string, unknown>>;
  return Object.entries(ON_BEFORE)
    .filter(([before]) => kinds[before] === false)
    .map(([, kind]) => kind);
}

async function preferenceOf(
  ctx: PluginContext,
  personId: string,
): Promise<PreferenceRecord | null> {
  const page = await ctx.records(preferences).list({ where: { personId }, limit: 1 });
  return page.items[0] ?? null;
}

/** What a person chose, or the defaults: a record of any data version read as one of this. */
async function choiceOf(ctx: PluginContext, personId: string): Promise<PreferenceData> {
  const found = await preferenceOf(ctx, personId);
  return found === null
    ? defaultPreference(personId)
    : { ...defaultPreference(personId), ...found.data, off: offOf(found.data) };
}

/** Writes what a person chose, making their record where there is none. */
async function saveChoice(
  ctx: PluginContext,
  personId: string,
  patch: Partial<PreferenceData>,
): Promise<PreferenceData> {
  const found = await preferenceOf(ctx, personId);
  if (found === null) {
    return (
      await ctx
        .records(preferences)
        .create({ ...defaultPreference(personId), ...patch }, { owner: personId })
    ).data;
  }
  // What is kept off is written each time: a record of before data version 4 has none, and is
  // brought to this shape by the write.
  return (await ctx.records(preferences).update(found.id, { off: offOf(found.data), ...patch }))
    .data;
}

/** The day and the time of day of a moment in a time zone, as `YYYY-MM-DD` and `HH:MM`. */
export function clockIn(
  now: Date,
  timeZone: string,
): { readonly day: string; readonly time: string } {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(now);
  } catch {
    return clockIn(now, "UTC");
  }
  const part = (type: string) => parts.find((found) => found.type === type)?.value ?? "00";
  return {
    day: `${part("year")}-${part("month")}-${part("day")}`,
    time: `${part("hour")}:${part("minute")}`,
  };
}

/** The person a command or a query is about: the caller, as themselves or through their agent. */
function ownPerson(ctx: PluginContext): string {
  if (ctx.caller.kind === "person") {
    return ctx.caller.person.id;
  }
  throw new PluginError("no_person", serverWords(ctx.language).refused.noPerson);
}

/** Refuses a caller who holds neither role; the console refuses first, this is the second line. */
function requireMember(ctx: PluginContext): void {
  if (ctx.caller.kind === "console") {
    throw new PluginError("no_person", serverWords(ctx.language).refused.noPerson);
  }
  if (
    ctx.caller.kind === "person" &&
    ctx.caller.roles.some((role) => role === MEMBER || role === ROLE)
  ) {
    return;
  }
  if (ctx.caller.kind === "plugin" && ctx.caller.roles.includes(MEMBER)) {
    return;
  }
  throw new PluginError("forbidden", serverWords(ctx.language).refused.noRole);
}

/** The workspaces a person has an account in, by id. */
async function accountsOf(ctx: PluginContext, personId: string): Promise<Map<string, LinkRecord>> {
  return new Map((await linksOfPerson(ctx, personId)).map((link) => [link.data.teamId, link]));
}

/**
 * Where a person is told of something in a project: the project's workspace where they have an
 * account there, else the default, else another they have one in; none where they have none.
 */
function whereTold(
  connected: readonly ConnectionRecord[],
  accounts: ReadonlyMap<string, LinkRecord>,
  projectId: string | null,
): LinkRecord | null {
  const named =
    projectId === null
      ? undefined
      : connected.find((connection) => connection.data.projects.includes(projectId));
  const order = [named, defaultOf(connected), ...connected].filter(
    (connection): connection is ConnectionRecord => connection !== undefined && connection !== null,
  );
  for (const connection of order) {
    const account = accounts.get(connection.data.teamId);
    if (account !== undefined) {
      return account;
    }
  }
  return null;
}

/** Where a message can be sent at all: the workspaces the app is in, and whether Discord takes one. */
interface Reach {
  readonly connected: readonly ConnectionRecord[];
  readonly discord: boolean;
}

async function reachOf(ctx: PluginContext): Promise<Reach> {
  return { connected: await connectionsOf(ctx), discord: await discordSends(ctx) };
}

const reachesNobody = (reach: Reach): boolean => reach.connected.length === 0 && !reach.discord;

/** One person's accounts a message can go to, and the messenger it goes to first. */
interface Way {
  readonly slack: LinkRecord | null;
  readonly discord: DiscordLinkRecord | null;
  readonly first: Messenger | null;
}

/**
 * How a person is told of something: in Slack where they have an account in both messengers and
 * said nothing else, at Discord where they chose it, and in the one they have where it is one.
 */
async function messengersOf(
  ctx: PluginContext,
  reach: Reach,
  personId: string,
  to: Messenger | null | undefined,
  projectId: string | null,
): Promise<Way> {
  const slack = whereTold(reach.connected, await accountsOf(ctx, personId), projectId);
  const discord = reach.discord ? await accountOf(ctx, personId) : null;
  const first =
    discord !== null && (slack === null || to === "discord")
      ? "discord"
      : slack === null
        ? null
        : "slack";
  return { slack, discord, first };
}

/** A messenger by its own name, which is the same in every language. */
const PLACES: Readonly<Record<Messenger, string>> = { slack: "Slack", discord: "Discord" };

/** The workspace a project is told in: the one it is named for, else the default. */
export function projectTeam(
  connected: readonly ConnectionRecord[],
  projectId: string,
): ConnectionRecord | null {
  return (
    connected.find((connection) => connection.data.projects.includes(projectId)) ??
    defaultOf(connected)
  );
}

/**
 * What the console tells the caller of at all, read in their own call (the console's ADR-0165): a
 * kind off there is sent by nobody, whatever is chosen here. Null where the console does not say,
 * and then the choice is shown as it stands.
 */
async function toldByConsole(ctx: PluginContext): Promise<NoticesView["console"]> {
  try {
    const settings = await ctx.console.notifications.settings();
    return {
      kinds: Object.fromEntries(
        NOTICE_KINDS.map((kind) => [kind, settings.kinds[kind] !== false]),
      ) as Record<NoticeKind, boolean>,
      projectsOff: settings.projectsOff.map(({ key, name }) => ({ key, name })),
      ownAgents: settings.ownAgents,
    };
  } catch (error) {
    ctx.log.warn("the console did not say what it tells of", {
      code: refusalCode(error),
    });
    return null;
  }
}

/** What a person's choice comes to, as the page and their agent read it. */
async function noticesView(ctx: PluginContext, personId: string): Promise<NoticesView> {
  const found = await preferenceOf(ctx, personId);
  const choice = await choiceOf(ctx, personId);
  const workspace = await ctx.console.workspace();
  const reach = await reachOf(ctx);
  const { connected } = reach;
  const accounts = await accountsOf(ctx, personId);
  const way = await messengersOf(ctx, reach, personId, choice.to, null);
  const waitingCount = await ctx.records(waiting).aggregate({ where: { personId }, count: true });
  const person = await ctx.console.people.get(personId).catch(() => null);
  return {
    kinds: Object.fromEntries(
      NOTICE_CHOICES.map((choiceName) => [choiceName, !choice.off.includes(choiceName)]),
    ) as Record<NoticeChoice, boolean>,
    cadence: choice.cadence,
    at: choice.at,
    chosen: found !== null,
    console: await toldByConsole(ctx),
    agentAccount: person?.kind === "agent",
    administrator: administers(ctx),
    timeZone: workspace.timeZone,
    accounts: connected
      .filter((connection) => accounts.has(connection.data.teamId))
      .map((connection) => ({
        teamId: connection.data.teamId,
        teamName: connection.data.teamName,
      })),
    discordOn: reach.discord,
    discord: way.discord === null ? null : { name: way.discord.data.name },
    to: way.first,
    waiting: waitingCount[0]?.count ?? 0,
  };
}

const choiceList = (about: string) =>
  arg.list(arg.enum(NOTICE_CHOICES), { about, optional: true, max: NOTICE_CHOICES.length });

export const notify = defineCommand({
  about: "Chooses what the console tells you reaches you in a messenger too, where and when.",
  args: {
    on: choiceList("what to send on: a kind of the console's, or followed"),
    off: choiceList("what not to send on, of what the console tells you"),
    to: arg.enum(MESSENGERS, {
      about: "where, of the messengers you have an account in; Slack where you have both",
      optional: true,
    }),
    cadence: arg.enum(CADENCES, {
      about: "now, each as it happens, or daily, in one message a day",
      optional: true,
    }),
    at: arg.text({
      about: "the time of the day's message, HH:MM in the workspace's time zone",
      optional: true,
      max: 5,
    }),
    reset: arg.boolean({ about: "go back to the defaults", optional: true }),
  },
  roles: [MEMBER],
  async run(ctx, args) {
    requireMember(ctx);
    const words = serverWords(ctx.language);
    const personId = ownPerson(ctx);
    if (args.at !== undefined && !/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(args.at)) {
      throw new PluginError("at", words.refused.noticeAt);
    }
    const on = new Set(args.on ?? []);
    const off = new Set(args.off ?? []);
    const both = [...on].filter((choice) => off.has(choice));
    if (both.length > 0) {
      throw new PluginError("both", words.refused.noticeBoth(both.join(", ")));
    }
    const before =
      args.reset === true ? defaultPreference(personId) : await choiceOf(ctx, personId);
    const kept = new Set<string>(before.off);
    for (const choice of on) {
      kept.delete(choice);
    }
    for (const choice of off) {
      kept.add(choice);
    }
    const cadence = args.cadence ?? before.cadence;
    const at = args.at ?? before.at;
    // A day's message chosen anew counts from the day due now, so that choosing it sends nothing
    // at once; a time changed later keeps the day sent last, so that no day has two.
    const starts = cadence === "daily" && before.cadence !== "daily";
    const sentOn = starts
      ? dueDay(ctx.now(), (await ctx.console.workspace()).timeZone, at)
      : args.reset === true
        ? null
        : undefined;
    if (args.to !== undefined) {
      // Chosen where nothing could be sent, it would say one thing and do another.
      const way = await messengersOf(ctx, await reachOf(ctx), personId, args.to, null);
      if (way[args.to] === null) {
        throw new PluginError("no_account", words.refused.noticeTo(PLACES[args.to]));
      }
    }
    const saved = await saveChoice(ctx, personId, {
      off: NOTICE_CHOICES.filter((choice) => kept.has(choice)),
      to: args.to ?? before.to ?? null,
      cadence,
      at,
      ...(sentOn === undefined ? {} : { sentOn }),
    });
    const out = offOf(saved);
    const view = await noticesView(ctx, personId);
    const told = view.console?.kinds;
    const offThere = told === undefined ? [] : NOTICE_KINDS.filter((kind) => !told[kind]);
    const inVain = offThere.filter((kind) => on.has(kind));
    return {
      text: [
        words.said.notices(
          out.map((choice) => words.notice.kinds[choice]).join(", ") || words.notice.nothing,
          saved.cadence === "daily" ? words.notice.daily(saved.at) : words.notice.now,
          view.to === null ? null : PLACES[view.to],
        ),
        // Said where it was asked for in vain: to an agent account nothing is sent at all.
        view.agentAccount
          ? words.said.noticesAgent
          : inVain.length > 0
            ? words.said.noticesOff(inVain.map((kind) => words.notice.kinds[kind]).join(", "))
            : null,
      ]
        .filter((line) => line !== null)
        .join("\n"),
      data: view,
    };
  },
});

export const notices = defineQuery({
  about: "What the console tells you that reaches you in a messenger too, where and when.",
  roles: [MEMBER],
  async run(ctx): Promise<NoticesView> {
    requireMember(ctx);
    return noticesView(ctx, ownPerson(ctx));
  },
});

export const projectNotices = defineQuery({
  about: "The Slack workspace a project is told in.",
  // `project` is a flag the command keeps for itself.
  args: { key: arg.project({ about: "the project, by key", positional: true }) },
  roles: [MEMBER],
  async run(ctx, args): Promise<ProjectNoticesView> {
    requireMember(ctx);
    // The caller's own: refused to the console itself, as every read of a member's is.
    ownPerson(ctx);
    const connected = await connectionsOf(ctx);
    const team = projectTeam(connected, args.key.id);
    return {
      project: { id: args.key.id, key: args.key.key, name: args.key.name },
      workspace:
        team === null
          ? null
          : {
              teamId: team.data.teamId,
              teamName: team.data.teamName,
              default: !team.data.projects.includes(args.key.id),
            },
    };
  },
});

/** A person the console's events name. */
interface Who {
  readonly id: string;
  readonly login?: string | undefined;
  readonly name?: string | null | undefined;
}

/** The console's id of who did it, kept beside their name; none where it names nobody. */
function actorIdOf(person: Who | null | undefined): Pick<Happened, "actorId"> {
  const id = person?.id;
  return typeof id === "string" && id.length > 0 && id.length <= 64 ? { actorId: id } : {};
}

/** Who did it, by name; none where the console names nobody, as for a run it gave up on itself. */
function nameOf(person: Who | null | undefined): string | null {
  if (person === null || person === undefined) {
    return null;
  }
  const name = person.name?.trim();
  return clean(name !== undefined && name.length > 0 ? name : (person.login ?? person.id), 200);
}

/** What happened to one thing, in parts no language is in, as the collection `waiting` keeps it. */
export type Happened = HappenedData;

/** One member the console told of an event, as it hands them over (`data.told`). */
interface Told {
  readonly personId: string;
  readonly kind: NoticeKind;
  /** The console told them itself, by a wake of its agent account: sent on to nobody. */
  readonly woken: boolean;
  /** They are told because they turned the task's notifications on themselves. */
  readonly followed: boolean;
}

const toldEntry = z.object({
  personId: z.string().min(1).max(64),
  kind: z.string().min(1).max(40),
  woken: z.boolean(),
  followed: z.boolean().optional(),
});

/** What a plugin has to say to members, as the console tells of it, and how who is in is checked. */
const PLUGIN_NOTIFIED = "console:plugin.notified";
const DIRECTORY_CHANGED = "console:workspace.directory_changed";

/**
 * What an event is sent on as to someone the console told of it under a kind the messenger has no
 * words for, one a later console tells under: what happened, where that is true of the event
 * whoever reads it. A task changed, moved, commented or put away is; one given to its reader, a
 * decision that waits for them and an agent account of theirs say what the reader is to the
 * thing, which an unknown kind does not, so those are sent on to nobody.
 */
const TOLD_AS: Readonly<Record<string, NoticeKind>> = {
  "console:task.updated": "changed",
  "console:task.moved": "moved",
  "console:task.commented": "commented",
  "console:task.archived": "archived",
  [PLUGIN_NOTIFIED]: "plugin",
  [DIRECTORY_CHANGED]: "workspace",
};

/**
 * Whom the console told of an event, read as data from elsewhere: a list, each entry held to its
 * shape and to a kind the messenger has words for, or to what the event itself says where a
 * later console tells under a kind of its own (`TOLD_AS`), a hundred at most, and nobody where
 * the event carries none, which is what a console that hands the plugin no list comes to. The
 * list is the most there is to send on: nobody is told that it does not name.
 */
export function toldOf(event: PluginHookEvent): Told[] {
  const raw = ((event.data ?? {}) as { readonly told?: unknown }).told;
  if (!Array.isArray(raw)) {
    return [];
  }
  const found: Told[] = [];
  for (const entry of raw.slice(0, 1000)) {
    const parsed = toldEntry.safeParse(entry);
    const kind = parsed.success
      ? (NOTICE_KINDS.find((known) => known === parsed.data.kind) ?? TOLD_AS[event.kind])
      : undefined;
    if (!parsed.success || kind === undefined) {
      continue;
    }
    found.push({
      personId: parsed.data.personId,
      kind,
      woken: parsed.data.woken,
      followed: parsed.data.followed === true,
    });
    if (found.length === TOLD_AT_MOST) {
      break;
    }
  }
  return found;
}

/**
 * One thing to tell one member: the kind the console told them under, which is what they turn
 * off; what happened, as it is said; and where it leads on the console.
 */
interface Notice {
  readonly personId: string;
  /** What HR's own thread in Slack asks and says: sent on to whoever is told at Discord alone. */
  readonly ofHr?: true;
  /**
   * A decision that waits, its whole question, its body, its options and its files, asked in a
   * message sent at once, its options pressed there where it has two or more.
   */
  readonly choices?: Choices;
  /**
   * What a message sent at once says of the thing beyond its line, read the first time someone
   * is sent one and once for the event; none where there is nothing more to say or it cannot be
   * read.
   */
  readonly detail?: () => Promise<Detail | null>;
  /** The console's kind of notification: the member's choice, and the message's button. */
  readonly under: NoticeKind;
  /** Whether they are told because they turned the task on themselves, whatever their kinds. */
  readonly followed: boolean;
  /**
   * What happened, by the kind it reads as. The same as `under` but for a decision an agent
   * account raised for whom it reports to, which the console tells under their agent accounts
   * where they have decisions off, and which reads as the decision it is.
   */
  readonly kind: NoticeKind;
  readonly projectId: string | null;
  readonly url: string | null;
  readonly what: Happened;
  /**
   * The thing's name where its words are of a language, a plugin's notice as the plugin wrote it
   * for each: read for the language of whom it is sent to, in place of `what.title`.
   */
  readonly titleIn?: (language: Language) => string;
}

/**
 * A decision that waits, as its message asks it: the whole question, its body in Markdown as its
 * raiser wrote it, the options to press, fewer than two where it has no others the message can
 * name, and the files put on it.
 */
export interface Choices {
  readonly decisionId: string;
  readonly question: string;
  readonly body: string;
  readonly options: readonly { readonly id: string; readonly label: string }[];
  readonly files: readonly FileRef[];
  /** One of HR's, whose buttons in Slack are its own thread's. */
  readonly ofHr: boolean;
}

/** The files a decision carries at most (the console's `MAX_FILES_PER_DECISION`). */
const FILES_AT_MOST = 10;
/** The messages one decision is asked in at once, at most: one for each member it is sent on to. */
const ASKED_AT_MOST = TOLD_AT_MOST;

/** A decision as the console answers it, read for what its message says, answered or not. */
const askedDecision = z.object({
  question: z.string(),
  // The console answers a body with every decision, empty where none was written; one left out is read as none.
  body: z.string().optional(),
  options: z
    .array(
      z.object({
        id: z.string(),
        label: z.string(),
        own: z.literal(true).optional(),
      }),
    )
    .max(OPTIONS_AT_MOST + 1),
  // The console lists a decision's files with it, none where it has none; a list left out is read as none.
  files: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        file: z.object({
          name: z.string(),
          size: z.number().int().min(0),
          contentType: z.string().max(200),
        }),
      }),
    )
    .max(FILES_AT_MOST)
    .optional(),
});

/** The same, read for what its message asks: one that still waits. */
const waitingDecision = askedDecision.extend({ answer: z.null() });

/** A decision's answer as the console answers it: the option chosen, by its id, and who chose it. */
const answerOfDecision = z.object({
  answer: z.object({
    option: z.string(),
    by: z
      .object({
        id: z.string().min(1).max(64),
        login: z.string().max(200).optional(),
        name: z.string().nullable().optional(),
      })
      .nullable()
      .optional(),
  }),
});

/**
 * What an answered decision's answer says: the label of the option its answer names by id, among
 * the decision's own options, where the console keeps an answer in the person's own words too, as
 * one more option marked `own`. None where no option has the id or its label says nothing: an id
 * is never said as if it were the answer.
 */
function answeredLabel(read: unknown): string | null {
  const decision = askedDecision.safeParse(read);
  const answer = answerOfDecision.safeParse(read);
  if (!decision.success || !answer.success) {
    return null;
  }
  const chosen = decision.data.options.find((option) => option.id === answer.data.answer.option);
  const label = chosen === undefined ? "" : clean(chosen.label, LABEL_AT_MOST);
  return label.length === 0 ? null : label;
}

/** Whether a decision's message presses its options: two or more it can name. */
function pressable(choices: Choices): boolean {
  return choices.options.length >= 2;
}

/**
 * A decision that waits, read for its whole question, its body, its options and its files, or
 * none: one answered or gone, and one the messenger may not read.
 * One with fewer than two options to press is asked with its body, and answered on the console.
 */
async function choicesOf(ctx: PluginContext, decisionId: string): Promise<Choices | null> {
  let read: unknown;
  try {
    read = await ctx.console.decisions.get(decisionId);
  } catch (error) {
    ctx.log.warn("a decision was not read for its options", { code: refusalCode(error) });
    return null;
  }
  return choicesFrom(decisionId, read, true);
}

/**
 * A decision as its message says it, read from what the console answered: its whole question, its
 * body, its options and its files; none where it does not read as one, and, where it is to wait,
 * where it is answered.
 */
function choicesFrom(decisionId: string, read: unknown, waits: boolean): Choices | null {
  const decision = (waits ? waitingDecision : askedDecision).safeParse(read);
  if (!decision.success) {
    return null;
  }
  const options = decision.data.options
    .filter((option) => option.own !== true && OPTION_ID.test(option.id))
    .map((option) => ({ id: option.id, label: clean(option.label, LABEL_AT_MOST) }))
    .filter((option) => option.label.length > 0)
    .slice(0, OPTIONS_AT_MOST);
  const question = clean(decision.data.question, QUESTION_AT_MOST);
  const body = (decision.data.body ?? "").slice(0, BODY_READ_AT_MOST);
  const files = (decision.data.files ?? []).map((one) => ({
    id: one.id,
    name: clean(one.file.name, 200),
    contentType: one.file.contentType,
    size: one.file.size,
  }));
  return question.length === 0
    ? null
    : {
        decisionId,
        question,
        body,
        options: options.length < 2 ? [] : options,
        files,
        ofHr: (read as { readonly plugin?: unknown }).plugin === HR,
      };
}

/**
 * The files put on a decision by name, but the pictures its message shows, and the console's page,
 * in one line under its message: under its buttons always, and under one asked without them where
 * it has files.
 */
export function filesBlocks(
  words: NoticeWords,
  choices: Choices,
  url: string | null,
  always: boolean,
  shown: readonly Shown[] = [],
): Block[] {
  const named = choices.files.filter((file) => !shown.some((one) => one.fileId === file.id));
  const names =
    named.length === 0 ? null : safe(words.decide.files(named.map((file) => file.name).join(", ")));
  if (names === null && !always) {
    return [];
  }
  const line = [names, url === null ? null : link(url, words.open)].filter(
    (part): part is string => part !== null,
  );
  return line.length === 0 ? [] : [context(line.join(" — "))];
}

/**
 * A decision's body as its message says it, under the question: in Slack's markup, held to
 * Slack's bound of a section and cut at a line, with the console's page to read the rest on. A
 * picture the message shows stands in place of the line that is that picture alone, the body's
 * sections around it, and after the body where no line is; any other picture is said by its name.
 */
export function bodyBlocks(
  words: NoticeWords,
  body: string,
  url: string | null,
  shown: readonly Shown[] = [],
): Block[] {
  const { blocks, cut } = shownAmong(
    (place) => markupOf(body, { picture: words.decide.picture, shown: place }, BODY_AT_MOST),
    shown,
  );
  return [...blocks, ...(cut && url !== null ? [context(link(url, words.decide.more))] : [])];
}

/**
 * A decision's options as a message carries them: the options in full where a button cuts one,
 * a button each, whose value names the decision and the option, one after them that opens a form
 * for an answer in one's own words, whose value names the decision alone.
 */
export function choiceBlocks(words: NoticeWords, choices: Choices): Block[] {
  const cut = choices.options.some((option) => [...option.label].length > BUTTON_AT_MOST);
  return [
    ...(cut
      ? [
          section(
            choices.options
              .map((option, index) => `${index + 1}. ${safe(option.label)}`)
              .join("\n"),
          ),
        ]
      : []),
    {
      type: "actions",
      block_id: "answer",
      elements: [
        ...choices.options.map((option, index) => ({
          type: "button",
          action_id: `${DECIDE}${index + 1}`,
          text: plain(cut ? `${index + 1}. ${option.label}` : option.label, BUTTON_AT_MOST),
          value: `${choices.decisionId} ${option.id}`,
        })),
        {
          type: "button",
          action_id: ANSWER_OWN,
          text: plain(words.decide.own, BUTTON_AT_MOST),
          value: choices.decisionId,
        },
      ],
    },
  ];
}

/** A picture a message showed, as its record keeps it: the decision's file, its copy where the message is. */
export interface ShownKept {
  readonly fileId: string;
  readonly copy: string;
}

/** The pictures a message showed, by the files of the decision they are, named as those are. */
function shownOf(choices: Choices, kept: readonly ShownKept[]): Shown[] {
  return kept.flatMap((one) => {
    const file = choices.files.find((candidate) => candidate.id === one.fileId);
    return file === undefined ? [] : [{ fileId: file.id, name: file.name, copy: one.copy }];
  });
}

/**
 * A decision's message drawn again once it is answered, for one reader (ADR-0030): what the answer
 * is first, the reader's own or someone else's by name, in place of what happened; then its
 * question, its body with the pictures the message showed, its files and the console's page, as
 * the message asked it, and no button. Answers none where the decision does not read as one, or
 * names no answer among its options and none is given: the answer just given for the reader,
 * where the decision was read before it.
 */
export async function answeredMessage(
  ctx: PluginContext,
  decisionId: string,
  read: unknown,
  reader: {
    readonly personId: string;
    /** The workspace the message is in, whose members it mentions; none at Discord. */
    readonly teamId: string | null;
    readonly language: Language;
  },
  origin: string | null,
  kept: readonly ShownKept[],
  given?: { readonly label: string },
): Promise<{ readonly text: string; readonly blocks: Block[] } | null> {
  const choices = choicesFrom(decisionId, read, false);
  const answer = answerOfDecision.safeParse(read);
  const label = given?.label ?? answeredLabel(read);
  if (choices === null || label === null) {
    return null;
  }
  // Who chose it: the reader, where they just did; else whom the console names, or nobody.
  const by =
    given !== undefined ? { id: reader.personId } : answer.success ? answer.data.answer.by : null;
  const words = serverWords(reader.language).notice;
  const option = clean(label, LABEL_AT_MOST);
  let said = { markup: words.decide.answer(safe(option)), text: words.decide.answer(option) };
  if (by?.id === reader.personId) {
    said = { markup: words.decide.yours(safe(option)), text: words.decide.yours(option) };
  } else if (by !== null && by !== undefined) {
    const name = nameOf(by) ?? "";
    const members = await membersIn(ctx, [by.id], reader.teamId);
    said = {
      markup: words.decide.theirs(namedMarkup(members, { name, id: by.id }), safe(option)),
      text: words.decide.theirs(name, option),
    };
  }
  const url = origin === null ? null : `${origin}/decisions/${decisionId}`;
  const shown = shownOf(choices, kept);
  const blocks: Block[] = [
    section(
      `*${said.markup}*\n${url === null ? safe(choices.question) : link(url, choices.question)}`,
    ),
    ...bodyBlocks(words, choices.body, url, shown),
    ...filesBlocks(words, choices, url, pressable(choices), shown),
  ];
  if (origin !== null) {
    blocks.push(context(link(`${origin}/plugins/messenger/notifications`, words.choose)));
  }
  return { text: fallback(`${choices.question} — ${said.text}`), blocks };
}

/**
 * Where a decision's message to one reader is, as its record keeps it: the pictures it showed,
 * none where no record is, as for a message sent before they were kept. A press names the
 * message's conversation and moment, a form kept them; either picks the reader's own.
 */
export async function shownKept(
  ctx: PluginContext,
  decisionId: string,
  reader: { readonly personId: string; readonly teamId: string },
  at: { readonly channel?: string | undefined; readonly ts?: string | undefined },
): Promise<ShownKept[]> {
  const found = await ctx.records(asked).list({ where: { decisionId }, limit: ASKED_AT_MOST });
  const record = found.items.find(
    (one) =>
      one.data.personId === reader.personId &&
      one.data.teamId === reader.teamId &&
      (at.channel === undefined || one.data.channelId === at.channel) &&
      (at.ts === undefined || one.data.ts === at.ts),
  );
  return record === undefined
    ? []
    : record.data.shown.map(({ fileId, slackId }) => ({ fileId, copy: slackId }));
}

/**
 * A decision answered, wherever that was: each message that asked it at once drawn again with the
 * answer in place of its buttons (ADR-0030), in its workspace while the app is installed there, at
 * Discord while the account it went to is the reader's still, and its record put away. One that
 * cannot be drawn again, refused or gone, is left as it is, and a press draws it then. One put
 * off, the messenger asking to wait or the console ending the call before it was answered, keeps
 * its record and fails the delivery, so that the next try draws it and those after it.
 */
async function drawAnswered(
  ctx: PluginContext,
  decisionId: string,
  reach: Reach,
  origin: string | null,
  fallbackLanguage: Language,
): Promise<void> {
  const found = await ctx.records(asked).list({ where: { decisionId }, limit: ASKED_AT_MOST });
  const atDiscord = await askedAtDiscord(ctx, decisionId);
  if (found.items.length === 0 && atDiscord.length === 0) {
    return;
  }
  let read: unknown;
  try {
    read = await ctx.console.decisions.get(decisionId);
  } catch (error) {
    ctx.log.warn("a decision answered was not read to draw its messages again", {
      code: refusalCode(error),
    });
    return;
  }
  for (const record of found.items) {
    const { personId, teamId } = record.data;
    if (reach.connected.some((connection) => connection.data.teamId === teamId)) {
      const language = await languageOfPerson(ctx, personId, fallbackLanguage);
      const drawn = await answeredMessage(
        ctx,
        decisionId,
        read,
        { personId, teamId, language },
        origin,
        record.data.shown.map(({ fileId, slackId }) => ({ fileId, copy: slackId })),
      );
      if (drawn === null) {
        return;
      }
      try {
        await slack(
          ctx,
          "chat.update",
          { channel: record.data.channelId, ts: record.data.ts, ...drawn },
          bot(teamId),
        );
      } catch (error) {
        ctx.log.warn("an answered decision's message was not drawn again", {
          code: error instanceof SlackError ? `slack:${error.code}` : refusalCode(error),
        });
        if (
          (error instanceof PluginError && error.code === "rate_limited") ||
          isUnanswered(error)
        ) {
          throw error;
        }
      }
    }
    await ctx.records(asked).archive(record.id);
  }
  for (const record of atDiscord) {
    const { personId, userId, shown } = record.data;
    const account = reach.discord ? await accountOf(ctx, personId) : null;
    // An account they dropped since, or changed for another, learns nothing more from here.
    if (account?.data.userId === userId) {
      const language = await languageOfPerson(ctx, personId, fallbackLanguage);
      const reader = { personId, teamId: null, language };
      const drawn = await answeredMessage(ctx, decisionId, read, reader, origin, shown);
      if (drawn === null) {
        return;
      }
      await drawAgain(ctx, record, drawn.blocks, serverWords(language).notice.open);
    }
    await ctx.records(discordAsked).archive(record.id);
  }
}

/** One of the things that happened to a thing: its kind and its parts. */
interface Line {
  readonly kind: NoticeKind;
  readonly what: Happened;
}

/** A thing and what happened to it: one message at once, or one entry of a day's message. */
interface Entry {
  readonly url: string | null;
  readonly lines: readonly Line[];
}

type NoticeWords = ReturnType<typeof serverWords>["notice"];

/** What a line answered is, in its `from`, where it says what became of a leave (`to`). */
const LEAVE = "leave";

/** A happening with nothing in it, for each kind to fill what it has. */
const NOTHING: Omit<Happened, "title"> = {
  ref: null,
  actor: null,
  from: null,
  to: null,
  fields: [],
  excerpt: "",
};

/**
 * The states a thing went through, as `Ready → In review`: where it stood before the first move,
 * then each state it came to, one it came to twice running said once; `→ Done` where the console
 * did not say where it stood.
 */
function wayOf(words: NoticeWords, moves: readonly Happened[]): string {
  const name = (state: string) => words.states[state] ?? state;
  const from = moves[0]?.from ?? null;
  const all = [
    ...(from === null ? [] : [from]),
    ...moves.flatMap((move) => (move.to === null ? [] : [move.to])),
  ].filter((state, index, states) => index === 0 || state !== states[index - 1]);
  const first = all[0];
  const last = all.at(-1);
  if (first === undefined || last === undefined) {
    return "→";
  }
  if (all.length === 1) {
    return `→ ${name(first)}`;
  }
  return all.length > STATES_AT_MOST
    ? `${name(first)} → … → ${name(last)}`
    : all.map(name).join(" → ");
}

/**
 * Where a task stands with its review, by the last line of the kind: up for the reader's verdict,
 * or out of review, passed, sent back to work on, or to another state, named.
 */
function reviewOf(words: NoticeWords, last: Happened): string {
  if (last.from !== IN_REVIEW) {
    return words.facts.review.up;
  }
  if (last.to === DONE) {
    return words.facts.review.passed;
  }
  if (last.to !== null && AT_WORK.has(last.to)) {
    return words.facts.review.back;
  }
  const to = last.to ?? "";
  return words.facts.review.out(words.states[to] ?? to);
}

/**
 * What happened to a thing, each in a few words and each said once, however often it happened:
 * a decision waiting; how an agent account stands now; how a directory of who is in is read; a
 * plugin's notice, by the plugin; given to the person, their run on it ended by the console,
 * ready, where it stands with its review, the way its moves went, what changed of it, how many
 * comments name the person, how many comments, put away.
 */
function factsOf(words: NoticeWords, lines: readonly Line[]): string[] {
  const of = (kind: NoticeKind) =>
    lines.filter((line) => line.kind === kind).map((line) => line.what);
  const facts: string[] = [];
  if (of("decision").length > 0) {
    facts.push(words.facts.decision);
  }
  const answers = of("answered");
  const leave = answers.findLast((what) => what.from === LEAVE);
  if (leave !== undefined) {
    const outcome = LEAVE_OUTCOMES.find((known) => known === leave.to);
    facts.push(outcome === undefined ? words.facts.answered : words.facts.leave[outcome]);
  }
  if (answers.some((what) => what.from !== LEAVE)) {
    facts.push(words.facts.answered);
  }
  const stands = of("agent").at(-1)?.to ?? null;
  if (stands !== null) {
    facts.push(words.facts.agent(words.agentStates[stands] ?? stands));
  }
  const directory = of("workspace").at(-1);
  if (directory !== undefined) {
    facts.push(words.facts.directory[directory.to ?? ""] ?? words.facts.directoryOther);
  }
  const plugin = of("plugin").at(-1);
  if (plugin !== undefined) {
    facts.push(words.facts.plugin(plugin.from));
  }
  if (of("assigned").length > 0) {
    facts.push(words.facts.assigned);
  }
  // Ready again because the console ended the reader's run on it, and ready otherwise.
  const ready = of("ready");
  if (ready.some((what) => what.from === UNHEARD)) {
    facts.push(words.facts.ended);
  }
  if (ready.some((what) => what.from !== UNHEARD)) {
    facts.push(words.facts.ready);
  }
  const reviewed = of("review").at(-1);
  if (reviewed !== undefined) {
    facts.push(reviewOf(words, reviewed));
  }
  const moves = of("moved");
  if (moves.length > 0) {
    facts.push(wayOf(words, moves));
  }
  const changes = of("changed");
  if (changes.length > 0) {
    // A field the words do not name is left out: what a console names later is no word here.
    const fields = [...new Set(changes.flatMap((what) => what.fields))].flatMap((field) =>
      words.fields[field] === undefined ? [] : [words.fields[field]],
    );
    facts.push(
      fields.length === 0 ? words.facts.changedSome : words.facts.changed(fields.join(", ")),
    );
  }
  const mentions = of("mentioned").length;
  if (mentions > 0) {
    facts.push(mentions === 1 ? words.facts.mentioned : words.facts.mentions(String(mentions)));
  }
  const comments = of("commented").length;
  if (comments > 0) {
    facts.push(comments === 1 ? words.facts.commented : words.facts.comments(String(comments)));
  }
  if (of("archived").length > 0) {
    facts.push(words.facts.archived);
  }
  return facts;
}

/** A moment on the clock of the workspace's zone, the zone named: `2026-11-24 03:00 (Asia/Seoul)`. */
function clockOf(moment: string, timeZone: string): string {
  const clock = clockIn(new Date(moment), timeZone);
  return `${clock.day} ${clock.time} (${timeZone})`;
}

/**
 * What is said under a task whose run the console ended, for how long the run went unheard and,
 * of one that is ready still, how to go on; under a directory of who is in that is not read, what
 * that comes to and where it is seen to; and under an agent account as it stands now, or
 * nothing: what to look at; and for one its usage limit stopped, that it comes back by itself and
 * when the limit resets. As Slack's markup the moment is Slack's own, written to each reader in
 * their time zone, with the workspace's clock for where Slack does not write it; in plain words
 * it is that clock.
 */
function hintOf(
  words: NoticeWords,
  lines: readonly Line[],
  timeZone: string,
  markup: boolean,
): string | null {
  const said = (text: string) => (markup ? safe(text) : text);
  const where = lines.findLastIndex((line) => line.kind === "ready" && line.what.from === UNHEARD);
  const ended = lines[where]?.what;
  if (ended !== undefined) {
    // How to go on is said of a task that stood ready as it was told and that nothing the reader
    // was told of since moved on: taken by another, up for review or put away, a take would be
    // refused, or would end the run of whoever is at work on it.
    const again =
      ended.to === READY && !lines.slice(where + 1).some((line) => MOVES_ON.has(line.kind));
    const kept = words.ended(ended.hours ?? null);
    return said(again ? `${kept} ${words.again}` : kept);
  }
  const directory = lines.findLast((line) => line.kind === ADMINISTRATORS_KIND)?.what;
  if (directory !== undefined) {
    const hint = words.directoryHints[directory.to ?? ""];
    return hint === undefined ? null : said(hint);
  }
  const last = lines.findLast((line) => line.kind === "agent")?.what;
  const stands = last?.to ?? null;
  if (last === undefined || stands === null) {
    return null;
  }
  if (stands === SIGN_IN_ENDING) {
    const at = last.until === undefined ? Number.NaN : Date.parse(last.until);
    if (last.until === undefined || Number.isNaN(at)) {
      return said(words.signIn.renews);
    }
    const clock = said(clockOf(last.until, timeZone));
    return `${said(words.signIn.renews)} ${said(words.signIn.ends)} ${
      markup ? `<!date^${Math.floor(at / 1000)}^${words.limit.moment}|${clock}>` : clock
    }`;
  }
  if (stands !== USAGE_LIMIT) {
    const hint = words.agentHints[stands];
    return hint === undefined ? null : said(hint);
  }
  const window = last.window;
  const at = last.until === undefined ? Number.NaN : Date.parse(last.until);
  if (last.until === undefined || Number.isNaN(at)) {
    return said(window === undefined ? words.limit.unknown : words.limit.unknownOf(window));
  }
  const clock = said(clockOf(last.until, timeZone));
  return `${said(window === undefined ? words.limit.resets : words.limit.resetsOf(window))} ${
    markup ? `<!date^${Math.floor(at / 1000)}^${words.limit.moment}|${clock}>` : clock
  }`;
}

/** Who did what happened to a thing, each once by name, the first id kept for each. */
function actorsOf(lines: readonly Line[]): Named[] {
  const found = new Map<string, Named>();
  for (const { what } of lines) {
    if (what.actor === null) {
      continue;
    }
    const kept = found.get(what.actor);
    if (kept === undefined || (kept.id === null && what.actorId !== undefined)) {
      found.set(what.actor, { name: what.actor, id: what.actorId ?? null });
    }
  }
  return [...found.values()];
}

/** Who did what happened to a thing, each as `say` puts them: one or two, more as the first and a count. */
function whoOf(words: NoticeWords, lines: readonly Line[], say: (actor: Named) => string): string {
  const actors = actorsOf(lines);
  const [first] = actors;
  if (first === undefined) {
    return "";
  }
  return actors.length <= 2
    ? actors.map(say).join(", ")
    : words.others(say(first), String(actors.length - 1));
}

/**
 * The accounts in a workspace of those a message names, read once for it; nobody's in no
 * workspace, as at Discord, whose accounts are read apart (`accountsBeside`).
 */
async function membersIn(
  ctx: PluginContext,
  personIds: readonly (string | undefined)[],
  teamId: string | null,
): Promise<Members> {
  const wanted = [...new Set(personIds.filter((id): id is string => id !== undefined))];
  if (teamId === null || wanted.length === 0) {
    return new Map();
  }
  const found = await linksOf(ctx, wanted);
  return new Map(
    wanted.flatMap((personId): [string, string][] => {
      const account = accountIn(found, personId, teamId);
      return account === undefined ? [] : [[personId, account.data.memberId]];
    }),
  );
}

/**
 * A thing's name: a task's key and number before its title; a directory of who is in by the
 * provider it is of, in the reader's words.
 */
function labelOf(words: NoticeWords, { kind, what }: Line): string {
  if (kind === ADMINISTRATORS_KIND) {
    return words.directories[what.from ?? ""] ?? words.directoryAny;
  }
  return what.ref === null ? what.title : `${what.ref} ${what.title}`;
}

/**
 * A thing as Slack's markup, to be read at a glance: what happened in bold, and who did it,
 * tagged where they have an account where the message is read; under it the thing, its name
 * the link to it on the console, and what to look at where an agent account stands so; under that
 * what was said, a comment's words or an agent account's own, quoted, the last few of them.
 */
function entryMarkup(
  language: Language,
  entry: Entry,
  quotes: { readonly count: number; readonly each: number },
  timeZone: string,
  members: Members,
): string {
  const words = serverWords(language).notice;
  const who = whoOf(words, entry.lines, (actor) => namedMarkup(members, actor));
  const facts = safe(factsOf(words, entry.lines).join(" · "));
  const last = entry.lines.at(-1);
  const label = last === undefined ? "" : labelOf(words, last);
  const hint = hintOf(words, entry.lines, timeZone, true);
  const said = entry.lines
    .map((line) => line.what.excerpt)
    .filter((excerpt) => excerpt.length > 0)
    // None asked for is none: a slice from minus nothing would keep them all.
    .slice(quotes.count === 0 ? Number.POSITIVE_INFINITY : -quotes.count)
    .map((excerpt) => `> ${safe(clean(excerpt, quotes.each))}`);
  return [
    who.length === 0 ? `*${facts}*` : `*${facts}* · ${who}`,
    entry.url === null ? safe(label) : link(entry.url, label),
    ...(hint === null ? [] : [hint]),
    ...said,
  ].join("\n");
}

/** The same in one sentence, for where blocks are not read: a notification, and a line kept. */
function sentenceOf(language: Language, line: Line, timeZone: string): string {
  const words = serverWords(language).notice;
  const who = whoOf(words, [line], (actor) => actor.name);
  const facts = factsOf(words, [line]).join(" · ");
  const hint = hintOf(words, [line], timeZone, false);
  const said = line.what.excerpt.length === 0 ? "" : ` — ${line.what.excerpt}`;
  return `${facts}${who.length === 0 ? "" : ` · ${who}`}: ${labelOf(words, line)}${
    hint === null ? "" : ` — ${hint}`
  }${said}`;
}

/** A read made the first time it is asked for, and answered from then on as it came. */
function once<T>(read: () => Promise<T>): () => Promise<T> {
  let made: Promise<T> | undefined;
  return () => {
    made ??= read();
    return made;
  };
}

/** The fields of a task a change may name, as the console's event names them. */
const TASK_FIELDS = [
  "reviewer",
  "title",
  "body",
  "priority",
  "parentId",
  "workers",
  "category",
  "goalId",
  "startsOn",
  "dueOn",
  "links",
];

/**
 * What a task's or a decision's event, or the end of a run, comes to for each member the console
 * told of it: the thing read once, and what happened said by the kind each was told under. Who is
 * told is the console's to say and is not worked out here.
 */
async function noticesOfBoard(
  ctx: PluginContext,
  event: PluginHookEvent,
  origin: string | null,
  told: readonly Told[],
  categories: readonly { readonly key: string; readonly name: string }[],
): Promise<Notice[]> {
  const project = event.project;
  if (project === null || told.length === 0) {
    return [];
  }
  const data = (event.data ?? {}) as Record<string, unknown>;
  const kind = event.kind.slice("console:".length);
  const actor = nameOf((data.actor ?? null) as Who | null);
  const actorId = actor === null ? {} : actorIdOf(data.actor as Who);
  const projectId = project.id;
  const text = (value: unknown, most: number) =>
    typeof value === "string" ? clean(value, most) : "";
  if (kind.startsWith("task.") || kind === RUN_ENDED) {
    // The end of a run is its member's news alone, told as work that is theirs to begin (the
    // console's ADR-0299): no other kind says anything of it.
    const ofRun = kind === RUN_ENDED;
    const toTell = ofRun ? told.filter((one) => one.kind === "ready") : told;
    const number = typeof data.number === "number" ? data.number : null;
    if (number === null || toTell.length === 0) {
      return [];
    }
    const task = await ctx.console.tasks.get(project.key, number);
    if (task === null) {
      return [];
    }
    const url = origin === null ? null : `${origin}/projects/${project.key}/tasks/${task.number}`;
    const about: Happened = {
      ...NOTHING,
      ref: clean(`${project.key}-${task.number}`, 80),
      title: clean(task.title, 200),
      actor,
      ...actorId,
    };
    const state = (value: unknown) => (typeof value === "string" ? clean(value, 40) : null);
    // A review is told of a task that went up for its judge's verdict, by a move, written so or
    // given a judge while there; and of one that came out of review, to whoever works on it and
    // its owner, with the verdict's words where it was given one (the console's ADR-0215).
    const outOfReview = kind === "task.moved" && data.from === IN_REVIEW;
    const review: Partial<Happened> = outOfReview
      ? {
          from: IN_REVIEW,
          to: state(data.to) ?? clean(task.state, 40),
          excerpt: text(data.excerpt, EXCERPT_AT_MOST),
        }
      : { to: IN_REVIEW };
    const fields = Array.isArray(data.fields)
      ? (data.fields as unknown[]).filter(
          (field): field is string => typeof field === "string" && TASK_FIELDS.includes(field),
        )
      : [];
    // A run the console ended, not heard from, which is nobody's act: its task is ready again
    // for that, said with the hours the run went unheard for and with how the task stands as it
    // is read, which decides whether taking it again is what there is to do. Any other end of a
    // run the console were to tell of is the work to begin it is told as.
    const unheard = ofRun && data.reason === UNHEARD && actor === null;
    const hours = unheard ? await unheardHoursOf(ctx, data.runId, event.at) : undefined;
    // What each kind says of a task; a kind that is none of a task's says nothing.
    const said: Partial<Record<NoticeKind, Partial<Happened>>> = {
      assigned: {},
      ready: unheard
        ? { from: UNHEARD, to: clean(task.state, 40), ...(hours === undefined ? {} : { hours }) }
        : {},
      review,
      moved: { from: state(data.from), to: state(data.to) ?? clean(task.state, 40) },
      changed: { fields },
      // A comment that names its reader, and the words of a verdict that do, which are a comment.
      mentioned: { excerpt: text(data.excerpt, EXCERPT_AT_MOST) },
      commented: { excerpt: text(data.excerpt, EXCERPT_AT_MOST) },
      archived: {},
    };
    // What a message sent at once says beyond its line, by the kind: a task given or ready, its
    // standing and its description's first lines, and one whose run the console ended its
    // standing alone, its reader having worked from the description; up for review, the closing
    // words of the run that put it there; out of it, the verdict's words; a change, what each
    // field was and became; a comment, its words, as one that names its reader.
    const description = excerptOf(task.body, DESCRIPTION);
    const { priority, dueOn } = task as { readonly priority?: unknown; readonly dueOn?: unknown };
    const stands: Detail = {
      standing: {
        priority: typeof priority === "string" ? clean(priority, 20) : "normal",
        dueOn: typeof dueOn === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dueOn) ? dueOn : null,
        state: clean(task.state, 40),
      },
    };
    const standing: Detail = {
      ...stands,
      ...(description === undefined ? {} : { text: description }),
    };
    const comment = once(async () => {
      const words = await commentOf(ctx, data.commentId);
      return words === undefined ? null : { text: words };
    });
    const details: Partial<Record<NoticeKind, () => Promise<Detail | null>>> = {
      assigned: async () => standing,
      ready: async () => (unheard ? stands : standing),
      review: once(async () => {
        const words = outOfReview
          ? await commentOf(ctx, data.commentId)
          : ((await summaryOf(ctx, data.runId)) ?? excerptOf(data.excerpt, SAID));
        return words === undefined ? null : { text: words };
      }),
      changed: once(async () =>
        changesOf(ctx, data.changes, categories).catch((error: unknown) => {
          ctx.log.warn("a change was not read for what it was", { code: refusalCode(error) });
          return null;
        }),
      ),
      commented: comment,
      mentioned: comment,
    };
    return toTell.flatMap((one) => {
      const more = said[one.kind];
      const detail = details[one.kind];
      return more === undefined
        ? []
        : [
            {
              personId: one.personId,
              under: one.kind,
              followed: one.followed,
              kind: one.kind,
              projectId,
              url,
              what: { ...about, ...more },
              ...(detail === undefined ? {} : { detail }),
            },
          ];
    });
  }
  if (!kind.startsWith("decision.")) {
    return [];
  }
  const decisionId = typeof data.decisionId === "string" ? data.decisionId : null;
  if (decisionId === null) {
    return [];
  }
  const answered = kind === "decision.answered";
  // HR's decisions are asked in their request's thread in Slack, with the buttons that answer
  // them, and their answers said there: whoever is told at Discord is asked as of any other. An
  // event names the plugin that caused it, which for an answer is whoever carried it, so the
  // decision is read for the plugin that raised it.
  const read = answered ? await ctx.console.decisions.get(decisionId) : null;
  const ofHr = answered ? read?.plugin === HR : event.plugin === HR;
  if (answered && ofHr && (await leaveIsTold(ctx))) {
    return [];
  }
  // An answer's note, said under the option in a message sent at once.
  const note = noteOf((read?.answer as { readonly note?: unknown } | null | undefined)?.note);
  const answerDetail = note === undefined ? undefined : async () => ({ note });
  // One that waits is read for its whole question and its options, pressed where it is told.
  const choices =
    answered || !told.some((one) => one.kind === "decision" || one.kind === "agent")
      ? null
      : await choicesOf(ctx, decisionId);
  // The decision reaches each of them: its own address is theirs to read.
  const url = origin === null ? null : `${origin}/decisions/${decisionId}`;
  const what: Happened = {
    ...NOTHING,
    title: text(data.question, EXCERPT_AT_MOST),
    actor,
    ...actorId,
    // The option chosen, quoted under the question.
    excerpt: answered ? text(data.option, EXCERPT_AT_MOST) : "",
  };
  return told.flatMap((one): Notice[] => {
    // A decision an agent account raised for whom it reports to is told under their agent
    // accounts where they have decisions off: it reads as the decision it is, either way.
    const reads = answered
      ? one.kind === "answered"
      : one.kind === "decision" || one.kind === "agent";
    return reads
      ? [
          {
            personId: one.personId,
            ...(ofHr ? { ofHr } : {}),
            under: one.kind,
            followed: false,
            kind: answered ? "answered" : "decision",
            projectId,
            url,
            what,
            ...(choices === null ? {} : { choices }),
            ...(answered && answerDetail !== undefined ? { detail: answerDetail } : {}),
          },
        ]
      : [];
  });
}

/**
 * Whether HR's own events say what became of a leave to whoever asked (`tellOfLeave`), which an
 * answer to one step does not: then the answer is not sent on besides. Where HR shows the
 * messenger no request, the answer is all there is to say.
 */
async function leaveIsTold(ctx: PluginContext): Promise<boolean> {
  const hr = await hrOf(ctx);
  return hr !== null && satisfiesRange(hr.version, HR_VERSIONS) && hrGranted(ctx);
}

/** What became of a leave, for whoever asked for it. */
export interface LeaveNews {
  readonly personId: string;
  readonly outcome: LeaveOutcome;
  /** Who decided it, where HR names someone. */
  readonly by: { readonly id: string; readonly name: string } | null;
  readonly note: string | null;
  /** The leave in a few words: its kind and its days. */
  readonly titleIn: (language: Language) => string;
}

/**
 * Tells whoever asked for a leave what became of it, as the answer to what they asked and by the
 * same choice of theirs, where they are told at Discord: in Slack the request's thread says it.
 * Whether they were told, or it waits for their day's message.
 */
export async function tellOfLeave(ctx: PluginContext, news: LeaveNews): Promise<boolean> {
  const reach = await reachOf(ctx);
  if (!reach.discord) {
    return false;
  }
  const workspace = await ctx.console.workspace();
  const titleIn = (language: Language) => clean(news.titleIn(language), 200);
  const note = noteOf(news.note);
  const { told } = await tellChosen(
    ctx,
    {
      personId: news.personId,
      ofHr: true,
      under: "answered",
      followed: false,
      kind: "answered",
      projectId: null,
      url: workspace.url === null ? null : `${workspace.url}${MY_LEAVE}`,
      what: {
        ...NOTHING,
        title: titleIn("en"),
        from: LEAVE,
        to: news.outcome,
        actor: news.by?.name ?? null,
        ...(news.by === null ? {} : { actorId: news.by.id }),
      },
      titleIn,
      ...(note === undefined ? {} : { detail: async () => ({ note }) }),
    },
    reach,
    workspace.url,
    workspace.timeZone,
    await fallbackLanguageOf(ctx, workspace),
  );
  return told;
}

/** A plugin's key and a page's, as the console spells a key: all an address here is made of. */
const KEY = /^[a-z][a-z0-9-]{0,39}$/;

/**
 * The notice a `plugin.notified` tells of, as the console hands it over: its name in each
 * language the plugin wrote it in, and the page it is seen to on, where it has one. Never the
 * values it was shown with, which are each member's own.
 */
const noticeTold = z.object({
  name: z.record(z.string().max(40), z.string().max(1000)),
  page: z.string().max(64).optional(),
});

/**
 * What a plugin has to say to members (the console's ADR-0337), for each of them the console told
 * of it: the notice by its name, in the reader's language where the plugin wrote it in that,
 * else in English, else as it has it; the plugin by its key; and where it leads, the notice's
 * page of the plugin, or the front page, where one that is only read stands.
 */
function noticesOfPlugin(
  event: PluginHookEvent,
  origin: string | null,
  told: readonly Told[],
): Notice[] {
  const toTell = told.filter((one) => one.kind === "plugin");
  const parsed = noticeTold.safeParse(((event.data ?? {}) as { readonly notice?: unknown }).notice);
  const plugin = event.plugin;
  if (toTell.length === 0 || !parsed.success || plugin === null || !KEY.test(plugin)) {
    return [];
  }
  const { name, page } = parsed.data;
  const titleIn = (language: Language) =>
    clean(name[language] ?? name.en ?? Object.values(name)[0] ?? "", 200);
  if (titleIn("en").length === 0) {
    return [];
  }
  const url =
    origin === null
      ? null
      : page !== undefined && KEY.test(page)
        ? `${origin}/plugins/${plugin}/${page}`
        : `${origin}/`;
  return toTell.map((one) => ({
    personId: one.personId,
    under: "plugin",
    followed: false,
    kind: "plugin",
    projectId: null,
    url,
    what: { ...NOTHING, title: titleIn("en"), from: plugin },
    titleIn,
  }));
}

/** Where an administrator sees to how who is in is checked: the workspace's settings. */
const SETTINGS_PATH = "/settings";
/** A directory whose grant was taken back, which the console says as one not read, with why. */
const REVOKED = "revoked";

/**
 * How the check of who is in stands (the console's ADR-0243), for each administrator the console
 * told of it: the directory by the provider it is of, how its reading stands, a grant taken back
 * said as that, and whoever connected or let go of it, where a person did.
 */
function noticesOfDirectory(
  event: PluginHookEvent,
  origin: string | null,
  told: readonly Told[],
): Notice[] {
  const toTell = told.filter((one) => one.kind === ADMINISTRATORS_KIND);
  const data = (event.data ?? {}) as Record<string, unknown>;
  const stands = typeof data.directory === "string" ? clean(data.directory, 40) : "";
  if (toTell.length === 0 || stands.length === 0) {
    return [];
  }
  const actor = nameOf((data.actor ?? null) as Who | null);
  const what: Happened = {
    ...NOTHING,
    title: "",
    from: typeof data.host === "string" ? clean(data.host, 40) : null,
    to: stands === "failing" && data.detail === REVOKED ? REVOKED : stands,
    actor,
    ...(actor === null ? {} : actorIdOf(data.actor as Who)),
  };
  return toTell.map((one) => ({
    personId: one.personId,
    under: ADMINISTRATORS_KIND,
    followed: false,
    kind: ADMINISTRATORS_KIND,
    projectId: null,
    url: origin === null ? null : `${origin}${SETTINGS_PATH}`,
    what,
  }));
}

/**
 * An agent account's states that are sent on as they come: stopping, refused, failing, and
 * running again after one of them. A usage limit is sent as it comes too, once for as long as it
 * stands. One unheard is sent by the job `unheard`, once it lasted, as is one running again
 * after that or after its limit: the console says each as it changes, and a machine that wakes
 * in its sleep says them many times over.
 */
const AGENT_TOLD = new Set(["stopped", "refused", "failed"]);

/** The agent account an event names by its login, or nobody. */
async function agentOf(ctx: PluginContext, login: string) {
  return (await ctx.console.people.list({ q: login })).find(
    (person) => person.login.toLowerCase() === login.toLowerCase(),
  );
}

/** What an event says of how an agent account stands, read as data: the account, and its state. */
interface AgentEvent {
  readonly account: NonNullable<Awaited<ReturnType<typeof agentOf>>>;
  readonly state: string;
  readonly was: string | null;
  /** The name the account is called by where the event gives one. */
  readonly handle: string | null;
  /** Why it stands so, in the console's word, and until when where its runner said. */
  readonly detail: unknown;
  readonly until: unknown;
  /** The window of its allowance a usage limit stands in, where the console said which. */
  readonly window: unknown;
  /** When the console said so: the event's own time, or now where it has none. */
  readonly at: string;
}

/** An agent account's event, or nothing where it names no state, no account or one nobody knows. */
async function agentEventOf(
  ctx: PluginContext,
  event: PluginHookEvent,
): Promise<AgentEvent | null> {
  const data = (event.data ?? {}) as Record<string, unknown>;
  const state = typeof data.state === "string" ? data.state : null;
  const login = typeof data.login === "string" ? data.login : null;
  if (state === null || login === null) {
    return null;
  }
  const account = await agentOf(ctx, login);
  if (account === undefined) {
    return null;
  }
  return {
    account,
    state,
    was: typeof data.was === "string" ? data.was : null,
    handle: typeof data.handle === "string" ? data.handle : null,
    detail: data.detail,
    until: data.until,
    window: data.window,
    at: (Number.isNaN(Date.parse(event.at)) ? ctx.now() : new Date(event.at)).toISOString(),
  };
}

async function silenceOf(
  ctx: PluginContext,
  personId: string,
): Promise<PluginRecord<SilenceData> | null> {
  const page = await ctx.records(silences).list({ where: { personId }, limit: 1 });
  return page.items[0] ?? null;
}

async function limitOf(
  ctx: PluginContext,
  personId: string,
): Promise<PluginRecord<LimitData> | null> {
  const page = await ctx.records(limits).list({ where: { personId }, limit: 1 });
  return page.items[0] ?? null;
}

/** The moment a limit resets as an event names it: an instant still to come, or none. */
function resetOf(value: unknown, at: string): string | null {
  const moment = typeof value === "string" && value.length <= 40 ? Date.parse(value) : Number.NaN;
  return Number.isNaN(moment) || moment <= Date.parse(at) ? null : new Date(moment).toISOString();
}

/**
 * The window a limit stands in as an event names it, on one line, or none: a product that does
 * not say which names none, and the words then say the limit alone.
 */
function windowOf(value: unknown): string | null {
  if (typeof value !== "string" || [...value].length > WINDOW_AT_MOST) {
    return null;
  }
  const name = clean(value, WINDOW_AT_MOST);
  return name.length === 0 ? null : name;
}

/** What an event of an agent account is to its usage limit. */
interface LimitStep {
  /** The limit is to be told: it begins, or resets later than its manager was told. */
  readonly tell: boolean;
  /** Nothing is told of the event: the limit stands as told, or ended, which the job tells once that lasted. */
  readonly quiet: boolean;
  /** The limit stood before the event and stands after it: the account is heard from, as it was. */
  readonly again: boolean;
  /** The moment the limit resets, where the event names one. */
  readonly until: string | null;
  /** Keeps what the manager was told, once they were. */
  readonly told: () => Promise<void>;
}

const NO_LIMIT: LimitStep = {
  tell: false,
  quiet: false,
  again: false,
  until: null,
  told: async () => {},
};

/**
 * Follows an agent account into its usage limit and out of it. A limit is sent on as it comes,
 * and its record kept once it was, so that a delivery tried again tells whoever the first try
 * did not. The same limit said again, after the account's machine slept or after a few minutes
 * at work, sends nothing, unless it resets half an hour or more later than was said, or at a
 * moment where none was said: the manager waits for the moment they were given. The account
 * running again is kept from when the console said so, with whom the console told of it, for
 * the job to tell once it stayed so; one unheard meanwhile is not known to run, and counts anew;
 * and one that stopped, was refused or failed otherwise is put away, that being sent on as it
 * comes. Each step reads the record first, so that a delivery repeated changes nothing.
 */
async function followLimit(
  ctx: PluginContext,
  agent: AgentEvent,
  whom: readonly string[],
): Promise<LimitStep> {
  const { account, state, at } = agent;
  const found = await limitOf(ctx, account.id);
  if (state !== FAILED || agent.detail !== USAGE_LIMIT) {
    if (found === null) {
      return NO_LIMIT;
    }
    if (state === RUNNING) {
      if (found.data.backAt === null) {
        await ctx.records(limits).update(found.id, { backAt: at, tell: [...whom] });
      }
      return { ...NO_LIMIT, quiet: true };
    }
    if (state === UNHEARD) {
      if (found.data.backAt !== null) {
        await ctx.records(limits).update(found.id, { backAt: null });
      }
      return NO_LIMIT;
    }
    await ctx.records(limits).archive(found.id);
    return NO_LIMIT;
  }
  const until = resetOf(agent.until, at);
  if (found === null) {
    return {
      ...NO_LIMIT,
      tell: true,
      until,
      told: async () => {
        await ctx
          .records(limits)
          .create({ personId: account.id, since: at, until, backAt: null, tell: [] });
      },
    };
  }
  if (found.data.backAt !== null) {
    await ctx.records(limits).update(found.id, { backAt: null });
  }
  const moved =
    until !== null &&
    (found.data.until === null ||
      Date.parse(until) - Date.parse(found.data.until) >= RESET_MOVED_MS);
  if (!moved) {
    return { ...NO_LIMIT, quiet: true, again: true };
  }
  return {
    ...NO_LIMIT,
    tell: true,
    again: true,
    until,
    told: async () => {
      await ctx.records(limits).update(found.id, { until });
    },
  };
}

/**
 * Follows an agent account into its silence and out of it, whether or not Slack is connected: one
 * unheard is kept from when the console said so, with whom the console told of it, for the job
 * to tell once it lasted; one running again is put away where nobody was told, and kept as back
 * where someone was, with whom the console told of that, until it stayed so, as is one heard
 * from again within the usage limit already said, which is nothing new to tell; one unheard
 * again before that is silent as it was; and one that stopped, was refused or failed is put
 * away, that being sent on as it comes. Each step reads the record first, so that a delivery
 * repeated changes nothing.
 */
async function followSilence(
  ctx: PluginContext,
  agent: AgentEvent,
  limit: LimitStep,
  whom: readonly string[],
): Promise<void> {
  const { account, state, at } = agent;
  const found = await silenceOf(ctx, account.id);
  if (state === UNHEARD) {
    if (found === null) {
      await ctx.records(silences).create({
        personId: account.id,
        since: at,
        toldAt: null,
        backAt: null,
        tell: [...whom],
      });
    } else if (found.data.backAt !== null) {
      await ctx.records(silences).update(found.id, { backAt: null });
    }
    return;
  }
  if (found === null) {
    return;
  }
  if ((state === RUNNING || limit.again) && found.data.toldAt !== null) {
    if (found.data.backAt === null) {
      await ctx.records(silences).update(found.id, { backAt: at, tell: [...whom] });
    }
    return;
  }
  await ctx.records(silences).archive(found.id);
}

/**
 * An agent account whose sign-in to its product ends within days, for each member the console
 * told of it under their agent accounts: the account by the name it is called by, and the day.
 */
async function noticesOfSignIn(
  ctx: PluginContext,
  event: PluginHookEvent,
  whom: readonly string[],
): Promise<Notice[]> {
  const data = (event.data ?? {}) as Record<string, unknown>;
  const login = typeof data.login === "string" ? data.login : null;
  if (login === null || whom.length === 0) {
    return [];
  }
  const account = await agentOf(ctx, login);
  if (account === undefined) {
    return [];
  }
  const ends = typeof data.until === "string" && data.until.length <= 40 ? data.until : "";
  const until = Number.isNaN(Date.parse(ends)) ? null : new Date(Date.parse(ends)).toISOString();
  const handle = typeof data.handle === "string" ? data.handle : null;
  return whom.map((personId) =>
    agentNotice(personId, handle ?? account.name ?? account.login, {
      to: SIGN_IN_ENDING,
      ...(until === null ? {} : { until }),
    }),
  );
}

/** How an agent account stands, as one thing to tell one member. */
function agentNotice(personId: string, title: string, stands: Partial<Happened>): Notice {
  return {
    personId,
    under: "agent",
    followed: false,
    kind: "agent",
    projectId: null,
    url: null,
    what: { ...NOTHING, title: clean(title, 200), ...stands },
  };
}

/**
 * What an agent account standing otherwise comes to, for each member the console told of it. A
 * usage limit is said as how the account stands, with the moment it resets, and nothing is said
 * of a limit that stands as it was said, of an account unheard, nor of one running again after
 * either, which the job tells once it lasted.
 */
function noticesOfAgent(agent: AgentEvent, limit: LimitStep, whom: readonly string[]): Notice[] {
  const { account, state, was } = agent;
  const said =
    limit.tell ||
    (!limit.quiet &&
      (AGENT_TOLD.has(state) || (state === RUNNING && was !== null && AGENT_TOLD.has(was))));
  if (!said) {
    return [];
  }
  const detail = typeof agent.detail === "string" ? clean(agent.detail, EXCERPT_AT_MOST) : "";
  const window = limit.tell ? windowOf(agent.window) : null;
  return whom.map((personId) =>
    agentNotice(personId, agent.handle ?? account.name ?? account.login, {
      from: was === null ? null : clean(was, 40),
      // The console's word for why is no sentence: the words of a limit say it.
      to: limit.tell ? USAGE_LIMIT : clean(state, 40),
      excerpt: limit.tell ? "" : detail,
      ...(limit.tell && limit.until !== null ? { until: limit.until } : {}),
      ...(window === null ? {} : { window }),
    }),
  );
}

/**
 * The message of one notice: what happened to the thing, the page that chooses, and the button
 * that turns off what let it through: its kind, or the tasks the member turned on
 * themselves where it is of one of those. A decision asked with its options has no such button,
 * so that its buttons are its answers alone; the page turns its kind off. A message sent with one
 * before still turns it off when pressed. Its first line mentions those of `first` and what stands
 * under it those of `members`.
 */
function noticeBlocks(
  language: Language,
  notice: Notice,
  origin: string | null,
  timeZone: string,
  first: Members,
  members: Members,
  detail: Detail | null,
  now: Date,
  shown: readonly Shown[] = [],
): Block[] {
  const words = serverWords(language).notice;
  const choice: NoticeChoice = notice.followed ? FOLLOWED : notice.under;
  const { choices } = notice;
  // A decision that waits is asked whole, which its kept line is not.
  const what = choices === undefined ? notice.what : { ...notice.what, title: choices.question };
  const asks = choices !== undefined && pressable(choices);
  const blocks: Block[] = [
    section(
      entryMarkup(
        language,
        { url: notice.url, lines: [{ kind: notice.kind, what }] },
        // What was said read whole is said under the line, in place of its first line quoted.
        { count: detail?.text === undefined ? 1 : 0, each: EXCERPT_AT_MOST },
        timeZone,
        first,
      ),
    ),
    ...(detail === null
      ? []
      : detailBlocks(
          words,
          detail,
          notice.url,
          Number(clockIn(now, timeZone).day.slice(0, 4)),
          members,
          shown,
        )),
    ...(choices === undefined ? [] : bodyBlocks(words, choices.body, notice.url, shown)),
    ...(choices !== undefined && asks ? choiceBlocks(words, choices) : []),
    ...(choices === undefined ? [] : filesBlocks(words, choices, notice.url, asks, shown)),
  ];
  if (origin !== null) {
    blocks.push(context(link(`${origin}/plugins/messenger/notifications`, words.choose)));
  }
  if (!asks) {
    blocks.push({
      type: "actions",
      block_id: "notice",
      elements: [
        {
          type: "button",
          action_id: NOTICE_OFF,
          text: plain(words.turnOff(words.kinds[choice]), 75),
          value: choice,
        },
      ],
    });
  }
  return blocks;
}

/** A notice as it is said to a reader of a language: named in it where its name is of one. */
function inLanguage(notice: Notice, language: Language): Notice {
  if (notice.titleIn === undefined) {
    return notice;
  }
  const { titleIn, ...rest } = notice;
  return { ...rest, what: { ...rest.what, title: titleIn(language) } };
}

/** A direct message to an account, in its workspace; answers the conversation it is in, and its moment. */
async function directly(
  ctx: PluginContext,
  account: LinkRecord,
  text: string,
  blocks: readonly Block[],
): Promise<{ readonly channel: string; readonly ts: string | null }> {
  const teamId = account.data.teamId;
  const opened = await slack(
    ctx,
    "conversations.open",
    { users: account.data.memberId },
    bot(teamId),
  );
  const channel = textOf(opened, "channel.id");
  if (channel === null) {
    throw new SlackError("channel_not_found", "conversations.open");
  }
  const posted = await slack(
    ctx,
    "chat.postMessage",
    { channel, text, blocks, unfurl_links: false, unfurl_media: false },
    bot(teamId),
  );
  return { channel, ts: textOf(posted, "ts") };
}

/** A wait of so many milliseconds, ended at once where the hook's time runs short. */
function pause(signal: AbortSignal, ms: number): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", stop);
      resolve();
    }, ms);
    const stop = () => {
      clearTimeout(timer);
      resolve();
    };
    signal.addEventListener("abort", stop, { once: true });
  });
}

/**
 * Sends a notice on to its member as they chose: at once, or kept for the day's message; in the
 * messenger they are told in, or in Slack where their account at Discord takes no message. Answers
 * whether it was, which it is not where they turned off its kind or the tasks they turned on
 * themselves, nor with no account in either; and, for one sent at once in Slack with pictures, a
 * decision's or those of the words it says, where those its message did not show go after it.
 */
async function tellChosen(
  ctx: PluginContext,
  given: Notice,
  reach: Reach,
  origin: string | null,
  timeZone: string,
  fallbackLanguage: Language,
  box: PictureBox = pictureBox(),
): Promise<{ readonly told: boolean; readonly share?: Share }> {
  const choice = await choiceOf(ctx, given.personId);
  // A task a member turned on tells them of everything on it, whatever their kinds: it is sent
  // on by a choice of its own, and no kind turned off here holds it back.
  if (choice.off.includes(given.followed ? FOLLOWED : given.under)) {
    return { told: false };
  }
  const way = await messengersOf(ctx, reach, given.personId, choice.to, given.projectId);
  if (way.first === null || (given.ofHr === true && way.first !== "discord")) {
    return { told: false };
  }
  const language = await languageOfPerson(ctx, given.personId, fallbackLanguage);
  // Named in the reader's language from here on, a line kept for the day's message too.
  const notice = inLanguage(given, language);
  const sentence = sentenceOf(language, notice, timeZone);
  if (choice.cadence === "daily") {
    await ctx.records(waiting).create(
      {
        personId: notice.personId,
        kind: notice.kind,
        text: [...sentence].slice(0, 600).join(""),
        url: notice.url,
        at: ctx.now().toISOString(),
        what: notice.what,
      },
      { owner: notice.personId },
    );
    return { told: true };
  }
  const detail = notice.detail === undefined ? null : await notice.detail();
  const named = [notice.what.actorId, ...idsNamed(detail)];
  const drawn = (said: Notice, first: Members, members: Members) => (shown: readonly Shown[]) =>
    noticeBlocks(language, said, origin, timeZone, first, members, detail, ctx.now(), shown);
  if (way.first === "discord" && way.discord !== null) {
    const sent = await sendDirect(ctx, box, way.discord, {
      personId: notice.personId,
      decisionId: notice.choices?.decisionId ?? null,
      pictures: picturesWith(notice, detail),
      // The first line is what a phone's notification shows, and there the mention of anyone but
      // the two in the conversation is a number: it says everyone by name.
      draw: drawn(notice, new Map(), await accountsBeside(ctx, way.discord, idsNamed(detail))),
      open: serverWords(language).notice.open,
    });
    if (sent === "sent") {
      return { told: true };
    }
    if (sent === "out" && way.slack === null) {
      throw new PluginError("discord_out", "Discord takes no message of the bot's");
    }
  }
  const account = way.slack;
  if (account === null || notice.ofHr === true) {
    return { told: false };
  }
  // A decision of HR's put to someone by hand is answered in HR's thread: here it is a line.
  const { choices, ...line } = notice;
  const said: Notice = choices?.ofHr === true ? line : notice;
  const members = await membersIn(ctx, named, account.data.teamId);
  return inSlack(ctx, box, account, {
    personId: notice.personId,
    decisionId: said.choices?.decisionId ?? null,
    pictures: picturesWith(said, detail),
    draw: drawn(said, members, members),
    text: fallback(sentence),
  });
}

/**
 * The pictures a notice comes with: those put on a decision that waits, else those that came with
 * the words it says, a comment's, a verdict's or the closing words of a run.
 */
function picturesWith({ choices }: Notice, detail: Detail | null): Pictures | null {
  return choices === undefined
    ? (detail?.text?.pictures ?? null)
    : {
        source: { kind: "decision", id: choices.decisionId },
        files: picturesOf(choices.files),
      };
}

/**
 * Sends a message to an account in Slack, with the pictures Slack shows in it: asked again while
 * Slack reads a copy it was just given (ADR-0029), and answering those the message did not show,
 * which go after it.
 */
async function inSlack(
  ctx: PluginContext,
  box: PictureBox,
  account: LinkRecord,
  message: Omit<Direct, "open"> & { readonly text: string },
): Promise<{ readonly told: true; readonly share?: Share }> {
  const { pictures } = message;
  let shown =
    pictures === null
      ? []
      : await showPictures(ctx, box, account.data.teamId, pictures.source, pictures.files);
  let sent: { readonly channel: string; readonly ts: string | null } | null = null;
  for (let tried = 0; sent === null; tried += 1) {
    try {
      sent = await directly(ctx, account, message.text, message.draw(shown));
    } catch (error) {
      if (shown.length === 0 || !(error instanceof SlackError && REFUSED_BLOCKS.has(error.code))) {
        throw error;
      }
      const wait = SHOWN_WAITS_MS[tried];
      if (wait !== undefined && !ctx.signal.aborted) {
        // Slack is still reading a copy it was just given: asked again in a moment, it shows it.
        await pause(ctx.signal, wait);
        continue;
      }
      // Slack would not show a copy in the message: it is sent as it was before the pictures were
      // shown in it, and they follow it.
      if (pictures !== null) {
        ctx.log.warn(`${WHOSE[pictures.source.kind]} pictures were not shown in its message`, {
          code: `slack:${error.code}`,
          tries: tried + 1,
        });
        notShown(box, account.data.teamId, pictures.source, shown);
      }
      shown = [];
    }
  }
  const { channel, ts } = sent;
  // Where the message is, to draw it again once the decision is answered (ADR-0030).
  if (
    message.decisionId !== null &&
    ts !== null &&
    slackTs.safeParse(ts).success &&
    channelId.safeParse(channel).success
  ) {
    await ctx.records(asked).create({
      decisionId: message.decisionId,
      personId: message.personId,
      teamId: account.data.teamId,
      channelId: channel,
      ts,
      shown: shown.map(({ fileId, copy }) => ({ fileId, slackId: copy })),
    });
  }
  if (pictures === null) {
    return { told: true };
  }
  const { source } = pictures;
  const rest = toFollow(box, account.data.teamId, source, pictures.files, shown);
  return rest.length === 0
    ? { told: true }
    : { told: true, share: { teamId: account.data.teamId, channel, source, files: rest } };
}

/**
 * Sends each notice on to its member as they chose. Each one sent is put in `sent`, as
 * `<person>:<kind>`, and one found there already, by an earlier try of the same delivery, is
 * passed over, so that a retry tells nobody twice. Answers the pictures the messages sent did
 * not show, which go once the delivery is kept.
 */
async function tellAll(
  ctx: PluginContext,
  found: readonly Notice[],
  reach: Reach,
  origin: string | null,
  timeZone: string,
  fallbackLanguage: Language,
  sent: string[],
  box: PictureBox,
): Promise<Share[]> {
  const seen = new Set<string>(sent);
  const shares: Share[] = [];
  for (const notice of found) {
    const key = `${notice.personId}:${notice.under}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    const told = await tellChosen(ctx, notice, reach, origin, timeZone, fallbackLanguage, box);
    if (told.told) {
      sent.push(key);
    }
    if (told.share !== undefined) {
      shares.push(told.share);
    }
  }
  return shares;
}

/** The language of whom the console knows no language of: the workspace's, else the app's. */
async function fallbackLanguageOf(
  ctx: PluginContext,
  workspace: { readonly languageSet: boolean; readonly language: string },
): Promise<Language> {
  return workspace.languageSet
    ? languageOf(workspace.language)
    : (((await ctx.records("apps").list({ limit: 1 })).items[0]?.data.language as
        | Language
        | undefined) ?? "en");
}

/** What a delivery line says of a failure: a messenger's refusal, one asking to wait, or the console's. */
function describe(error: unknown): string {
  if (error instanceof SlackError) {
    return `slack:${error.code}`;
  }
  if (error instanceof DiscordError) {
    return `discord:${error.word}`;
  }
  const code = (error as { code?: unknown } | null)?.code;
  if (code === "rate_limited") {
    return "rate_limited";
  }
  if (code === "discord_out") {
    return "discord:401";
  }
  return typeof code === "string" ? `console:${code.slice(0, 80)}` : "failed";
}

/**
 * Hears one of the console's events and sends it on to whom the console told of it, once: never
 * to someone it woke itself, an agent account, which learned of it by that wake. What the event
 * is to an agent account's silence and its usage limit is kept whoever was told and whether or
 * not a messenger is connected.
 */
export async function onOwnWork(ctx: PluginContext, event: PluginHookEvent): Promise<void> {
  const before = await deliveryOf(ctx, event.id);
  if (before !== null && before.data.outcome !== "failed") {
    return;
  }
  // Whom an earlier try sent it to already, kept on its failed line.
  const sent: string[] = [...(before?.data.told ?? [])];
  const data = (event.data ?? {}) as Record<string, unknown>;
  const thing =
    typeof data.taskId === "string"
      ? data.taskId.slice(0, 64)
      : typeof data.decisionId === "string"
        ? data.decisionId.slice(0, 64)
        : null;
  const told = toldOf(event).filter((one) => !one.woken);
  const ofAgent = event.kind === "console:agent.state_changed";
  const agent = ofAgent ? await agentEventOf(ctx, event) : null;
  // Whom the console told of how the account stands: whom it reports to, as a rule.
  const whom = told.filter((one) => one.kind === "agent").map((one) => one.personId);
  let limit = NO_LIMIT;
  if (agent !== null) {
    limit = await followLimit(ctx, agent, whom);
    await followSilence(ctx, agent, limit, whom);
  }
  const reach = await reachOf(ctx);
  const box = pictureBox();
  let shares: Share[] = [];
  if (reachesNobody(reach)) {
    if (told.length > 0) {
      await deliver(ctx, event, "skipped", "not_connected", thing);
    } else if (ofAgent) {
      await deliver(ctx, event, "skipped", "nobody", thing);
    }
    return;
  }
  try {
    const workspace = await ctx.console.workspace();
    // By the decision, never by the task a decision's event names beside it.
    if (event.kind === "console:decision.answered" && typeof data.decisionId === "string") {
      await drawAnswered(
        ctx,
        data.decisionId.slice(0, 64),
        reach,
        workspace.url,
        await fallbackLanguageOf(ctx, workspace),
      );
    }
    const found = ofAgent
      ? agent === null
        ? []
        : noticesOfAgent(agent, limit, whom)
      : event.kind === "console:agent.sign_in_ending"
        ? await noticesOfSignIn(ctx, event, whom)
        : event.kind === PLUGIN_NOTIFIED
          ? noticesOfPlugin(event, workspace.url, told)
          : event.kind === DIRECTORY_CHANGED
            ? noticesOfDirectory(event, workspace.url, told)
            : await noticesOfBoard(ctx, event, workspace.url, told, workspace.categories);
    if (found.length > 0) {
      shares = await tellAll(
        ctx,
        found,
        reach,
        workspace.url,
        workspace.timeZone,
        await fallbackLanguageOf(ctx, workspace),
        sent,
        box,
      );
    }
    // Kept once whoever was to be told was, and where the console told nobody: the limit stands
    // as said either way, and the same one said again tells nothing.
    await limit.told();
    if (sent.length > 0) {
      await deliver(ctx, event, "sent", `told:${sent.length}`, thing);
    } else if (found.some((notice) => notice.ofHr !== true)) {
      // The console told someone: none of them has an account here, or all keep it out. What HR's
      // own thread asks in Slack is no miss of this.
      await deliver(ctx, event, "skipped", "unreached", thing);
    } else if (ofAgent || before !== null) {
      // For nobody: nothing is kept of what happened on a board. An agent account's line, which is
      // not listed, keeps the same delivery from being followed twice; a failed one is closed.
      await deliver(ctx, event, "skipped", "nobody", thing);
    }
  } catch (error) {
    await deliver(ctx, event, "failed", describe(error), thing, sent);
    throw error;
  }
  // The pictures a message did not show, once the event is kept as sent: a hook ended while they
  // go is not tried again, and sends no message twice.
  await sendPictures(ctx, box, shares);
}

/**
 * The console's events a member may be told of: those of the boards and of the agent accounts,
 * and two of no project, what a plugin has to say to members and how who is in is checked, which
 * a console from 0.8.2 hands a plugin that carries what it tells.
 */
export const OWN_WORK_EVENTS = [
  "task.created",
  "task.updated",
  "task.moved",
  "task.commented",
  "task.archived",
  "run.ended",
  "decision.raised",
  "decision.addressed",
  "decision.answered",
  "agent.state_changed",
  "agent.sign_in_ending",
  "plugin.notified",
  "workspace.directory_changed",
] as const;

export const ownWorkHooks: Readonly<Record<string, HookHandler>> = Object.fromEntries(
  OWN_WORK_EVENTS.map((kind) => [`console:${kind}`, onOwnWork]),
);

/**
 * A message's button pressed: what let the message through turned off, for the messengers, for
 * whoever pressed, answered within the press alone. Answers the words to say to them, or none where
 * nothing changed. A message sent before data version 4 names its kind as it was called then.
 */
export async function turnOff(
  ctx: PluginContext,
  personId: string,
  kind: string,
  language: Language,
): Promise<string | null> {
  const choice = NOTICE_CHOICES.find((known) => known === kind) ?? ON_BEFORE[kind];
  if (choice === undefined) {
    return null;
  }
  const before = await choiceOf(ctx, personId);
  await saveChoice(ctx, personId, {
    off: NOTICE_CHOICES.filter((known) => known === choice || before.off.includes(known)),
  });
  const words = serverWords(language).notice;
  const workspace = await ctx.console.workspace().catch(() => null);
  const page =
    workspace?.url === null || workspace?.url === undefined
      ? words.choose
      : link(`${workspace.url}/plugins/messenger/notifications`, words.choose);
  return words.turnedOff(words.kinds[choice], page);
}

/**
 * The day whose message is due at a moment: today once its time has come in the zone, else
 * yesterday, so that a time later than the job's last run of a day is reached early the next.
 */
export function dueDay(now: Date, timeZone: string, at: string): string {
  const clock = clockIn(now, timeZone);
  return clock.time >= at ? clock.day : clockIn(new Date(now.getTime() - 86_400_000), timeZone).day;
}

/** Every record a query finds, a page at a time. */
async function everyOne<T>(
  list: (after: string | undefined) => Promise<{
    readonly items: readonly PluginRecord<T>[];
    readonly after?: string | null;
  }>,
): Promise<PluginRecord<T>[]> {
  const all: PluginRecord<T>[] = [];
  let after: string | undefined;
  for (let page = 0; page < 50; page += 1) {
    const read = await list(after);
    all.push(...read.items);
    after = read.after ?? undefined;
    if (after === undefined || read.items.length === 0) {
      break;
    }
  }
  return all;
}

/** The kind a line was kept as: one kept before data version 4 names it as it was called then. */
function lineKind(kind: string): NoticeKind {
  return NOTICE_KINDS.find((known) => known === kind) ?? ON_BEFORE[kind] ?? "changed";
}

/**
 * What stands first in a day's message: a decision waiting, an agent account that stands
 * otherwise or a directory of who is in, a task given to the person, ready for them, up for their
 * verdict or back from one, or put up for their look, a comment that names them, what a plugin
 * has to say to them and a decision of theirs answered, then everything else.
 */
function rankOf(entry: Entry): number {
  const kinds = new Set(entry.lines.map((line) => line.kind));
  if (kinds.has("decision")) {
    return 0;
  }
  if (kinds.has("agent") || kinds.has(ADMINISTRATORS_KIND)) {
    return 1;
  }
  const stands = entry.lines.findLast((line) => line.kind === "moved")?.what.to ?? null;
  return kinds.has("assigned") ||
    kinds.has("ready") ||
    kinds.has("review") ||
    kinds.has("mentioned") ||
    kinds.has("plugin") ||
    kinds.has("answered") ||
    stands === IN_REVIEW
    ? 2
    : 3;
}

/**
 * A day's lines as the things they are about, each thing once with everything that happened to
 * it: a task by its key and number, a decision by its address, an agent account by its name. What
 * waits on the person stands first, and within that what happened last, `most` things in all and
 * the rest a count. A line kept by 0.4, which has its sentence alone, is a thing of its own, said
 * as it was.
 */
export function dayBlocks(
  language: Language,
  kept: readonly PluginRecord<WaitingData>[],
  origin: string | null,
  timeZone: string,
  members: Members,
  most: number = DAY_THINGS_AT_MOST,
): { readonly blocks: Block[]; readonly title: string } {
  const words = serverWords(language).notice;
  const things = new Map<
    string,
    { url: string | null; lines: Line[]; at: string; said: string | null }
  >();
  for (const record of kept) {
    const { what, url, at, text } = record.data;
    const kind = lineKind(record.data.kind);
    // A decision is one thing by its address, asked and answered; an agent account by its name;
    // a directory by its provider; a plugin's notice by the plugin and its name; a leave by its
    // kind and days, its page being every leave's.
    const key =
      what === undefined
        ? `line:${record.id}`
        : what.ref !== null
          ? `task:${what.ref}`
          : kind === "agent"
            ? `agent:${what.title}`
            : kind === ADMINISTRATORS_KIND
              ? `directory:${what.from ?? ""}`
              : kind === "plugin"
                ? `plugin:${what.from ?? ""}:${what.title}`
                : what.from === LEAVE
                  ? `leave:${what.title}`
                  : `decision:${url ?? what.title}`;
    const thing = things.get(key) ?? { url, lines: [], at, said: null };
    if (what === undefined) {
      thing.said = text;
    } else {
      thing.lines.push({ kind, what });
    }
    thing.url = url ?? thing.url;
    // The lines come in the order they were kept: the one read last is the thing's latest.
    thing.at = at;
    things.set(key, thing);
  }
  const ordered = [...things.values()].sort(
    (a, b) =>
      (a.said === null ? rankOf(a) : 3) - (b.said === null ? rankOf(b) : 3) ||
      (a.at < b.at ? 1 : a.at > b.at ? -1 : 0),
  );
  const shown = ordered.slice(0, most);
  const more = ordered.length - shown.length;
  const title = words.dayTitle(String(ordered.length));
  return {
    title,
    blocks: [
      section(`*${safe(title)}*`),
      ...shown.map((thing) =>
        section(
          thing.said === null
            ? entryMarkup(language, thing, DAY_QUOTES, timeZone, members)
            : thing.url === null
              ? safe(thing.said)
              : `${safe(thing.said)} (${link(thing.url, words.open)})`,
        ),
      ),
      ...(more > 0 ? [context(words.more(String(more)))] : []),
      ...(origin === null
        ? []
        : [context(link(`${origin}/plugins/messenger/notifications`, words.choose))]),
    ],
  };
}

/**
 * One person's message of the day, in the messenger they are told in, or in Slack where their
 * account at Discord takes none: at Discord as many things as one message there holds.
 */
async function sendDay(
  ctx: PluginContext,
  way: Way,
  personId: string,
  kept: readonly PluginRecord<WaitingData>[],
  language: Language,
  workspace: { readonly url: string | null; readonly timeZone: string },
): Promise<void> {
  const actors = kept.map((record) => record.data.what?.actorId);
  const drawn = (members: Members, most?: number) =>
    dayBlocks(language, kept, workspace.url, workspace.timeZone, members, most);
  if (way.first === "discord" && way.discord !== null) {
    let most = DAY_THINGS_AT_MOST;
    const members = await accountsBeside(ctx, way.discord, actors);
    let blocks = drawn(members, most).blocks;
    while (most > 1 && !fits(blocks)) {
      most -= 1;
      blocks = drawn(members, most).blocks;
    }
    const sent = await sendDirect(ctx, pictureBox(), way.discord, {
      personId,
      decisionId: null,
      pictures: null,
      draw: () => blocks,
      open: serverWords(language).notice.open,
    });
    if (sent === "sent") {
      return;
    }
    if (sent === "out" && way.slack === null) {
      throw new PluginError("discord_out", "Discord takes no message of the bot's");
    }
  }
  if (way.slack === null) {
    return;
  }
  const { teamId } = way.slack.data;
  const { title, blocks } = drawn(await membersIn(ctx, actors, teamId));
  await directly(ctx, way.slack, fallback(title), blocks);
}

/**
 * The day's message of each person who chose one, once their time has come and once for that day,
 * whether or not anything waited then: what was kept since, a thing at a time, twenty at most and
 * the rest as a count, so that a line kept after the day's time waits for the next. The lines of
 * someone who since chose to be told at once are sent at the next run. The job runs every five
 * minutes, and most runs end having read who chose a day's message and what waits, and written
 * nothing: nobody's time has come, and nothing waits for someone told at once.
 */
async function sendDays(ctx: PluginContext): Promise<void> {
  const reach = await reachOf(ctx);
  if (reachesNobody(reach)) {
    return;
  }
  const workspace = await ctx.console.workspace();
  const now = ctx.now();
  const dueOf = (at: string) => dueDay(now, workspace.timeZone, at);
  const daily = new Map(
    (
      await everyOne<PreferenceData>((after) =>
        ctx.records(preferences).list({
          where: { cadence: "daily" },
          limit: 200,
          ...(after === undefined ? {} : { after }),
        }),
      )
    ).map((record) => [record.data.personId, record]),
  );
  /** Whether a person's message is due: their day's time has come unsent, or they are told at once. */
  const due = (personId: string) => {
    const choice = daily.get(personId)?.data;
    return choice === undefined || (choice.sentOn ?? "") < dueOf(choice.at);
  };
  const lines = new Map<string, PluginRecord<WaitingData>[]>();
  for (const record of await everyOne<WaitingData>((after) =>
    ctx.records(waiting).list({
      order: { field: "at" },
      limit: 200,
      ...(after === undefined ? {} : { after }),
    }),
  )) {
    lines.set(record.data.personId, [...(lines.get(record.data.personId) ?? []), record]);
  }
  // A day passed for whoever chose a day's message and had nothing waiting: the next line waits.
  for (const [personId, record] of daily) {
    if (due(personId) && !lines.has(personId)) {
      await ctx.records(preferences).update(record.id, { sentOn: dueOf(record.data.at) });
    }
  }
  const fallbackLanguage = await fallbackLanguageOf(ctx, workspace);
  for (const [personId, kept] of lines) {
    if (!due(personId)) {
      continue;
    }
    const way = await messengersOf(ctx, reach, personId, (await choiceOf(ctx, personId)).to, null);
    if (way.first !== null) {
      const language = await languageOfPerson(ctx, personId, fallbackLanguage);
      try {
        await sendDay(ctx, way, personId, kept, language, workspace);
      } catch (error) {
        ctx.log.warn("a day's message did not go", { code: describe(error) });
        continue;
      }
    }
    for (const record of kept) {
      await ctx.records(waiting).archive(record.id);
    }
    const choice = daily.get(personId);
    if (choice !== undefined) {
      await ctx.records(preferences).update(choice.id, { sentOn: dueOf(choice.data.at) });
    }
  }
}

export const day: JobDefinition = {
  about:
    "Sends each person who chose one their message of the day, within five minutes of their time.",
  // The least a job may run at. A person's time is to the minute, and a job with no `at` is not
  // held to the clock: its runs fall wherever the first one did, so that an hourly one sent a
  // message chosen for 09:00 at 09:47. The next run is a period after the time the last was due.
  every: "PT5M",
  async run(ctx) {
    await sendDays(ctx);
  },
};

/**
 * Tells those the console told of an agent account how it stands now, each as they chose, at
 * once or in the day's message. Answers `gone` for an account that left, else whoever is left
 * to tell, the first of them the one no messenger took the message for.
 */
async function tellKept(
  ctx: PluginContext,
  accountId: string,
  whom: readonly string[],
  stands: Pick<Happened, "from" | "to">,
  reach: Reach,
  workspace: { readonly url: string | null; readonly timeZone: string },
  fallbackLanguage: Language,
): Promise<"gone" | readonly string[]> {
  const account = await ctx.console.people.get(accountId);
  if (account === null || account.status !== "active") {
    return "gone";
  }
  const title = account.handle ?? account.name ?? account.login;
  for (const [index, personId] of whom.entries()) {
    try {
      await tellChosen(
        ctx,
        agentNotice(personId, title, stands),
        reach,
        workspace.url,
        workspace.timeZone,
        fallbackLanguage,
      );
    } catch (error) {
      ctx.log.warn("how an agent account stands was not sent on", { code: describe(error) });
      return whom.slice(index);
    }
  }
  return [];
}

/**
 * Tells what is told once it lasted, to whom the console told of it when it began: an agent
 * account that has gone unheard for half an hour, once, with what to look at; and one that has
 * run again for ten minutes, once, after such a silence or after its usage limit, and once for
 * both where it was silent within its limit. Each as they chose, at once or in the day's
 * message. An account that left is put away. A message that did not go is tried at the next
 * run, for whoever was not told yet. Most runs read what is kept, find nothing due and write
 * nothing.
 */
async function tellLasting(ctx: PluginContext): Promise<void> {
  const now = ctx.now();
  const lasted = (since: string) => now.getTime() - Date.parse(since);
  const due = (
    await everyOne<SilenceData>((after) =>
      ctx.records(silences).list({ limit: 200, ...(after === undefined ? {} : { after }) }),
    )
  ).filter(({ data }) =>
    data.backAt !== null
      ? lasted(data.backAt) >= BACK_AFTER_MS
      : data.toldAt === null && lasted(data.since) >= UNHEARD_AFTER_MS,
  );
  const limited = await everyOne<LimitData>((after) =>
    ctx.records(limits).list({ limit: 200, ...(after === undefined ? {} : { after }) }),
  );
  const back = limited.filter(
    ({ data }) => data.backAt !== null && lasted(data.backAt) >= BACK_AFTER_MS,
  );
  if (due.length === 0 && back.length === 0) {
    return;
  }
  const reach = await reachOf(ctx);
  if (reachesNobody(reach)) {
    return;
  }
  const workspace = await ctx.console.workspace();
  const fallbackLanguage = await fallbackLanguageOf(ctx, workspace);
  const within = new Set(limited.map((record) => record.data.personId));
  for (const record of due) {
    const returned = record.data.backAt !== null;
    // Heard from again within a usage limit: the limit's own return says that it runs again.
    if (returned && within.has(record.data.personId)) {
      await ctx.records(silences).archive(record.id);
      continue;
    }
    const left = await tellKept(
      ctx,
      record.data.personId,
      record.data.tell,
      { from: returned ? UNHEARD : null, to: returned ? RUNNING : UNHEARD },
      reach,
      workspace,
      fallbackLanguage,
    );
    if (left !== "gone" && left.length > 0) {
      // Whoever was told is taken off, so that the next run tells the rest alone.
      if (left.length < record.data.tell.length) {
        await ctx.records(silences).update(record.id, { tell: [...left] });
      }
      continue;
    }
    // Marked whoever was told, nobody among them: a silence is told once, or never.
    if (left === "gone" || returned) {
      await ctx.records(silences).archive(record.id);
    } else {
      await ctx.records(silences).update(record.id, { toldAt: now.toISOString(), tell: [] });
    }
  }
  for (const record of back) {
    const left = await tellKept(
      ctx,
      record.data.personId,
      record.data.tell,
      { from: USAGE_LIMIT, to: RUNNING },
      reach,
      workspace,
      fallbackLanguage,
    );
    if (left === "gone" || left.length === 0) {
      await ctx.records(limits).archive(record.id);
    } else if (left.length < record.data.tell.length) {
      await ctx.records(limits).update(record.id, { tell: [...left] });
    }
  }
}

export const unheard: JobDefinition = {
  about:
    "Sends on that an agent account was unheard for half an hour, and that one runs again after that or after its usage limit.",
  every: "PT5M",
  async run(ctx) {
    await tellLasting(ctx);
  },
};
