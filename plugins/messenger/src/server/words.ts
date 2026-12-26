// The words the server module puts in front of people, in English and Korean: what a command
// answers and what it refuses with, in the caller's language; what Slack shows, in the language
// of whoever reads it (the person a form or a refusal is for, the requester of a thread, the
// deciders a step asks, the route's for a channel); and the names the app takes in Slack. A Korean
// sentence that carries a name takes its particle from the console's helpers, as the console's
// own Korean does.
import { asObject, asSubject, asWay } from "@skillcdn/console/plugin";
import type { BrokenView, Language, NoticeChoice } from "../shared/contracts.js";
import type { LeaveOutcome } from "./integrations/hr/contract.js";

/** The parts of a day as hr spells them, in the words a message says them in. */
export type PartWord = "none" | "am" | "pm" | "q1" | "q2" | "q3" | "q4";

export interface ServerWords {
  readonly refused: {
    readonly noRole: string;
    readonly noAddress: string;
    readonly notHttps: (url: string) => string;
    readonly privateAddress: (url: string) => string;
    readonly noConfigToken: string;
    readonly configTokenGone: string;
    readonly notMade: string;
    readonly notConnected: string;
    readonly callerNotMatched: string;
    readonly sealFailed: (what: string) => string;
    readonly slackSaid: (error: string) => string;
    readonly slackWait: (seconds: string) => string;
    readonly unknownChannel: (channel: string) => string;
    readonly privateNotMember: (channel: string) => string;
    readonly sharedChannel: (channel: string) => string;
    readonly unknownRoute: string;
    readonly unknownPerson: string;
    readonly oauthStale: string;
    readonly oauthRefused: (error: string) => string;
    readonly appName: string;
    readonly botName: string;
    readonly icon: string;
    readonly appNameRefused: (message: string) => string;
    readonly botNameRefused: (message: string) => string;
    readonly unknownWorkspace: (team: string) => string;
    readonly workspaceNeeded: string;
    /** A workspace whose installation does not let the app send pictures, a decision's or a comment's. */
    readonly needsFiles: string;
    readonly tooManyWorkspaces: string;
    readonly orgInstall: string;
    readonly noPerson: string;
    readonly awaitingAccept: (name: string) => string;
    readonly notPending: (team: string) => string;
    readonly acceptIsAdministrators: string;
    readonly busy: string;
    readonly noticeAt: string;
    readonly noticeBoth: (kinds: string) => string;
    /** A messenger chosen where they have no account in it. */
    readonly noticeTo: (place: string) => string;
  };
  readonly said: {
    readonly appMade: (url: string) => string;
    readonly appUpdated: (url: string) => string;
    readonly installLink: (url: string) => string;
    readonly distribution: (url: string) => string;
    readonly removed: (name: string) => string;
    /** A broken workspace taken off the list, which the app is out of already. */
    readonly forgotten: (name: string) => string;
    readonly workspaceSaved: (name: string, isDefault: boolean, projects: string) => string;
    /** What a member chose: what is not sent on, when the rest is, and in which messenger, none where they have no account. */
    readonly notices: (kinds: string, when: string, where: string | null) => string;
    readonly noticesOff: (kinds: string) => string;
    readonly noticesAgent: string;
    readonly accepted: (name: string) => string;
    readonly answeredFor: (name: string) => string;
    readonly names: (app: string, bot: string, handle: string | null) => string;
    readonly icon: {
      readonly set: string;
      readonly manual: (url: string) => string;
      readonly notAccessible: string;
      readonly size: string;
      readonly format: string;
      readonly wait: string;
      readonly refused: (code: string) => string;
    };
    readonly disconnected: string;
    readonly disconnectedAppLeft: string;
    readonly testSent: (where: string) => string;
    readonly matched: (workspace: string, matched: string, unmatched: string) => string;
    readonly matchedOne: (name: string) => string;
    readonly notMatchedOne: (name: string) => string;
    readonly routeSaved: (id: string, channel: string) => string;
    readonly routeRemoved: (id: string) => string;
  };
  /** What happened to a workspace nothing can be sent to, and what brings it back. */
  readonly broken: Readonly<Record<BrokenView["why"], (name: string) => string>>;
  /** What `status` says is left to set up, a line for each step. */
  readonly next: {
    readonly address: string;
    readonly configToken: string;
    readonly app: string;
    readonly install: string;
    readonly accept: (names: string) => string;
    readonly acceptAsked: (names: string) => string;
    readonly hrRole: string;
    readonly noEmail: (count: string) => string;
    readonly noRoute: string;
    readonly ready: (shortcut: string | null) => string;
  };
  readonly app: {
    readonly name: string;
    readonly botName: string;
    readonly description: string;
    readonly shortcutName: string;
    readonly shortcutDescription: string;
    readonly test: string;
  };
  readonly form: {
    readonly title: string;
    readonly submit: string;
    readonly close: string;
    readonly kind: string;
    readonly from: string;
    readonly to: string;
    readonly toHint: string;
    /** The field of a part of a day, for a kind taken in halves, and for one taken in quarters. */
    readonly partHalf: string;
    readonly partQuarter: string;
    readonly partHint: string;
    readonly reason: string;
    readonly reasonRequired: string;
    readonly left: (list: string) => string;
    readonly toBeforeFrom: string;
    readonly failed: string;
    readonly noKinds: string;
    readonly notLinkedTitle: string;
    readonly notLinked: string;
    readonly notEnrolledTitle: string;
    readonly notEnrolled: string;
    readonly unavailableTitle: string;
    /** Where leave cannot be requested from now: Slack or Discord. */
    readonly unavailable: (from: string) => string;
  };
  /** One's upcoming leave on the form, and its cancellation, a form pushed over it. */
  readonly cancel: {
    readonly upcoming: string;
    readonly button: string;
    readonly states: Readonly<Record<"requested" | "returned" | "approved" | "cancelling", string>>;
    readonly more: (count: string, link: string | null) => string;
    readonly seeAll: string;
    readonly title: string;
    readonly submit: string;
    readonly back: string;
    readonly now: string;
    readonly decision: (names: string) => string;
    readonly decisionNobody: string;
    readonly cannot: string;
    readonly gone: string;
    readonly done: string;
    readonly asked: (names: string) => string;
    readonly askedNobody: string;
    /** HR took the cancellation and answered what the messenger could not read. */
    readonly sent: string;
    readonly failed: string;
  };
  readonly press: {
    readonly notYours: (link: string) => string;
    readonly answered: string;
    readonly failed: string;
  };
  readonly thread: {
    readonly title: string;
    readonly requestedBy: (name: string) => string;
    readonly recordedBy: (name: string) => string;
    readonly late: string;
    readonly reason: string;
    readonly ask: (who: string) => string;
    readonly askCancel: (who: string) => string;
    readonly askNobody: string;
    readonly notInSlack: (names: string) => string;
    readonly onConsole: (link: string) => string;
    readonly about: (name: string, span: string) => string;
    readonly approve: string;
    readonly reject: string;
    /**
     * How a step ended, said in place of its buttons, and in the thread: by whom HR names, or with
     * no name where it names nobody.
     */
    readonly closedApproved: (name: string | null) => string;
    readonly closedRejected: (name: string | null) => string;
    readonly closedReturned: (name: string | null) => string;
    /** A cancellation's step, rejected: the leave stands. */
    readonly closedKept: string;
    readonly closedCancelled: string;
    readonly approved: string;
    readonly rejected: (name: string | null) => string;
    readonly returned: (name: string | null) => string;
    readonly cancelling: string;
    readonly cancelled: string;
    readonly kept: string;
    readonly note: string;
  };
  readonly channel: {
    /** The kind is none where HR keeps it from colleagues. */
    readonly mine: (span: string, kind: string | null) => string;
    readonly theirs: (name: string, span: string, kind: string | null) => string;
    readonly cancelled: string;
  };
  readonly days: (count: string) => string;
  readonly parts: Readonly<Record<PartWord, string>>;
  readonly decisions: string;
  /** What the console told a member of, sent on in a direct message (ADR-0017). */
  readonly notice: {
    /** What a member turns off, as a button and a sentence name it. */
    readonly kinds: Readonly<Record<NoticeChoice, string>>;
    readonly nothing: string;
    readonly now: string;
    readonly daily: (at: string) => string;
    /**
     * What happened to a thing, in a few words that stand first: a message's first line, and an
     * entry's of a day's message. A move is its states, which need no words of their own.
     */
    readonly facts: {
      readonly assigned: string;
      readonly ready: string;
      /** A task whose run, the reader's, the console ended: ready again for that. */
      readonly ended: string;
      /**
       * A task up for the reader's verdict; and one back from review, passed, sent back to work
       * on, or out of it otherwise, the state it went to named.
       */
      readonly review: {
        readonly up: string;
        readonly passed: string;
        readonly back: string;
        readonly out: (state: string) => string;
      };
      readonly changed: (what: string) => string;
      /** A change of which the words name no field. */
      readonly changedSome: string;
      /** A comment, or the words of a verdict, that names the reader: one, or several. */
      readonly mentioned: string;
      readonly mentions: (count: string) => string;
      readonly commented: string;
      readonly comments: (count: string) => string;
      readonly archived: string;
      readonly decision: string;
      readonly answered: string;
      /** What became of a leave the reader asked for, or of its cancellation. */
      readonly leave: Readonly<Record<LeaveOutcome, string>>;
      readonly agent: (state: string) => string;
      /** What a plugin has to say to the reader, the plugin by its key, or none where it is not kept. */
      readonly plugin: (key: string | null) => string;
      /**
       * How the check of who is in stands, by what the console says of a directory: not read for
       * hours (`failing`), its grant taken back (`revoked`), not connected, connected, read
       * again; and what stands for a word a later console says.
       */
      readonly directory: Readonly<Record<string, string>>;
      readonly directoryOther: string;
    };
    /**
     * A directory of who is in, by the provider the console names it for, which is what a message
     * of it is about, and one of a provider a later console names; and what is said under one
     * that stands so, to whoever administers the console.
     */
    readonly directories: Readonly<Record<string, string>>;
    readonly directoryAny: string;
    readonly directoryHints: Readonly<Record<string, string>>;
    /**
     * Under a task whose run the console ended: for how many whole hours the run went unheard,
     * too long where they are not known, and that what it left is kept; and `again`, how to go on,
     * said of a task that is ready still.
     */
    readonly ended: (hours: number | null) => string;
    readonly again: string;
    /** Under an agent account whose sign-in to its product ends soon: what it does, and when. */
    readonly signIn: { readonly renews: string; readonly ends: string };
    /** Who did it, where more than two did. */
    readonly others: (name: string, count: string) => string;
    readonly fields: Readonly<Record<string, string>>;
    readonly states: Readonly<Record<string, string>>;
    readonly agentStates: Readonly<Record<string, string>>;
    /** What to look at where an agent account stands so, said under its name. */
    readonly agentHints: Readonly<Record<string, string>>;
    /**
     * What is said under an agent account its usage limit stopped: that it comes back by itself,
     * which ends before the moment the limit resets; the same where its product named no moment;
     * and how Slack writes that moment to each reader, in their own time zone.
     */
    readonly limit: {
      readonly resets: string;
      readonly unknown: string;
      /** The same of a limit in a window its product named: `5-hour`, `weekly`, `weekly fable`. */
      readonly resetsOf: (window: string) => string;
      readonly unknownOf: (window: string) => string;
      readonly moment: string;
    };
    /**
     * A decision that waits, answered in its message: the console's page for an answer in one's
     * own words, and what the message says once the presser answered.
     */
    readonly decide: {
      /** The button that opens the form of an answer in one's own words. */
      readonly own: string;
      /** The answer, once given: the reader's own, someone else's by name, or one of nobody named. */
      readonly yours: (option: string) => string;
      readonly theirs: (name: string, option: string) => string;
      readonly answer: (option: string) => string;
      /** A picture of its body, which the message names and the console shows. */
      readonly picture: (name: string) => string;
      /** The console's page, where a body longer than the message holds is read whole. */
      readonly more: string;
      /** The files put on it, by name, under it. */
      readonly files: (names: string) => string;
    };
    /**
     * The form of an answer in one's own words: its title, the answer and the note asked, its
     * buttons, and what it says of an answer it cannot take.
     */
    readonly own: {
      readonly title: string;
      readonly answer: string;
      readonly hint: string;
      readonly note: string;
      readonly submit: string;
      readonly close: string;
      readonly tooLong: string;
      readonly empty: string;
    };
    /**
     * What a message sent at once says of a thing beyond its line: a task's priority, due day and
     * state; what was and became of what changed, none where it was none; how many more lines of
     * a diff or a text the console shows; an answer's note.
     */
    readonly detail: {
      readonly priorities: Readonly<Record<string, string>>;
      /** A field of a task named before what it was and became. */
      readonly labels: Readonly<Record<string, string>>;
      readonly priority: (word: string) => string;
      readonly due: (day: string) => string;
      readonly none: string;
      readonly day: (month: number, date: number, year: number | null) => string;
      readonly moreLines: (count: string) => string;
      readonly note: string;
    };
    readonly open: string;
    readonly choose: string;
    readonly turnOff: (kind: string) => string;
    readonly turnedOff: (kind: string, page: string) => string;
    readonly dayTitle: (count: string) => string;
    readonly more: (count: string) => string;
  };
}

/** What is said after a sentence in brackets, where there is something to say. */
const inBrackets = (text: string | null) => (text === null ? "" : ` (${text})`);

/** A window of an allowance as Korean names it: the product's `5-hour` and `weekly`, the rest as it comes. */
const windowKo = (window: string) => window.replace(/^5-hour/, "5시간").replace(/^weekly/, "주간");

const EN: ServerWords = {
  refused: {
    noRole: "Only whoever holds the messenger role, or an administrator, may do this.",
    noAddress:
      "This console has no public address (PUBLIC_URL), so Slack cannot reach it: the deployment sets one first.",
    notHttps: (url) =>
      `Slack reaches a console over https only, and this console's address is ${url}: the deployment serves it over https first.`,
    privateAddress: (url) =>
      `Slack cannot reach ${url}, an address on this machine or a private network: the console needs a public address first.`,
    noConfigToken:
      "No app configuration token is set: an administrator pastes it, and its refresh token, on the console's settings page for this plugin first.",
    configTokenGone:
      "The app configuration token has expired and could not be renewed: an administrator pastes a new one, and its refresh token, on the console's settings page.",
    notMade: "There is no Slack app yet: run connect first.",
    notConnected: "Slack is not connected: install the app in a workspace first.",
    callerNotMatched:
      "Your console account is not matched to a Slack account, so there is nobody to send it to: name a channel instead.",
    sealFailed: (what) =>
      `Slack's answer did not give the console ${what} to keep, so nothing was saved; try again.`,
    slackSaid: (error) => `Slack refused: ${error}.`,
    slackWait: (seconds) => `Slack asked to wait ${seconds} seconds; try again then.`,
    unknownChannel: (channel) => `Slack knows no channel ${channel} that the app can see.`,
    privateNotMember: (channel) =>
      `#${channel} is private and the app is not in it: invite the app to the channel in Slack first.`,
    sharedChannel: (channel) =>
      `#${channel} is shared with another organization in Slack, whose people would read who is on leave: choose a channel of your own workspace.`,
    unknownRoute: "There is no such route.",
    unknownPerson: "There is nobody with that login in the console.",
    oauthStale:
      "This installation link was not given out by the console, was used already, or is more than a day old: ask whoever keeps the messenger for a new one.",
    oauthRefused: (error) => `Slack did not install the app: ${error}.`,
    appName: "The app's name is one line of 35 characters at most.",
    botName:
      "The bot's name takes Latin letters, digits, spaces, '.', '_' and '-', begins with a letter or a digit and is 80 characters at most: Slack makes the bot's handle (@) from it.",
    icon: "The icon is the public https address of an image, which Slack fetches itself.",
    appNameRefused: (message) => `Slack refused the app's name: ${message}`,
    botNameRefused: (message) => `Slack refused the bot's name: ${message}`,
    unknownWorkspace: (team) => `The app is not installed in a workspace ${team}.`,
    workspaceNeeded:
      "The app is installed in several workspaces: name one with --workspace, as status lists them.",
    needsFiles:
      "The app here may not send pictures yet, a decision's or a comment's: install it in this workspace again, with the link above, so that it may (files:write).",
    tooManyWorkspaces:
      "The app is installed in as many workspaces as the console keeps a token for: disconnect one before installing it in another.",
    orgInstall:
      "The app is installed in one workspace at a time, not in a whole Enterprise Grid organization: install it in a workspace.",
    noPerson: "This is a person's own choice: it is made as a person, or through their agent.",
    awaitingAccept: (name) =>
      `The app is installed in ${name}. Nothing is told there until an administrator of the console accepts it; you may close this page.`,
    notPending: (team) => `No workspace ${team} waits to be accepted.`,
    acceptIsAdministrators:
      "Only an administrator of the console accepts a workspace, since its members' email addresses then stand for the console's people, who press buttons and are told their work there: ask one to accept it on the Connection page.",
    busy: "The app's record changed meanwhile, again and again: try again.",
    noticeAt: "The time of the day's message is HH:MM, as 09:00.",
    noticeBoth: (kinds) => `${kinds} cannot be both on and off.`,
    noticeTo: (place) =>
      `Nothing can be sent to you in ${place} yet: no account of yours there is linked to the console, so nothing was changed.`,
  },
  said: {
    appMade: (url) =>
      `The Slack app is made. Someone who may install apps in a workspace opens this address within a day to install it there: ${url}`,
    appUpdated: (url) =>
      `The Slack app is up to date. To install it in a workspace, open this address within a day: ${url}`,
    installLink: (url) =>
      `Someone who may install apps in a workspace opens this address within a day to install the app there; it is good once: ${url}`,
    distribution: (url) =>
      `To install it in a workspace other than the one it was made in, turn on its distribution once on Slack's page, under Activate Public Distribution: ${url}`,
    removed: (name) =>
      `The app is uninstalled from ${name} and its threads there are closed. Its routes and accounts come back if it is installed there again.`,
    forgotten: (name) =>
      `${name} is listed as broken no more. Its channels and accounts come back if the app is installed there again.`,
    workspaceSaved: (name, isDefault, projects) =>
      isDefault
        ? `${name} is the default workspace, told of every project no other names, and of ${projects} named here.`
        : `${name} is told of ${projects} projects named here.`,
    notices: (out, when, where) =>
      where === null
        ? `No account of yours is linked in a messenger, so nothing reaches you yet. Once one is, it is sent ${when}, all but: ${out}.`
        : `What the console tells you reaches you in ${where} ${when}. Not sent on: ${out}.`,
    noticesOff: (kinds) =>
      `Off in the console, so that nothing of it comes: ${kinds}. Turn it on in the console's notification settings, or with console notify.`,
    noticesAgent:
      "Nothing is sent in a messenger to an agent account: the console wakes it itself for what it tells it.",
    accepted: (name) => `${name} is accepted: its people are matched within the hour.`,
    answeredFor: (name) =>
      `You accepted ${name} as an administrator: the console is told whose each account there is.`,
    names: (app, bot, handle) =>
      `In Slack the app is "${app}" and its bot "${bot}"${handle === null ? "" : `, @${handle}`}.`,
    icon: {
      set: "The icon is set.",
      manual: (url) =>
        `The configuration token may not set the icon: upload it at ${url}, under Display Information, a square image of 512 to 2000 pixels.`,
      notAccessible: "Slack could not open the icon's address: check that anyone can open it.",
      size: "Slack refused the icon: it is a square image of 512 to 2000 pixels.",
      format: "Slack refused the icon: the address gave no image.",
      wait: "Slack asked to wait, so the icon is not set yet: update the app again in a minute.",
      refused: (code) => `Slack refused the icon: ${code}.`,
    },
    disconnected:
      "The app is uninstalled from every workspace and deleted. connect makes a new one.",
    disconnectedAppLeft:
      "The app is no longer used, but the configuration token could not delete it in Slack: delete it at api.slack.com/apps. connect makes a new one.",
    testSent: (where) => `A test message went to ${where}.`,
    matched: (workspace, matched, unmatched) =>
      `In ${workspace}, matched ${matched} people to Slack accounts by email; ${unmatched} have none there.`,
    matchedOne: (name) => `${name} is matched to a Slack account.`,
    notMatchedOne: (name) => `${name} has no Slack account with their email.`,
    routeSaved: (id, channel) => `Route ${id} sends it to #${channel}.`,
    routeRemoved: (id) => `Route ${id} is removed.`,
  },
  broken: {
    token: (name) =>
      `The console holds no bot token for ${name}, so nothing can be sent there: install the app there again for a new one.`,
    removed: (name) =>
      `Slack takes the bot's token for ${name} no more: the app was removed there, or its token revoked. Install the app there again to bring it back, with its channels and accounts.`,
    waiting: (name) =>
      `The app is installed in ${name} again and waits: an administrator of the console accepts it, and what is told there goes on.`,
  },
  next: {
    address:
      "Slack cannot reach this console: the deployment gives it a public https address (PUBLIC_URL) first.",
    configToken:
      "An administrator puts the app configuration token and its refresh token, made at api.slack.com/apps under Your App Configuration Tokens, on the plugin's settings page or with `console plugin messenger secret slackConfigToken` and `slackConfigRefreshToken` at their own terminal.",
    app: "Make the app, on the Connection page or with `connect`, its names and icon chosen then.",
    install:
      "Someone who may install apps in a Slack workspace opens the address `connect` or `install` gives, within a day, and approves.",
    accept: (names) =>
      `${names} installed the app and waits: accept it on the Connection page or with \`workspace <id> --accept\` if it is a workspace of yours, else disconnect it.`,
    acceptAsked: (names) =>
      `${names} installed the app and waits for an administrator of the console to accept it, on the Connection page or with \`workspace <id> --accept\`: ask one, if it is a workspace of yours, else disconnect it.`,
    hrRole:
      "Grant HR's role `hr` to the messenger on the plugin's settings page: until then the shortcut works and no thread is begun.",
    noEmail: (count) =>
      `${count} people have no email in the console, so no Slack account is matched to them: an administrator writes one with \`console person email <login> <address>\` (\`people --state no_email\`).`,
    noRoute:
      "No channel is told of approved leave yet: choose one on the Routes page or with `route <channel>`.",
    ready: (shortcut) =>
      shortcut === null ? "Ready." : `Ready: people use the shortcut "${shortcut}" in Slack.`,
  },
  app: {
    name: "Console",
    botName: "console",
    description: "What the console's plugins have for you, and the answers you give them here.",
    // Never "leave": Slack's own `/leave` leaves the channel, and the `/` menu lists the two together.
    shortcutName: "Time off",
    shortcutDescription: "Request or cancel time off, with your balance and upcoming days.",
    test: "A test message from the console's messenger. What the console's plugins have for people comes here.",
  },
  form: {
    title: "Time off",
    submit: "Request",
    close: "Close",
    kind: "Kind",
    from: "First day",
    to: "Last day",
    toHint: "Leave it empty for a single day.",
    partHalf: "Half day",
    partQuarter: "Half or quarter day",
    partHint: "Half days and quarter days are offered on a single day.",
    reason: "Reason",
    reasonRequired: "This kind of leave asks for a reason.",
    left: (list) => `Left: ${list}`,
    toBeforeFrom: "The last day comes before the first.",
    failed: "The request did not go through. Try again, or request it on the console.",
    noKinds: "There is no kind of leave you may request.",
    notLinkedTitle: "Not linked",
    notLinked:
      "Your Slack account is not linked to the console. Accounts are matched by email: ask whoever keeps the messenger to check yours.",
    notEnrolledTitle: "Not enrolled",
    notEnrolled: "You are not enrolled for leave, so you cannot request it. Ask HR to enroll you.",
    unavailableTitle: "Not available",
    unavailable: (from) => `Leave cannot be requested from ${from} now. Request it on the console.`,
  },
  cancel: {
    upcoming: "Your upcoming time off",
    button: "Cancel",
    states: {
      requested: "Waiting",
      returned: "Sent back",
      approved: "Approved",
      cancelling: "Cancellation waiting",
    },
    more: (count, link) =>
      link === null ? `${count} more, on the console.` : `${count} more · ${link}`,
    seeAll: "See all on the console",
    title: "Cancel time off",
    submit: "Cancel it",
    back: "Back",
    now: "It is cancelled at once.",
    decision: (names) => `It is cancelled once ${names} approves.`,
    decisionNobody: "It is cancelled once a decision approves it.",
    cannot: "This leave cannot be cancelled now.",
    gone: "This leave is not there any more.",
    done: "Cancelled.",
    asked: (names) => `The cancellation waits for ${names} to decide.`,
    askedNobody: "The cancellation waits for a decision.",
    sent: "HR took the cancellation. Your time off on the console says where it stands.",
    failed: "It was not cancelled. Try again, or cancel it on the console.",
  },
  press: {
    notYours: (link) =>
      `This decision is not yours to answer from here. Open it among your decisions on the console: ${link}`,
    answered: "This decision is already answered.",
    failed: "Your answer did not go through. Try again, or answer it on the console.",
  },
  thread: {
    title: "Leave request",
    requestedBy: (name) => `${name} requests leave`,
    recordedBy: (name) => `Recorded by ${name}`,
    late: "Requested after the notice this kind asks",
    reason: "Reason",
    ask: (who) => `${who}, please approve or reject.`,
    askCancel: (who) => `${who}, the cancellation of this leave waits for you.`,
    askNobody: "This waits for a decision on the console.",
    notInSlack: (names) => `Also asked, not in this conversation: ${names}`,
    onConsole: (link) => `To send it back with a note, answer it on the console: ${link}`,
    about: (name, span) => `About ${name}'s leave, ${span}`,
    approve: "Approve",
    reject: "Reject",
    closedApproved: (name) => (name === null ? "Approved" : `Approved by ${name}`),
    closedRejected: (name) => (name === null ? "Rejected" : `Rejected by ${name}`),
    closedReturned: (name) => (name === null ? "Sent back" : `Sent back by ${name}`),
    closedKept: "Cancellation rejected",
    closedCancelled: "Cancelled",
    approved: "Approved.",
    rejected: (name) => (name === null ? "Rejected." : `Rejected by ${name}.`),
    returned: (name) => (name === null ? "Sent back." : `Sent back by ${name}.`),
    cancelling: "The cancellation of this leave waits for a decision.",
    cancelled: "This leave is cancelled.",
    kept: "The cancellation was rejected; the leave stands.",
    note: "Note",
  },
  channel: {
    mine: (span, kind) => `On leave ${span}${inBrackets(kind)}`,
    theirs: (name, span, kind) => `${name} is on leave ${span}${inBrackets(kind)}`,
    cancelled: "Cancelled",
  },
  days: (count) => (count === "1" ? "1 day" : `${count} days`),
  parts: {
    none: "Whole day",
    am: "Morning half",
    pm: "Afternoon half",
    q1: "Early-morning quarter",
    q2: "Late-morning quarter",
    q3: "Early-afternoon quarter",
    q4: "Late-afternoon quarter",
  },
  decisions: "Decisions",
  notice: {
    kinds: {
      assigned: "tasks given to you",
      ready: "tasks ready to begin",
      review: "reviews and verdicts",
      moved: "your tasks moved",
      changed: "your tasks changed",
      mentioned: "comments that name you",
      commented: "comments on your tasks",
      archived: "your tasks put away",
      decision: "decisions waiting for your answer",
      answered: "answers to your questions",
      agent: "your agent accounts",
      plugin: "what a plugin has to say to you",
      workspace: "the check of who is in",
      followed: "tasks you turned on",
    },
    nothing: "nothing",
    now: "as it happens",
    daily: (at) => `in one message a day at ${at}`,
    facts: {
      assigned: "Given to you",
      ready: "Ready to begin",
      ended: "The console ended your run",
      review: {
        up: "Up for your review",
        passed: "Passed review",
        back: "Sent back from review",
        out: (state) => `Out of review: ${state}`,
      },
      changed: (what) => `Changed: ${what}`,
      changedSome: "Changed",
      mentioned: "A comment names you",
      mentions: (count) => `${count} comments name you`,
      commented: "New comment",
      comments: (count) => `${count} new comments`,
      archived: "Put away",
      decision: "A decision waits for your answer",
      answered: "Your question was answered",
      leave: {
        advanced: "Leave: a step approved, the next one asked",
        approved: "Leave approved",
        rejected: "Leave rejected",
        returned: "Leave sent back to you",
        cancelled: "Leave cancelled",
        kept: "Cancellation rejected, the leave stands",
      },
      agent: (state) => `Your agent account ${state}`,
      plugin: (key) => (key === null ? "From a plugin" : `From the plugin ${key}`),
      directory: {
        failing: "Who is in is not checked: not read for hours",
        revoked: "Who is in is not checked: the grant to read it was taken back",
        unconnected: "Who is in is checked at sign-in alone: not connected",
        connected: "Connected: who is in is checked",
        read: "Read again: who is in is checked",
      },
      directoryOther: "The check of who is in changed",
    },
    directories: {
      gh: "The organization at GitHub",
      google: "The Google Workspace directory",
    },
    directoryAny: "The directory of who is in",
    directoryHints: {
      failing:
        "Whoever left it since is still in. The workspace's settings say why it is not read.",
      revoked: "Whoever left it since is still in. Connect it again on the workspace's settings.",
      unconnected:
        "Whoever leaves the Workspace is still in until they sign in. Connect it on the workspace's settings.",
    },
    ended: (hours) =>
      `It was not heard from for ${
        hours === null ? "too long" : hours === 1 ? "an hour" : `${hours} hours`
      }. What it reported and handed in is kept.`,
    again: "Take the task again to go on with it.",
    signIn: {
      renews: "It renews the sign-in itself and asks a person only for a step a person must take.",
      ends: "It ends",
    },
    others: (name, count) => `${name} and ${count} more`,
    fields: {
      title: "the title",
      body: "the description",
      priority: "the priority",
      parentId: "the parent task",
      workers: "the workers",
      category: "the category",
      goalId: "the goal",
      startsOn: "the start",
      dueOn: "the due day",
      links: "the links",
      reviewer: "the reviewer",
    },
    states: {
      idea: "Idea",
      ready: "Ready",
      in_progress: "In progress",
      in_review: "In review",
      done: "Done",
      dropped: "Dropped",
    },
    agentStates: {
      stopped: "stopped",
      refused: "was refused",
      failed: "failed",
      running: "runs again",
      unheard: "has not been heard from for over 30 minutes",
      usage_limit: "reached its usage limit",
      sign_in_ending: "says its sign-in to its product ends soon",
    },
    agentHints: {
      unheard: "Check that its machine is on and awake, and that its account is logged in there.",
    },
    limit: {
      resets: "It comes back by itself when the limit resets:",
      unknown:
        "Its product did not say when the limit resets. It comes back by itself once it does.",
      resetsOf: (window) => `It comes back by itself when its ${window} limit resets:`,
      unknownOf: (window) =>
        `Its product did not say when its ${window} limit resets. It comes back by itself once it does.`,
      moment: "{date_short_pretty} at {time}",
    },
    decide: {
      own: "Write my own answer",
      yours: (option) => `Your answer: ${option}`,
      theirs: (name, option) => `${name}'s answer: ${option}`,
      answer: (option) => `Answer: ${option}`,
      picture: (name) => `[Picture: ${name}]`,
      more: "Read the rest on the console",
      files: (names) => `Files: ${names}`,
    },
    own: {
      title: "Your own answer",
      answer: "Your answer",
      hint: "One line, 120 characters at most. It is kept as an option of the decision.",
      note: "Note",
      submit: "Answer",
      close: "Cancel",
      tooLong: "An answer is 120 characters at most.",
      empty: "Write an answer first.",
    },
    detail: {
      priorities: { low: "Low", normal: "Normal", high: "High", urgent: "Urgent" },
      labels: {
        title: "Title",
        priority: "Priority",
        startsOn: "Start",
        dueOn: "Due",
        category: "Category",
        reviewer: "Reviewer",
        workers: "Workers",
      },
      priority: (word) => `Priority: ${word}`,
      due: (day) => `Due ${day}`,
      none: "none",
      day: (month, date, year) =>
        `${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][month - 1] ?? month} ${date}${year === null ? "" : `, ${year}`}`,
      moreLines: (count) => `${count} more lines`,
      note: "Note",
    },
    open: "Open on the console",
    choose: "Choose what reaches you here",
    turnOff: (kind) => `Turn off ${kind}`,
    turnedOff: (kind, page) =>
      `You are sent nothing more of ${kind} here; the console's own list still has it. ${page}`,
    dayTitle: (count) => `Your day: ${count}`,
    more: (count) => `And ${count} more on the console.`,
  },
};

const KO: ServerWords = {
  refused: {
    noRole: "메신저 담당이나 관리자만 할 수 있습니다.",
    noAddress:
      "이 콘솔에는 공개 주소(PUBLIC_URL)가 없어 Slack이 닿을 수 없습니다. 배포에서 먼저 주소를 정해야 합니다.",
    notHttps: (url) =>
      `Slack은 https로만 콘솔에 닿는데, 이 콘솔의 주소는 ${url}입니다. 배포에서 먼저 https로 서비스해야 합니다.`,
    privateAddress: (url) =>
      `${asSubject(url)} 이 컴퓨터나 사설망의 주소라 Slack이 닿을 수 없습니다. 콘솔에 먼저 공개 주소가 있어야 합니다.`,
    noConfigToken:
      "앱 설정 토큰이 없습니다. 관리자가 콘솔의 이 플러그인 설정 페이지에 토큰과 갱신 토큰을 먼저 붙여 넣어야 합니다.",
    configTokenGone:
      "앱 설정 토큰이 만료되었고 갱신하지 못했습니다. 관리자가 콘솔 설정 페이지에 새 토큰과 갱신 토큰을 붙여 넣어야 합니다.",
    notMade: "아직 Slack 앱이 없습니다. connect를 먼저 실행하세요.",
    notConnected: "Slack이 연결되지 않았습니다. 먼저 워크스페이스에 앱을 설치하세요.",
    callerNotMatched:
      "콘솔 계정이 Slack 계정과 연결되지 않아 보낼 사람이 없습니다. 채널을 지정하세요.",
    sealFailed: (what) =>
      `Slack의 응답에서 콘솔이 보관할 ${asObject(what)} 받지 못해 아무것도 저장하지 않았습니다. 다시 시도하세요.`,
    slackSaid: (error) => `Slack이 거절했습니다: ${error}.`,
    slackWait: (seconds) => `Slack이 ${seconds}초 기다려 달라고 했습니다. 그 뒤에 다시 시도하세요.`,
    unknownChannel: (channel) => `앱이 볼 수 있는 채널 중에 ${asSubject(channel)} 없습니다.`,
    privateNotMember: (channel) =>
      `${asSubject(`#${channel}`)} 비공개 채널이고 앱이 들어가 있지 않습니다. Slack에서 먼저 앱을 채널에 초대하세요.`,
    sharedChannel: (channel) =>
      `${asSubject(`#${channel}`)} Slack에서 다른 조직과 공유된 채널이라 그 조직 사람들도 누가 휴가인지 읽게 됩니다. 우리 워크스페이스의 채널을 고르세요.`,
    unknownRoute: "그런 경로가 없습니다.",
    unknownPerson: "콘솔에 그 로그인을 쓰는 사람이 없습니다.",
    oauthStale:
      "콘솔이 준 설치 링크가 아니거나, 이미 쓴 링크이거나, 하루가 지났습니다. 메신저 담당에게 새 링크를 받으세요.",
    oauthRefused: (error) => `Slack이 앱을 설치하지 않았습니다: ${error}.`,
    appName: "앱 이름은 한 줄로, 35자까지 쓸 수 있습니다.",
    botName:
      "봇 이름에는 라틴 문자, 숫자, 공백, '.', '_', '-'만 쓸 수 있고, 문자나 숫자로 시작해 80자까지입니다. Slack이 이 이름에서 봇의 핸들(@)을 만듭니다.",
    icon: "아이콘은 Slack이 직접 가져갈 수 있는 공개 https 이미지 주소여야 합니다.",
    appNameRefused: (message) => `Slack이 앱 이름을 받지 않았습니다: ${message}`,
    botNameRefused: (message) => `Slack이 봇 이름을 받지 않았습니다: ${message}`,
    unknownWorkspace: (team) => `앱이 설치된 워크스페이스 중에 ${asSubject(team)} 없습니다.`,
    workspaceNeeded:
      "앱이 여러 워크스페이스에 설치되어 있습니다. status에 나온 대로 --workspace로 하나를 정하세요.",
    needsFiles:
      "이 워크스페이스의 앱은 아직 결정이나 댓글의 그림을 보낼 수 없습니다. 위의 링크로 이 워크스페이스에 앱을 다시 설치하면 보냅니다(files:write).",
    tooManyWorkspaces:
      "콘솔이 토큰을 보관할 수 있는 만큼 워크스페이스에 앱이 설치되어 있습니다. 다른 곳에 설치하려면 먼저 하나를 연결 해제하세요.",
    orgInstall:
      "앱은 Enterprise Grid 조직 전체가 아니라 워크스페이스 하나씩 설치합니다. 워크스페이스에 설치하세요.",
    noPerson: "본인이 정하는 것입니다. 본인이나 본인의 에이전트로 정하세요.",
    awaitingAccept: (name) =>
      `${name}에 앱을 설치했습니다. 콘솔 관리자가 수락하기 전에는 그곳에 아무것도 알리지 않습니다. 이 페이지는 닫아도 됩니다.`,
    notPending: (team) => `수락을 기다리는 워크스페이스 중에 ${asSubject(team)} 없습니다.`,
    acceptIsAdministrators:
      "워크스페이스는 콘솔 관리자만 수락할 수 있습니다. 수락하면 그곳 구성원의 이메일 주소로 콘솔의 사람을 알아보고, 그 사람으로서 버튼을 누르고 업무를 알리기 때문입니다. 관리자에게 연결 페이지에서 수락해 달라고 하세요.",
    busy: "그사이 앱 기록이 계속 바뀌었습니다. 다시 시도하세요.",
    noticeAt: "하루 알림 시각은 09:00처럼 HH:MM으로 씁니다.",
    noticeBoth: (kinds) => `${asObject(kinds)} 활성화와 비활성화를 함께 할 수 없습니다.`,
    noticeTo: (place) =>
      `아직 ${asWay(place)} 보낼 수 없습니다. 콘솔과 연결된 내 ${place} 계정이 없어 아무것도 바꾸지 않았습니다.`,
  },
  said: {
    appMade: (url) =>
      `Slack 앱을 만들었습니다. 워크스페이스에 앱을 설치할 수 있는 사람이 하루 안에 이 주소를 열어 설치하세요: ${url}`,
    appUpdated: (url) =>
      `Slack 앱이 최신입니다. 워크스페이스에 설치하려면 하루 안에 이 주소를 여세요: ${url}`,
    installLink: (url) =>
      `워크스페이스에 앱을 설치할 수 있는 사람이 하루 안에 이 주소를 열어 설치하세요. 한 번만 쓸 수 있습니다: ${url}`,
    distribution: (url) =>
      `앱을 만든 워크스페이스가 아닌 곳에 설치하려면, Slack 페이지의 Activate Public Distribution에서 배포를 한 번 활성화하세요: ${url}`,
    removed: (name) =>
      `${name}에서 앱을 제거하고 그곳의 스레드를 닫았습니다. 다시 설치하면 채널 알림과 계정 연결이 돌아옵니다.`,
    forgotten: (name) =>
      `끊긴 연결 목록에서 ${asObject(name)} 지웠습니다. 다시 설치하면 채널 알림과 계정 연결이 돌아옵니다.`,
    workspaceSaved: (name, isDefault, projects) =>
      isDefault
        ? `${asSubject(name)} 기본 워크스페이스입니다. 다른 곳에 정하지 않은 모든 프로젝트와, 여기에 정한 프로젝트 ${projects}개를 알립니다.`
        : `${name}에는 여기에 정한 프로젝트 ${projects}개를 알립니다.`,
    notices: (out, when, where) =>
      where === null
        ? `메신저에 연결된 내 계정이 없어 아직 아무것도 오지 않습니다. 연결되면 ${when} 보냅니다. 보내지 않는 것: ${out}.`
        : `콘솔이 알려 주는 것을 ${when} ${asWay(where)} 보냅니다. 보내지 않는 것: ${out}.`,
    noticesOff: (kinds) =>
      `콘솔에서 비활성화되어 있어 오지 않는 것: ${kinds}. 콘솔 알림 설정이나 console notify로 활성화하세요.`,
    noticesAgent:
      "에이전트 계정에는 메신저로 보내지 않습니다. 콘솔이 알려 주는 것은 콘솔이 직접 깨워 전합니다.",
    accepted: (name) =>
      `${asObject(name)} 수락했습니다. 한 시간 안에 그곳 사람들의 계정을 연결합니다.`,
    answeredFor: (name) =>
      `관리자로서 ${asObject(name)} 수락했습니다. 이제 그곳의 계정 연결을 콘솔에 알립니다.`,
    names: (app, bot, handle) =>
      `Slack에서 앱 이름은 "${app}", 봇 이름은 "${bot}"${handle === null ? "" : `(@${handle})`}입니다.`,
    icon: {
      set: "아이콘을 올렸습니다.",
      manual: (url) =>
        `설정 토큰으로는 아이콘을 올릴 수 없습니다. ${url}의 Display Information에서 512~2000px 정사각형 이미지를 올리세요.`,
      notAccessible:
        "Slack이 아이콘 주소를 열지 못했습니다. 누구나 열 수 있는 주소인지 확인하세요.",
      size: "Slack이 아이콘을 받지 않았습니다. 512~2000px 정사각형 이미지여야 합니다.",
      format: "Slack이 아이콘을 받지 않았습니다. 주소가 이미지를 주지 않습니다.",
      wait: "Slack이 잠시 기다려 달라고 해서 아이콘은 아직 올리지 않았습니다. 잠시 뒤 앱을 다시 갱신하세요.",
      refused: (code) => `Slack이 아이콘을 받지 않았습니다: ${code}.`,
    },
    disconnected:
      "모든 워크스페이스에서 앱을 제거하고 지웠습니다. connect로 새 앱을 만들 수 있습니다.",
    disconnectedAppLeft:
      "이제 이 앱을 쓰지 않지만, 설정 토큰으로 Slack에서 지우지는 못했습니다. api.slack.com/apps에서 지우세요. connect로 새 앱을 만들 수 있습니다.",
    testSent: (where) => `${where}에 시험 메시지를 보냈습니다.`,
    matched: (workspace, matched, unmatched) =>
      `${workspace}에서 이메일로 ${matched}명을 Slack 계정과 연결했습니다. ${unmatched}명은 그곳에 계정이 없습니다.`,
    matchedOne: (name) => `${name} 님을 Slack 계정과 연결했습니다.`,
    notMatchedOne: (name) => `${name} 님의 이메일로 된 Slack 계정이 없습니다.`,
    routeSaved: (id, channel) => `경로 ${id}: ${asWay(`#${channel}`)} 보냅니다.`,
    routeRemoved: (id) => `경로 ${asObject(id)} 지웠습니다.`,
  },
  broken: {
    token: (name) =>
      `콘솔에 ${name}의 봇 토큰이 없어 그곳에 보낼 수 없습니다. 앱을 다시 설치하면 새 토큰을 받습니다.`,
    removed: (name) =>
      `Slack이 ${name}의 봇 토큰을 더 이상 받지 않습니다. 그곳에서 앱이 제거되었거나 토큰이 취소되었습니다. 앱을 다시 설치하면 채널 알림과 계정 연결까지 돌아옵니다.`,
    waiting: (name) =>
      `${name}에 앱이 다시 설치되어 수락을 기다립니다. 콘솔 관리자가 수락하면 다시 보냅니다.`,
  },
  next: {
    address:
      "Slack이 이 콘솔에 닿을 수 없습니다. 배포에서 먼저 공개 https 주소(PUBLIC_URL)를 정해야 합니다.",
    configToken:
      "관리자가 앱 설정 토큰과 갱신 토큰을 넣어야 합니다. api.slack.com/apps의 Your App Configuration Tokens에서 만들어, 플러그인 설정 페이지나 자기 터미널의 `console plugin messenger secret slackConfigToken`과 `slackConfigRefreshToken`으로 넣습니다.",
    app: "연결 페이지나 `connect`로 앱을 만드세요. 앱 이름, 봇 이름, 아이콘은 그때 정합니다.",
    install:
      "워크스페이스에 앱을 설치할 수 있는 사람이 `connect`나 `install`이 주는 주소를 하루 안에 열어 승인해야 합니다.",
    accept: (names) =>
      `${names}에 앱이 설치되어 수락을 기다립니다. 우리 워크스페이스가 맞으면 연결 페이지나 \`workspace <id> --accept\`로 수락하고, 아니면 연결을 해제하세요.`,
    acceptAsked: (names) =>
      `${names}에 앱이 설치되어 콘솔 관리자의 수락을 기다립니다. 우리 워크스페이스가 맞으면 관리자에게 연결 페이지나 \`workspace <id> --accept\`로 수락해 달라고 하고, 아니면 연결을 해제하세요.`,
    hrRole:
      "플러그인 설정 페이지에서 HR의 역할 `hr`을 메신저에 부여하세요. 그 전에는 단축키는 되지만 결재 스레드가 시작되지 않습니다.",
    noEmail: (count) =>
      `콘솔에 이메일이 없는 사람이 ${count}명이라 Slack 계정과 연결되지 않습니다. 관리자가 \`console person email <login> <address>\`로 적으세요(\`people --state no_email\`).`,
    noRoute:
      "승인된 휴가를 알릴 채널이 아직 없습니다. 채널 알림 페이지나 `route <channel>`로 정하세요.",
    ready: (shortcut) =>
      shortcut === null
        ? "준비되었습니다."
        : `준비되었습니다. Slack에서 "${shortcut}" 단축키를 쓸 수 있습니다.`,
  },
  app: {
    name: "콘솔",
    botName: "console",
    description: "콘솔의 플러그인이 전하는 것, 그리고 여기서 하는 답.",
    shortcutName: "휴가",
    shortcutDescription: "휴가를 신청하거나 취소합니다. 남은 휴가와 예정된 휴가도 봅니다.",
    test: "콘솔 메신저의 테스트 메시지입니다. 콘솔 플러그인이 사람들에게 전할 것이 여기로 옵니다.",
  },
  form: {
    title: "휴가",
    submit: "신청",
    close: "닫기",
    kind: "종류",
    from: "시작일",
    to: "종료일",
    toHint: "하루면 비워 두세요.",
    partHalf: "반차",
    partQuarter: "반차·반반차",
    partHint: "반차와 반반차는 하루를 신청할 때만 고를 수 있습니다.",
    reason: "사유",
    reasonRequired: "이 휴가는 사유가 필요합니다.",
    left: (list) => `남은 휴가: ${list}`,
    toBeforeFrom: "종료일이 시작일보다 앞입니다.",
    failed: "신청하지 못했습니다. 다시 시도하거나 콘솔에서 신청하세요.",
    noKinds: "신청할 수 있는 휴가 종류가 없습니다.",
    notLinkedTitle: "연결되지 않음",
    notLinked:
      "Slack 계정이 콘솔과 연결되어 있지 않습니다. 계정은 이메일로 연결되니 메신저 담당에게 확인을 부탁하세요.",
    notEnrolledTitle: "휴가 대상 아님",
    notEnrolled:
      "휴가 대상으로 등록되어 있지 않아 신청할 수 없습니다. 인사 담당에게 등록을 요청하세요.",
    unavailableTitle: "사용할 수 없음",
    unavailable: (from) => `지금은 ${from}에서 휴가를 신청할 수 없습니다. 콘솔에서 신청하세요.`,
  },
  cancel: {
    upcoming: "예정된 내 휴가",
    button: "취소",
    states: {
      requested: "결재 대기",
      returned: "보완 요청됨",
      approved: "승인됨",
      cancelling: "취소 결재 중",
    },
    more: (count, link) =>
      link === null ? `외 ${count}건은 콘솔에서 볼 수 있습니다.` : `외 ${count}건 · ${link}`,
    seeAll: "콘솔에서 모두 보기",
    title: "휴가 취소",
    submit: "취소하기",
    back: "돌아가기",
    now: "누르면 바로 취소됩니다.",
    decision: (names) => `누르면 ${names} 님의 결재를 거쳐 취소됩니다.`,
    decisionNobody: "누르면 결재를 거쳐 취소됩니다.",
    cannot: "이 휴가는 지금 취소할 수 없습니다.",
    gone: "이 휴가를 찾을 수 없습니다.",
    done: "취소했습니다.",
    asked: (names) => `취소 결재를 올렸습니다. ${names} 님이 결재합니다.`,
    askedNobody: "취소 결재를 올렸습니다.",
    sent: "취소를 HR에 보냈습니다. 어떻게 되었는지는 콘솔의 내 휴가에서 볼 수 있습니다.",
    failed: "취소하지 못했습니다. 다시 시도하거나 콘솔에서 취소하세요.",
  },
  press: {
    notYours: (link) => `이 결정은 여기서 답할 수 없습니다. 콘솔의 내 결정에서 확인하세요: ${link}`,
    answered: "이미 답한 결정입니다.",
    failed: "답이 전달되지 않았습니다. 다시 시도하거나 콘솔에서 답하세요.",
  },
  thread: {
    title: "휴가 신청",
    requestedBy: (name) => `${name} 님의 휴가 신청`,
    recordedBy: (name) => `${name} 님이 대신 등록`,
    late: "신청 기한이 지난 신청",
    reason: "사유",
    ask: (who) => `${who} 님, 승인하거나 반려해 주세요.`,
    askCancel: (who) => `${who} 님, 이 휴가의 취소를 결재해 주세요.`,
    askNobody: "콘솔에서 결정을 기다립니다.",
    notInSlack: (names) => `이 대화에 없는 결재자: ${names}`,
    onConsole: (link) => `보완 요청은 콘솔에서 답하세요: ${link}`,
    about: (name, span) => `${name} 님의 휴가, ${span}`,
    approve: "승인",
    reject: "반려",
    closedApproved: (name) => (name === null ? "승인됨" : `${name} 님이 승인`),
    closedRejected: (name) => (name === null ? "반려됨" : `${name} 님이 반려`),
    closedReturned: (name) => (name === null ? "보완 요청됨" : `${name} 님이 보완 요청`),
    closedKept: "취소 반려됨",
    closedCancelled: "취소됨",
    approved: "승인되었습니다.",
    rejected: (name) => (name === null ? "반려되었습니다." : `${name} 님이 반려했습니다.`),
    returned: (name) =>
      name === null ? "보완이 요청되었습니다." : `${name} 님이 보완을 요청했습니다.`,
    cancelling: "이 휴가의 취소가 결재를 기다립니다.",
    cancelled: "이 휴가는 취소되었습니다.",
    kept: "취소가 반려되어 휴가가 유지됩니다.",
    note: "메모",
  },
  channel: {
    mine: (span, kind) => `휴가: ${span}${inBrackets(kind)}`,
    theirs: (name, span, kind) => `${name} 님 휴가: ${span}${inBrackets(kind)}`,
    cancelled: "취소됨",
  },
  days: (count) => `${count}일`,
  parts: {
    none: "종일",
    am: "오전 반차",
    pm: "오후 반차",
    q1: "오전 전반 반반차",
    q2: "오전 후반 반반차",
    q3: "오후 전반 반반차",
    q4: "오후 후반 반반차",
  },
  decisions: "결정",
  notice: {
    kinds: {
      assigned: "맡겨진 작업",
      ready: "시작할 수 있는 작업",
      review: "검토와 판정",
      moved: "상태 변경",
      changed: "내용 변경",
      mentioned: "나를 부른 댓글",
      commented: "댓글",
      archived: "보관된 작업",
      decision: "내 답을 기다리는 결정",
      answered: "내 질문의 답변",
      agent: "내 에이전트 계정",
      plugin: "플러그인 알림",
      workspace: "구성원 확인",
      followed: "직접 활성화한 작업",
    },
    nothing: "없음",
    now: "그때그때",
    daily: (at) => `하루 한 번 ${at}에 모아서`,
    facts: {
      assigned: "새로 맡은 작업",
      ready: "시작할 수 있는 작업",
      ended: "콘솔이 런을 끝낸 작업",
      review: {
        up: "내 검토를 기다리는 작업",
        passed: "검토를 통과한 작업",
        back: "검토에서 돌아온 작업",
        out: (state) => `검토가 끝난 작업: ${state}`,
      },
      changed: (what) => `${what} 변경`,
      changedSome: "내용 변경",
      mentioned: "나를 부른 댓글",
      mentions: (count) => `나를 부른 댓글 ${count}건`,
      commented: "새 댓글",
      comments: (count) => `새 댓글 ${count}건`,
      archived: "보관된 작업",
      decision: "내 답을 기다리는 결정",
      answered: "내 질문에 답변",
      leave: {
        advanced: "휴가 결재 한 단계 승인, 다음 결재 중",
        approved: "휴가 승인",
        rejected: "휴가 반려",
        returned: "휴가 보완 요청",
        cancelled: "휴가 취소",
        kept: "휴가 취소 반려, 휴가 유지",
      },
      agent: (state) => `에이전트 계정이 ${state}`,
      plugin: (key) => (key === null ? "플러그인 알림" : `플러그인 ${key}의 알림`),
      directory: {
        failing: "구성원 확인 중단: 몇 시간째 읽지 못함",
        revoked: "구성원 확인 중단: 읽을 권한이 회수됨",
        unconnected: "구성원을 로그인할 때만 확인: 연결되지 않음",
        connected: "연결됨: 구성원을 확인합니다",
        read: "다시 읽음: 구성원을 확인합니다",
      },
      directoryOther: "구성원 확인 상태 변경",
    },
    directories: {
      gh: "GitHub 조직",
      google: "Google Workspace 디렉터리",
    },
    directoryAny: "구성원 디렉터리",
    directoryHints: {
      failing:
        "그사이 나간 사람이 콘솔에 그대로 남아 있습니다. 읽지 못하는 까닭은 워크스페이스 설정에 있습니다.",
      revoked:
        "그사이 나간 사람이 콘솔에 그대로 남아 있습니다. 워크스페이스 설정에서 다시 연결하세요.",
      unconnected:
        "Workspace에서 나간 사람이 다음 로그인 전까지 콘솔에 남습니다. 워크스페이스 설정에서 연결하세요.",
    },
    ended: (hours) =>
      `${
        hours === null ? "너무 오래" : `${hours}시간 동안`
      } 소식이 없었습니다. 보고하고 제출한 것은 남아 있습니다.`,
    again: "이어서 하려면 작업을 다시 맡으면 됩니다.",
    signIn: {
      renews: "계정이 스스로 로그인을 새로 하고, 사람이 해야 하는 단계만 부탁합니다.",
      ends: "끝나는 때:",
    },
    others: (name, count) => `${name} 외 ${count}명`,
    fields: {
      title: "제목",
      body: "설명",
      priority: "우선순위",
      parentId: "상위 작업",
      workers: "작업자",
      category: "카테고리",
      goalId: "목표",
      startsOn: "시작일",
      dueOn: "마감일",
      links: "링크",
      reviewer: "검토자",
    },
    states: {
      idea: "아이디어",
      ready: "준비",
      in_progress: "진행 중",
      in_review: "검토 중",
      done: "완료",
      dropped: "중단",
    },
    agentStates: {
      stopped: "멈췄습니다",
      refused: "거절되었습니다",
      failed: "실패했습니다",
      running: "다시 돌아갑니다",
      unheard: "30분 넘게 응답이 없습니다",
      usage_limit: "사용량 한도에 닿아 멈췄습니다",
      sign_in_ending: "곧 제품 로그인이 끝난다고 알렸습니다",
    },
    agentHints: {
      unheard: "머신이 켜져 있고 깨어 있는지, 거기에 계정이 로그인되어 있는지 확인하세요.",
    },
    limit: {
      resets: "한도가 풀리면 스스로 돌아옵니다:",
      unknown: "한도가 언제 풀리는지 제품이 알려 주지 않았습니다. 풀리면 스스로 돌아옵니다.",
      resetsOf: (window) => `${windowKo(window)} 한도가 풀리면 스스로 돌아옵니다:`,
      unknownOf: (window) =>
        `${windowKo(window)} 한도가 언제 풀리는지 제품이 알려 주지 않았습니다. 풀리면 스스로 돌아옵니다.`,
      moment: "{date_short_pretty} {time}",
    },
    decide: {
      own: "직접 답하기",
      yours: (option) => `내 답: ${option}`,
      theirs: (name, option) => `${name} 님의 답: ${option}`,
      answer: (option) => `답: ${option}`,
      picture: (name) => `[그림: ${name}]`,
      more: "이어서 콘솔에서 보기",
      files: (names) => `파일: ${names}`,
    },
    own: {
      title: "직접 답하기",
      answer: "내 답",
      hint: "한 줄, 120자까지. 결정의 선택지로 기록됩니다.",
      note: "메모",
      submit: "답하기",
      close: "취소",
      tooLong: "답은 120자까지 쓸 수 있습니다.",
      empty: "답을 먼저 써 주세요.",
    },
    detail: {
      priorities: { low: "낮음", normal: "보통", high: "높음", urgent: "긴급" },
      labels: {
        title: "제목",
        priority: "우선순위",
        startsOn: "시작일",
        dueOn: "마감",
        category: "카테고리",
        reviewer: "검토자",
        workers: "작업자",
      },
      priority: (word) => `우선순위 ${word}`,
      due: (day) => `마감 ${day}`,
      none: "없음",
      day: (month, date, year) => `${year === null ? "" : `${year}년 `}${month}월 ${date}일`,
      moreLines: (count) => `외 ${count}줄`,
      note: "메모",
    },
    open: "콘솔에서 열기",
    choose: "여기로 받을 알림 정하기",
    turnOff: (kind) => `${kind} 알림 비활성화`,
    turnedOff: (kind, page) =>
      `이제 ${kind} 알림을 여기로 보내지 않습니다. 콘솔의 알림 목록에는 그대로 남습니다. ${page}`,
    dayTitle: (count) => `오늘의 알림 ${count}건`,
    more: (count) => `나머지 ${count}건은 콘솔에서 보세요.`,
  },
};

const PACKS: Readonly<Record<Language, ServerWords>> = { en: EN, ko: KO };

/** The words of a language the plugin speaks, English for any other. */
export function serverWords(language: string | null | undefined): ServerWords {
  const primary = (language ?? "").toLowerCase().split("-")[0] ?? "";
  return primary === "ko" ? PACKS.ko : PACKS.en;
}
