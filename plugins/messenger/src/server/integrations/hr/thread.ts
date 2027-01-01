// HR's leave told in Slack, from HR's events alone (ADR-0008, point 4): a request opens a group
// conversation of the person and whoever decides, its first message the request in the person's
// name and picture (ADR-0009), each step a message threaded under it that asks those the decision
// is addressed to, with buttons that answer it for whoever presses; every answer, given here or on
// the board, closes its step and is said in the thread; an approval goes to the channels the
// routes name; a cancellation strikes the request through, where it was said, under the same name.
// A decision's address is never written where someone it does not reach reads it: the buttons
// answer, and the link is to each reader's own decisions on the console. A thread is told in one
// workspace (ADR-0014): the one the request was made in, else the first the person has an account
// in, the default first; a decider who has no account there is asked directly in a workspace they
// have one in; a channel is told only of someone who has an account in its workspace.
// At Discord a request has no thread, which whoever keeps a server could read: there a decision is
// asked and what became of the request is said in a direct message (`notices.ts`), and the
// channels a route names there are told as Slack's are (`discord/channels.ts`).
import {
  type HookHandler,
  type OtherPlugin,
  type PluginContext,
  type PluginHookEvent,
  type PluginRecord,
  satisfiesRange,
} from "@skillcdn/console/plugin";
import { type Language, languageOf } from "../../../shared/contracts.js";
import {
  type LinkData,
  type PostData,
  routes,
  type StepData,
  type ThreadData,
  threads,
} from "../../collections.js";
import { DiscordError } from "../../discord/api.js";
import {
  strikeInChannels,
  type ToldThere,
  tellChannels as tellThere,
} from "../../discord/channels.js";
import { discordSends } from "../../discord/direct.js";
import { connectedServers } from "../../discord/store.js";
import { tellOfLeave } from "../../notices.js";
import { languageOfPerson } from "../../people.js";
import { channelNow, sharedOutside } from "../../routes.js";
import { bot, isTokenGone, SlackError, slack, textOf } from "../../slack/api.js";
import {
  type Block,
  clean,
  context,
  decide,
  fallback,
  link,
  mention,
  paragraph,
  safe,
  section,
  strike,
} from "../../slack/blocks.js";
import {
  accountIn,
  appOf,
  type ConnectionRecord,
  connectionsOf,
  deliver,
  deliveryOf,
  type LinkRecord,
  type Links,
  linksOf,
} from "../../store.js";
import { serverWords } from "../../words.js";
import {
  HR,
  HR_VERSIONS,
  type HrPerson,
  hrGranted,
  hrOf,
  type LeaveKind,
  type LeaveOutcome,
  nameIn,
  type RequestView,
  readKinds,
  readRequest,
  refusalCode,
} from "./contract.js";
import { daysOf, spanOf } from "./texts.js";

/** HR's leave events this module tells, in the order HR's contract gives them. */
export const LEAVE_EVENTS = [
  "leave-requested",
  "leave-advanced",
  "leave-approved",
  "leave-rejected",
  "leave-returned",
  "leave-cancelling",
  "leave-cancelled",
  "leave-kept",
] as const;
type LeaveEvent = (typeof LEAVE_EVENTS)[number];

/** A group conversation holds eight people at most, as Slack opens one. */
const MEMBERS_AT_MOST = 8;
/** Those a step asks outside the conversation are asked by a direct message each, ten at most. */
const DMS_AT_MOST = 10;

type ThreadRecord = PluginRecord<ThreadData>;

/** What a delivery keeps on its line once its event's line is said in the request's thread. */
const LINE = "line";

/** What one event's telling reads once: the request, its kinds' names, the links of its people. */
interface Telling {
  readonly ctx: PluginContext;
  /**
   * What this delivery said that cannot be said again unseen, an earlier try's from its failed
   * line and this try's as it says it: `LINE`. A try that follows a failure says none of it twice.
   */
  readonly said: string[];
  /** The workspaces the app is installed in, the default first. */
  readonly connected: readonly ConnectionRecord[];
  readonly view: RequestView;
  readonly kinds: readonly LeaveKind[];
  /** The accounts of the request's people, by person and then by workspace. */
  readonly links: Links;
  readonly consoleUrl: string | null;
  readonly fallbackLanguage: Language;
}

/** A person's name, else their login; someone the console erased by the word for one in the message's language. */
function nameOf(person: HrPerson, language: string): string {
  if (person.erased === true) {
    return serverWords(language).removedMember;
  }
  return person.name !== null && person.name.trim().length > 0 ? person.name : person.login;
}

/** A line of a message: its markup in its workspace, and its text where blocks are not read. */
interface Said {
  readonly markup: string;
  readonly text: string;
}

/**
 * A person as a message in a workspace says them: mentioned where they have an account there,
 * which Slack writes by the name it knows them by, and which tells them where they are in the
 * conversation or the channel; else by name. An agent account has no account read here, the
 * console waking it itself, so it is named and never mentioned.
 */
function named(
  telling: Telling,
  language: string,
  person: HrPerson,
  teamId: string | null,
): string {
  const account = accountIn(telling.links, person.id, teamId);
  return account === undefined
    ? safe(clean(nameOf(person, language), 200))
    : mention(account.data.memberId);
}

/** A sentence about a person, said in a workspace. */
function saying(
  telling: Telling,
  language: string,
  person: HrPerson,
  teamId: string | null,
  sentence: (name: string) => string,
): Said {
  return {
    markup: sentence(named(telling, language, person, teamId)),
    text: sentence(clean(nameOf(person, language), 200)),
  };
}

/**
 * A sentence about who decided, said in a workspace; with no name where HR names nobody, or someone
 * erased since: what was decided is what the reader is told, and nobody is left to ask about it.
 */
function sayingWho(
  telling: Telling,
  language: string,
  person: HrPerson | null,
  teamId: string | null,
  sentence: (name: string | null) => string,
): Said {
  return person === null || person.erased === true
    ? plainly(sentence(null))
    : saying(telling, language, person, teamId, sentence);
}

/** A sentence that names nobody. */
function plainly(text: string): Said {
  return { markup: safe(text), text };
}

function kindNameOf(telling: Telling, language: string): string {
  const kind = telling.kinds.find((candidate) => candidate.key === telling.view.request.type);
  return kind === undefined ? telling.view.request.type : nameIn(kind.name, language, kind.key);
}

function spanText(telling: Telling, language: string): string {
  const request = telling.view.request;
  return spanOf(request.from, request.to, request.part, language);
}

/** The person whose leave it is, as Slack shows them in a workspace where they have an account. */
function ownerLink(telling: Telling, teamId: string | null): LinkRecord | undefined {
  return accountIn(telling.links, telling.view.person.id, teamId);
}

/**
 * A person's account where they are told directly: in the workspace given, else in the first they
 * have one in, the default first.
 */
function homeAccount(
  telling: Telling,
  personId: string,
  teamId: string | null,
): LinkRecord | undefined {
  return (
    accountIn(telling.links, personId, teamId) ??
    telling.connected
      .map((connection) => accountIn(telling.links, personId, connection.data.teamId))
      .find((account) => account !== undefined)
  );
}

/**
 * The workspace a request's thread is told in: the one it was made in where the person has an
 * account there, else the first they have one in, the default first; else the first any of its
 * deciders has one in; none where nobody is in Slack.
 */
function threadTeam(telling: Telling, madeIn: string | null): string | null {
  const teams = telling.connected.map((connection) => connection.data.teamId);
  const order = madeIn !== null && teams.includes(madeIn) ? [madeIn, ...teams] : teams;
  const view = telling.view;
  const own = order.find((teamId) => ownerLink(telling, teamId) !== undefined);
  if (own !== undefined) {
    return own;
  }
  const deciders = [...view.asked, ...view.line.flatMap((step) => step.deciders)];
  return (
    order.find((teamId) =>
      deciders.some((person) => accountIn(telling.links, person.id, teamId) !== undefined),
    ) ?? null
  );
}

/** A message in someone's name and picture, under the app's mark (ADR-0009). */
function inNameOf(account: LinkData | undefined): Record<string, string> {
  if (account === undefined) {
    return {};
  }
  return {
    username: clean(account.name, 80),
    ...(account.image === null ? {} : { icon_url: account.image }),
  };
}

/** The request's own message: what, when, why, in the person's language. */
function requestBlocks(
  telling: Telling,
  language: Language,
  asPerson: boolean,
  struck: boolean,
  teamId: string | null,
): { readonly blocks: Block[]; readonly text: string } {
  const words = serverWords(language);
  const request = telling.view.request;
  const title = asPerson
    ? plainly(words.thread.title)
    : saying(telling, language, telling.view.person, teamId, words.thread.requestedBy);
  const what = `${safe(kindNameOf(telling, language))} · ${safe(spanText(telling, language))} · ${safe(daysOf(request.days, language))}`;
  const lines = [`*${title.markup}*`, what];
  const reason = paragraph(request.reason, 2000);
  if (reason.length > 0) {
    lines.push(`*${words.thread.reason}*: ${safe(reason)}`);
  }
  const body = lines.join("\n");
  const notes: string[] = [];
  if (telling.view.recordedBy !== null) {
    notes.push(words.thread.recordedBy(named(telling, language, telling.view.recordedBy, teamId)));
  }
  if (request.late) {
    notes.push(words.thread.late);
  }
  if (struck) {
    notes.push(words.thread.closedCancelled);
  }
  const blocks: Block[] = [section(struck ? strike(body) : body)];
  if (notes.length > 0) {
    blocks.push(context(...notes));
  }
  const text = fallback(
    `${title.text}: ${kindNameOf(telling, language)}, ${spanText(telling, language)}`,
  );
  return { blocks, text };
}

/**
 * A request's thread. Where the submission kept its workspace while the hook began a thread at the
 * same time, the one that holds a conversation or steps is the thread, the other an empty note.
 */
async function threadOf(ctx: PluginContext, requestId: string): Promise<ThreadRecord | null> {
  const page = await ctx.records(threads).list({ where: { thing: requestId }, limit: 5 });
  const own = page.items.filter((record) => record.data.plugin === HR);
  return (
    own.find((record) => record.data.channelId !== null || record.data.steps.length > 0) ??
    own[0] ??
    null
  );
}

async function post(
  ctx: PluginContext,
  teamId: string,
  params: Readonly<Record<string, unknown>>,
): Promise<string> {
  const answer = await slack(
    ctx,
    "chat.postMessage",
    { unfurl_links: false, unfurl_media: false, ...params },
    bot(teamId),
  );
  const ts = textOf(answer, "ts");
  if (ts === null) {
    throw new SlackError("no_ts", "chat.postMessage");
  }
  return ts;
}

/**
 * Changes a message written before, in its workspace while the app is still installed there: a
 * workspace taken away since keeps what was written, and the rest of the telling goes on.
 */
async function update(
  telling: Telling,
  teamId: string | null,
  channel: string,
  ts: string,
  text: string,
  blocks: readonly Block[],
): Promise<void> {
  if (
    teamId === null ||
    !telling.connected.some((connection) => connection.data.teamId === teamId)
  ) {
    return;
  }
  try {
    await slack(telling.ctx, "chat.update", { channel, ts, text, blocks }, bot(teamId));
  } catch (error) {
    // A message someone deleted is not there to change, nor one of a workspace whose token is gone.
    if (
      !(error instanceof SlackError && error.code === "message_not_found") &&
      !isTokenGone(error)
    ) {
      throw error;
    }
  }
}

/** The conversation and the request's first message, made once; the thread as it stands. */
async function ensureThread(telling: Telling): Promise<ThreadRecord> {
  const { ctx, view } = telling;
  const found = await threadOf(ctx, view.id);
  if (
    found !== null &&
    (found.data.rootTs !== null || (found.data.channelId === null && found.data.steps.length > 0))
  ) {
    return found;
  }
  const language = await languageOfPerson(ctx, view.person.id, telling.fallbackLanguage);
  const teamId = threadTeam(telling, found?.data.teamId ?? null);
  const owner = ownerLink(telling, teamId);
  const ordered = [view.person, ...view.asked, ...view.line.flatMap((step) => step.deciders)];
  const members: string[] = [];
  for (const person of ordered) {
    const account = accountIn(telling.links, person.id, teamId);
    if (
      account !== undefined &&
      !members.includes(account.data.memberId) &&
      members.length < MEMBERS_AT_MOST
    ) {
      members.push(account.data.memberId);
    }
  }
  const base: ThreadData = {
    plugin: HR,
    thing: view.id,
    personId: view.person.id,
    teamId: null,
    channelId: null,
    members,
    rootTs: null,
    rootAs: owner === undefined ? "app" : "person",
    language,
    steps: found?.data.steps ?? [],
    posts: found?.data.posts ?? [],
    state: "open",
  };
  if (members.length === 0 || teamId === null) {
    return found === null
      ? ctx.records(threads).create(base)
      : ctx.records(threads).update(found.id, base);
  }
  const opened = await slack(ctx, "conversations.open", { users: members.join(",") }, bot(teamId));
  const channelId = textOf(opened, "channel.id");
  if (channelId === null) {
    throw new SlackError("channel_not_found", "conversations.open");
  }
  const message = requestBlocks(telling, language, owner !== undefined, false, teamId);
  const rootTs = await post(ctx, teamId, {
    channel: channelId,
    text: message.text,
    blocks: message.blocks,
    ...inNameOf(owner?.data),
  });
  const data: ThreadData = { ...base, teamId, channelId, rootTs };
  return found === null
    ? ctx.records(threads).create(data)
    : ctx.records(threads).update(found.id, data);
}

/** The words of the console's link: each reader's own decisions, never one decision's address. */
function decisionsLink(telling: Telling, language: Language): string {
  const words = serverWords(language);
  return telling.consoleUrl === null
    ? words.decisions
    : link(`${telling.consoleUrl}/decisions`, words.decisions);
}

/**
 * The request as a direct message that asks it says it, the conversation not being there to say
 * it: whose leave, its kind and its days, in bold, and its reason; in the language of whom it
 * asks, the person mentioned where they have an account in the message's workspace.
 */
function requestLines(
  telling: Telling,
  language: Language,
  teamId: string,
): { readonly markup: string[]; readonly text: string } {
  const { view } = telling;
  const words = serverWords(language);
  const span = `${kindNameOf(telling, language)}, ${spanText(telling, language)}`;
  const reason = paragraph(view.request.reason, 2000);
  return {
    markup: [
      `*${words.thread.about(named(telling, language, view.person, teamId), safe(span))}*`,
      ...(reason.length > 0 ? [`*${words.thread.reason}*: ${safe(reason)}`] : []),
    ],
    text: words.thread.about(clean(nameOf(view.person, language), 200), span),
  };
}

/** A step as it was asked: the thread as it stands, and how many it asks were not asked in Slack. */
interface Asked {
  readonly thread: ThreadRecord;
  /** Those with an account in Slack beyond the ten a step asks directly: the console asks them. */
  readonly passed: number;
}

/** A delivery's note with how many a step passed over after it, where it passed any over. */
const withPassed = (note: string, passed: number): string =>
  passed > 0 ? `${note}:${passed}` : note;

/**
 * Asks a step's decision of those it is addressed to: in the thread, and directly where needed.
 * The step is kept once it is asked in the thread, and each direct message as it is sent, so that
 * a try after one put off part way asks nobody twice, and asks those the first did not reach.
 */
async function askStep(
  telling: Telling,
  thread: ThreadRecord,
  kind: StepData["kind"],
  decisionId: string | null,
): Promise<Asked> {
  const { ctx, view } = telling;
  const kept = thread.data.steps.find((step) => step.decisionId === decisionId);
  if (decisionId === null || kept?.closed === true) {
    return { thread, passed: 0 };
  }
  const asked = view.asked;
  const first = asked[0];
  const language =
    first === undefined
      ? thread.data.language
      : await languageOfPerson(ctx, first.id, thread.data.language);
  const words = serverWords(language);
  const teamId = thread.data.teamId;
  const inSlack = asked.filter((person) => homeAccount(telling, person.id, teamId) !== undefined);
  const outside = asked.filter((person) => !inSlack.includes(person));
  const inConversation = inSlack.filter((person) => {
    const account = accountIn(telling.links, person.id, teamId);
    return account !== undefined && thread.data.members.includes(account.data.memberId);
  });
  const beside = inSlack.filter((person) => !inConversation.includes(person));
  const direct = beside.slice(0, DMS_AT_MOST);
  // Those in the conversation are mentioned, which tells them; where none is, everyone asked is
  // said, mentioned where they have an account in its workspace and asked directly besides.
  const whom = inConversation.length > 0 ? inConversation : asked;
  const who = whom
    .map((person) => named(telling, language, person, teamId))
    .join(inConversation.length > 0 ? " " : ", ");
  const sentence = (names: string) =>
    asked.length === 0
      ? words.thread.askNobody
      : kind === "cancellation"
        ? words.thread.askCancel(names)
        : words.thread.ask(names);
  const ask = sentence(who);
  const askText = sentence(whom.map((person) => clean(nameOf(person, language), 200)).join(", "));
  const notes = [
    ...(outside.length > 0
      ? [
          words.thread.notInSlack(
            outside.map((person) => safe(clean(nameOf(person, language), 200))).join(", "),
          ),
        ]
      : []),
    words.thread.onConsole(decisionsLink(telling, language)),
  ];
  const buttons = decide(decisionId, {
    approve: words.thread.approve,
    reject: words.thread.reject,
  });
  const blocks: Block[] = [section(ask), buttons, context(...notes)];
  let step = kept;
  let standing = thread;
  if (step === undefined) {
    let ts: string | null = null;
    if (teamId !== null && thread.data.channelId !== null && thread.data.rootTs !== null) {
      ts = await post(ctx, teamId, {
        channel: thread.data.channelId,
        thread_ts: thread.data.rootTs,
        text: fallback(askText),
        blocks,
      });
    }
    step = {
      decisionId,
      kind,
      ts,
      asked: asked.map((person) => person.id).slice(0, 50),
      dms: [],
      closed: false,
    };
    standing = await ctx.records(threads).update(thread.id, {
      steps: [...thread.data.steps, step],
    });
  }
  for (const person of direct) {
    // In the thread's workspace where they have an account there, else in one they have.
    const account = homeAccount(telling, person.id, teamId);
    if (account === undefined || step.dms.length >= DMS_AT_MOST) {
      continue;
    }
    const dmTeam = account.data.teamId;
    const personal = await languageOfPerson(ctx, person.id, language);
    const own = serverWords(personal);
    const request = requestLines(telling, personal, dmTeam);
    const opened = await slack(
      ctx,
      "conversations.open",
      { users: account.data.memberId },
      bot(dmTeam),
    );
    const channel = textOf(opened, "channel.id");
    // Asked there by a try before this one: a conversation with one account is always the same.
    if (
      channel === null ||
      step.dms.some((dm) => dm.teamId === dmTeam && dm.channelId === channel)
    ) {
      continue;
    }
    const lines = [
      ...request.markup,
      kind === "cancellation"
        ? own.thread.askCancel(mention(account.data.memberId))
        : own.thread.ask(mention(account.data.memberId)),
    ];
    const dmTs = await post(ctx, dmTeam, {
      channel,
      text: fallback(request.text),
      blocks: [
        section(lines.join("\n")),
        decide(decisionId, { approve: own.thread.approve, reject: own.thread.reject }),
        context(own.thread.onConsole(decisionsLink(telling, personal))),
      ],
    });
    const reached: StepData = {
      ...step,
      dms: [...step.dms, { teamId: dmTeam, channelId: channel, ts: dmTs, language: personal }],
    };
    step = reached;
    standing = await ctx.records(threads).update(thread.id, {
      steps: standing.data.steps.map((one) => (one.decisionId === decisionId ? reached : one)),
    });
  }
  return { thread: standing, passed: beside.length - direct.length };
}

/**
 * Closes the steps still open, but one, saying how each ended where it asked: in the thread and
 * in each direct message, each in its own workspace.
 */
async function closeSteps(
  telling: Telling,
  thread: ThreadRecord,
  line: (language: Language, teamId: string | null) => Said,
  except: string | null = null,
): Promise<ThreadRecord> {
  const { ctx } = telling;
  const open = thread.data.steps.filter((step) => !step.closed && step.decisionId !== except);
  if (open.length === 0) {
    return thread;
  }
  for (const step of open) {
    if (step.ts !== null && thread.data.channelId !== null) {
      const said = line(thread.data.language, thread.data.teamId);
      await update(
        telling,
        thread.data.teamId,
        thread.data.channelId,
        step.ts,
        fallback(said.text),
        [section(said.markup)],
      );
    }
    for (const dm of step.dms) {
      // In the language it asked in, the request kept above how it ended: a direct message has
      // no conversation to say whose leave it was.
      const language = dm.language ?? thread.data.language;
      const said = line(language, dm.teamId);
      const request = requestLines(telling, language, dm.teamId);
      await update(
        telling,
        dm.teamId,
        dm.channelId,
        dm.ts,
        fallback(`${request.text} — ${said.text}`),
        [section([...request.markup, said.markup].join("\n"))],
      );
    }
  }
  const closed = thread.data.steps.map((step) =>
    open.some((candidate) => candidate.decisionId === step.decisionId)
      ? { ...step, closed: true }
      : step,
  );
  return ctx.records(threads).update(thread.id, { steps: closed });
}

/**
 * Says an event's line in the thread, as the app, in the person's language: once for a delivery,
 * so that a try after one that said it and then failed, a channel or a step put off, says it no
 * more.
 */
async function sayInThread(
  telling: Telling,
  thread: ThreadRecord,
  said: Said,
  note: string | null = null,
): Promise<void> {
  const teamId = thread.data.teamId;
  if (
    teamId === null ||
    thread.data.channelId === null ||
    thread.data.rootTs === null ||
    telling.said.includes(LINE)
  ) {
    return;
  }
  const words = serverWords(thread.data.language);
  const blocks: Block[] = [section(said.markup)];
  if (note !== null && note.trim().length > 0) {
    blocks.push(section(`*${words.thread.note}*: ${safe(paragraph(note, 2000))}`));
  }
  await post(telling.ctx, teamId, {
    channel: thread.data.channelId,
    thread_ts: thread.data.rootTs,
    text: fallback(said.text),
    blocks,
  });
  telling.said.push(LINE);
}

/** Who approved the step that closed last, as HR's line says it. */
function lastApprover(view: RequestView): HrPerson | null {
  const done = view.line.filter((step) => step.state === "done");
  return done.at(-1)?.approvedBy.at(-1) ?? view.decidedBy;
}

/** Who is out and when, the person as they are named where it is said, as a message's markup. */
function outLine(telling: Telling, language: Language, name: string): string {
  const kind = telling.view.typeShown === true ? safe(kindNameOf(telling, language)) : null;
  return serverWords(language).channel.theirs(name, safe(spanText(telling, language)), kind);
}

/** An approved leave as the channels at Discord are told of it, by the same rules as Slack's. */
const outThere = (telling: Telling): ToldThere => ({
  kind: "hr:leave-approved",
  plugin: HR,
  thing: telling.view.id,
  personId: telling.view.person.id,
  line: (language, name) => outLine(telling, language, name),
});

/**
 * The line a channel reads of an approved leave, in the route's language and under its name. A
 * channel is colleagues, so the kind is said only where HR shows it to them (ADR-0020), and who
 * recorded it for the person, which HR's calendar does not show them, is not said (ADR-0026).
 */
function channelLine(
  telling: Telling,
  data: Pick<PostData, "as" | "language" | "teamId">,
  struck: boolean,
): { readonly text: string; readonly blocks: Block[] } {
  const words = serverWords(data.language);
  const span = spanText(telling, data.language);
  const kind = telling.view.typeShown === true ? kindNameOf(telling, data.language) : null;
  const person = telling.view.person;
  const said: Said =
    data.as === "person"
      ? {
          markup: words.channel.mine(safe(span), kind === null ? null : safe(kind)),
          text: words.channel.mine(span, kind),
        }
      : {
          // Mentioned in the channel, which tells them their leave was told there.
          markup: outLine(
            telling,
            data.language,
            named(telling, data.language, person, data.teamId),
          ),
          text: words.channel.theirs(clean(nameOf(person, data.language), 200), span, kind),
        };
  const blocks: Block[] = [section(struck ? strike(said.markup) : said.markup)];
  if (struck) {
    blocks.push(context(words.channel.cancelled));
  }
  return { text: fallback(said.text), blocks };
}

/**
 * Tells the channels the routes name of an approved leave, each once: a channel of a workspace the
 * app is installed in, of someone who has an account in that workspace. A post is kept as it is
 * made, so that a try after one Slack put off at a later channel tells the earlier ones no more.
 */
async function tellChannels(
  telling: Telling,
  thread: ThreadRecord,
): Promise<{ thread: ThreadRecord; failed: string[] }> {
  const { ctx } = telling;
  const page = await ctx.records(routes).list({ where: { kind: "hr:leave-approved" }, limit: 50 });
  const teams = new Set(telling.connected.map((connection) => connection.data.teamId));
  const posts = [...thread.data.posts];
  const failed: string[] = [];
  let saved = thread;
  for (const route of page.items) {
    if (posts.some((kept) => kept.routeId === route.id) || posts.length >= 20) {
      continue;
    }
    const owner = ownerLink(telling, route.data.teamId);
    if (!teams.has(route.data.teamId) || owner === undefined) {
      continue;
    }
    const as = route.data.as === "person" && owner !== undefined ? "person" : "app";
    try {
      // Asked again before each telling: a channel shared since with another organization in
      // Slack is read by people nobody here governs (ADR-0026).
      if (sharedOutside(await channelNow(ctx, route.data.teamId, route.data.channelId))) {
        failed.push(`#${route.data.channelName}: shared_channel`);
        continue;
      }
    } catch (error) {
      if (error instanceof SlackError) {
        failed.push(`#${route.data.channelName}: ${error.code}`);
        continue;
      }
      throw error;
    }
    const line = channelLine(
      telling,
      { as, language: route.data.language, teamId: route.data.teamId },
      false,
    );
    try {
      const ts = await post(ctx, route.data.teamId, {
        channel: route.data.channelId,
        text: line.text,
        blocks: line.blocks,
        ...(as === "person" ? inNameOf(owner?.data) : {}),
      });
      posts.push({
        routeId: route.id,
        teamId: route.data.teamId,
        channelId: route.data.channelId,
        ts,
        as,
        language: route.data.language,
      });
      saved = await ctx.records(threads).update(thread.id, { posts });
    } catch (error) {
      // A channel gone or closed to the app is said on the delivery; the others are told.
      if (error instanceof SlackError) {
        failed.push(`#${route.data.channelName}: ${error.code}`);
        continue;
      }
      throw error;
    }
  }
  return { thread: saved, failed };
}

/** A thread record for a thing told without a conversation: an approval as written, say. */
async function bareThread(telling: Telling): Promise<ThreadRecord> {
  const found = await threadOf(telling.ctx, telling.view.id);
  if (found !== null) {
    return found;
  }
  return telling.ctx.records(threads).create({
    plugin: HR,
    thing: telling.view.id,
    personId: telling.view.person.id,
    teamId: null,
    channelId: null,
    members: [],
    rootTs: null,
    rootAs: "app",
    language: await languageOfPerson(telling.ctx, telling.view.person.id, telling.fallbackLanguage),
    steps: [],
    posts: [],
    state: "approved",
  });
}

/** Tells one event; answers what the delivery line says. */
async function tell(telling: Telling, event: LeaveEvent): Promise<string> {
  const { ctx, view } = telling;
  const request = view.request;
  switch (event) {
    case "leave-requested": {
      const asked = await askStep(
        telling,
        await ensureThread(telling),
        "approval",
        request.decisionId,
      );
      return asked.thread.data.channelId === null ? "nobody" : withPassed("thread", asked.passed);
    }
    case "leave-advanced": {
      let thread = await ensureThread(telling);
      thread = await closeSteps(
        telling,
        thread,
        (language, teamId) =>
          sayingWho(
            telling,
            language,
            lastApprover(view),
            teamId,
            serverWords(language).thread.closedApproved,
          ),
        request.decisionId,
      );
      const asked = await askStep(telling, thread, "approval", request.decisionId);
      return withPassed("next_step", asked.passed);
    }
    case "leave-approved": {
      const found = await threadOf(ctx, view.id);
      // Anyone may join a channel: it is told only where HR's calendar shows the leave to
      // everyone, never where HR keeps it to a team or to HR, nor where HR does not say (ADR-0026).
      const shown = view.shownToAll === true;
      let thread = found ?? (shown ? await bareThread(telling) : null);
      if (thread === null) {
        return "unshown";
      }
      if (found !== null) {
        const by = view.decidedBy ?? lastApprover(view);
        thread = await closeSteps(telling, thread, (language, teamId) =>
          sayingWho(telling, language, by, teamId, serverWords(language).thread.closedApproved),
        );
        await sayInThread(
          telling,
          thread,
          plainly(serverWords(thread.data.language).thread.approved),
        );
      }
      if (!shown) {
        await ctx.records(threads).update(thread.id, { state: "approved" });
        return "approved_unshown";
      }
      const told = await tellChannels(telling, thread);
      const there = await tellThere(ctx, outThere(telling));
      await ctx.records(threads).update(told.thread.id, { state: "approved" });
      const failed = [...told.failed, ...there.failed];
      return failed.length > 0
        ? `approved_partly:${failed.join(", ")}`
        : `approved:${told.thread.data.posts.length + there.done}`;
    }
    case "leave-rejected":
    case "leave-returned": {
      const thread = await threadOf(ctx, view.id);
      if (thread === null) {
        return "no_thread";
      }
      const closed = await closeSteps(telling, thread, (language, teamId) =>
        sayingWho(
          telling,
          language,
          view.decidedBy,
          teamId,
          event === "leave-rejected"
            ? serverWords(language).thread.closedRejected
            : serverWords(language).thread.closedReturned,
        ),
      );
      const words = serverWords(thread.data.language).thread;
      await sayInThread(
        telling,
        closed,
        sayingWho(
          telling,
          thread.data.language,
          view.decidedBy,
          closed.data.teamId,
          event === "leave-rejected" ? words.rejected : words.returned,
        ),
        request.note,
      );
      await ctx.records(threads).update(closed.id, {
        state: event === "leave-rejected" ? "rejected" : "returned",
      });
      return event === "leave-rejected" ? "rejected" : "returned";
    }
    case "leave-cancelling": {
      // Leave approved as it was written has no conversation yet: its cancellation opens one, of
      // the person and whoever decides it, so that the person reads what becomes of it.
      const thread = await ensureThread(telling);
      await sayInThread(
        telling,
        thread,
        plainly(serverWords(thread.data.language).thread.cancelling),
      );
      const asked = await askStep(telling, thread, "cancellation", request.cancelDecisionId);
      return withPassed("cancel_asked", asked.passed);
    }
    case "leave-cancelled": {
      const thread = await threadOf(ctx, view.id);
      if (thread === null) {
        return "no_thread";
      }
      const closed = await closeSteps(telling, thread, (language) =>
        plainly(serverWords(language).thread.closedCancelled),
      );
      if (closed.data.channelId !== null && closed.data.rootTs !== null) {
        const message = requestBlocks(
          telling,
          closed.data.language,
          closed.data.rootAs === "person",
          true,
          closed.data.teamId,
        );
        await update(
          telling,
          closed.data.teamId,
          closed.data.channelId,
          closed.data.rootTs,
          message.text,
          message.blocks,
        );
        await sayInThread(
          telling,
          closed,
          plainly(serverWords(closed.data.language).thread.cancelled),
        );
      }
      const refused: string[] = [];
      for (const kept of closed.data.posts) {
        const line = channelLine(telling, kept, true);
        try {
          await update(telling, kept.teamId, kept.channelId, kept.ts, line.text, line.blocks);
        } catch (error) {
          // A channel gone or closed to the app is said on the delivery, as at an approval; the
          // others are struck through.
          if (!(error instanceof SlackError)) {
            throw error;
          }
          const route = await ctx.records(routes).get(kept.routeId);
          const name = route === null ? kept.channelId : `#${route.data.channelName}`;
          refused.push(`${name}: ${error.code}`);
        }
      }
      const struck = closed.data.posts.length - refused.length;
      const there = await strikeInChannels(ctx, outThere(telling));
      refused.push(...there.failed);
      await ctx.records(threads).update(closed.id, { state: "cancelled" });
      return refused.length > 0
        ? `cancelled_partly:${refused.join(", ")}`
        : `cancelled:${struck + there.done + (closed.data.rootTs === null ? 0 : 1)}`;
    }
    case "leave-kept": {
      const thread = await threadOf(ctx, view.id);
      if (thread === null) {
        return "no_thread";
      }
      const closed = await closeSteps(telling, thread, (language) =>
        plainly(serverWords(language).thread.closedKept),
      );
      await sayInThread(telling, closed, plainly(serverWords(closed.data.language).thread.kept));
      return "kept";
    }
  }
}

/** What a telling answers of an event nothing was said of: nobody of it in Slack, or no thread. */
const UNSAID = new Set(["nobody", "no_thread", "unshown"]);
/** What it answers where channels hold it, whichever messenger they are in. */
const IN_CHANNELS = /^(approved|cancelled)(_partly:|:[1-9])/;

/**
 * How an event went, for its delivery's line: as the telling says it, but for one that said
 * nothing, or that speaks of a thread where Slack is connected nowhere and there is none. Of such a
 * one, what went is what its person was told at Discord, if they were.
 */
function wentAs(
  note: string,
  told: boolean,
  inSlack: boolean,
): readonly ["sent" | "skipped", string] {
  if (IN_CHANNELS.test(note) || (inSlack && !UNSAID.has(note))) {
    return ["sent", note];
  }
  if (told) {
    return ["sent", "told:1"];
  }
  return ["skipped", inSlack ? note : note.endsWith("unshown") ? "unshown" : "nothing_there"];
}

/** What each event comes to for whoever asked; none of what they did themselves, or waits yet. */
const OUTCOMES: Readonly<Partial<Record<LeaveEvent, LeaveOutcome>>> = {
  "leave-advanced": "advanced",
  "leave-approved": "approved",
  "leave-rejected": "rejected",
  "leave-returned": "returned",
  "leave-cancelled": "cancelled",
  "leave-kept": "kept",
};

/**
 * Tells whoever asked for the leave what became of it, where they are told at Discord, whose
 * thread in Slack says it to them otherwise; whether they were told. Leave recorded as approved
 * asked nobody anything, and its person is told nothing of it, as in Slack.
 */
async function tellPerson(telling: Telling, event: LeaveEvent): Promise<boolean> {
  const { ctx, view } = telling;
  const outcome = OUTCOMES[event];
  if (outcome === undefined || (outcome === "approved" && view.request.decisionId === null)) {
    return false;
  }
  const canceller = view.cancelledBy ?? null;
  if (outcome === "cancelled" && canceller?.id === view.person.id) {
    return false;
  }
  const by =
    outcome === "advanced"
      ? lastApprover(view)
      : outcome === "approved"
        ? (view.decidedBy ?? lastApprover(view))
        : outcome === "rejected" || outcome === "returned"
          ? view.decidedBy
          : outcome === "cancelled"
            ? canceller
            : null;
  return tellOfLeave(ctx, {
    personId: view.person.id,
    outcome,
    // Someone erased is no one to name, in whichever language it is read.
    by:
      by === null || by.erased === true
        ? null
        : { id: by.id, name: clean(nameOf(by, telling.fallbackLanguage), 200) },
    note: outcome === "rejected" || outcome === "returned" ? view.request.note : null,
    titleIn: (language) => `${kindNameOf(telling, language)}, ${spanText(telling, language)}`,
  });
}

function eventOf(kind: string): LeaveEvent | null {
  const name = kind.startsWith(`plugin:${HR}:`) ? kind.slice(`plugin:${HR}:`.length) : kind;
  return (LEAVE_EVENTS as readonly string[]).includes(name) ? (name as LeaveEvent) : null;
}

/**
 * What a delivery line says of a failure, as a code the page says in its reader's language:
 * Slack's refusal, Slack asking to wait, or the console's refusal.
 */
function describe(error: unknown): string {
  if (error instanceof SlackError) {
    return `slack:${error.code}`;
  }
  if (error instanceof DiscordError) {
    return `discord:${error.word}`;
  }
  const code = refusalCode(error);
  if (code === "rate_limited") {
    return "rate_limited";
  }
  return code === null ? "failed" : `console:${code}`;
}

/**
 * Of the people of a request, those who are told in Slack. An agent account is not (ADR-0017): the
 * console wakes it for what it is asked, and a message that names it, or one in a conversation it
 * is in, would wake it again, where it presses no button.
 */
async function toldInSlack(ctx: PluginContext, ids: readonly string[]): Promise<string[]> {
  const agents = new Set(
    (await ctx.console.people.list())
      .filter((person) => person.kind === "agent")
      .map((person) => person.id),
  );
  return ids.filter((id) => !agents.has(id));
}

/** Hears one of HR's leave events and tells it, once. */
export async function onLeaveEvent(ctx: PluginContext, event: PluginHookEvent): Promise<void> {
  const before = await deliveryOf(ctx, event.id);
  if (before !== null && before.data.outcome !== "failed") {
    return;
  }
  // What an earlier try said already, kept on its failed line.
  const said: string[] = [...(before?.data.told ?? [])];
  const leaveEvent = eventOf(event.kind);
  const data = event.data as { readonly requestId?: unknown } | null;
  const requestId =
    typeof data?.requestId === "string" && data.requestId.length <= 64 ? data.requestId : null;
  if (leaveEvent === null || requestId === null) {
    await deliver(ctx, event, "skipped", "not_leave", null);
    return;
  }
  const connected = await connectionsOf(ctx);
  // A route at Discord, and what a channel was told, stand while its server does, though nothing
  // can be written there now: the line then says which channel was not.
  if (connected.length === 0 && (await connectedServers(ctx)).length === 0) {
    await deliver(ctx, event, "skipped", "not_connected", requestId);
    return;
  }
  const hr: OtherPlugin | null = await hrOf(ctx);
  if (hr === null) {
    await deliver(ctx, event, "skipped", "no_capability", requestId);
    return;
  }
  if (!satisfiesRange(hr.version, HR_VERSIONS)) {
    await deliver(ctx, event, "skipped", `outside:${hr.version.slice(0, 40)}`, requestId);
    return;
  }
  let view: RequestView;
  try {
    view = await readRequest(hr, requestId);
  } catch (error) {
    const code = refusalCode(error);
    if (
      code === "plugin.forbidden" ||
      code === "plugin.not_found" ||
      code?.startsWith("plugin.hr.")
    ) {
      await deliver(ctx, event, "skipped", hrGranted(ctx) ? "hidden" : "no_grant", requestId);
      return;
    }
    await deliver(ctx, event, "failed", describe(error), requestId, said);
    throw error;
  }
  try {
    const kinds = await readKinds(hr).catch(() => []);
    // Everyone a message of it may name: who asks, who is asked, who decided and who recorded it.
    const people = [
      view.person,
      ...view.asked,
      ...view.line.flatMap((step) => [...step.deciders, ...step.approvedBy]),
      ...(view.decidedBy === null ? [] : [view.decidedBy]),
      ...(view.recordedBy === null ? [] : [view.recordedBy]),
    ];
    const workspace = await ctx.console.workspace();
    const telling: Telling = {
      ctx,
      said,
      connected,
      view,
      kinds,
      links: await linksOf(
        ctx,
        await toldInSlack(
          ctx,
          // Someone erased has no account to be told in, though theirs may be kept a moment longer.
          people.filter((person) => person.erased !== true).map((person) => person.id),
        ),
      ),
      consoleUrl: workspace.url,
      fallbackLanguage: workspace.languageSet
        ? languageOf(workspace.language)
        : ((await appOf(ctx))?.data.language ?? "en"),
    };
    const note = await tell(telling, leaveEvent);
    const told = await tellPerson(telling, leaveEvent);
    const [outcome, line] = wentAs(note, told, connected.length > 0);
    const reaches = connected.length > 0 || (await discordSends(ctx));
    await deliver(
      ctx,
      event,
      outcome,
      outcome === "skipped" && !reaches ? "not_connected" : line,
      requestId,
    );
  } catch (error) {
    await deliver(ctx, event, "failed", describe(error), requestId, said);
    throw error;
  }
}

/** The hooks on HR's leave events. */
export const leaveHooks: Readonly<Record<string, HookHandler>> = Object.fromEntries(
  LEAVE_EVENTS.map((name) => [`plugin:${HR}:${name}`, onLeaveEvent]),
);
