// The shapes the queries answer and the pages read: how the connection stands, the routes, the
// people and their accounts in Slack, and what was sent. Built into both bundles, so that the
// server and the pages read one definition.
import type { NotificationKind } from "@skillcdn/console/api";

/** The languages the plugin speaks: what people read in Slack, the pages, the manifest. */
export const LANGUAGES = ["en", "ko"] as const;
export type Language = (typeof LANGUAGES)[number];

/** The language of a tag, `ko` for `ko-KR`, English for any the plugin does not speak. */
export function languageOf(tag: string | null | undefined): Language {
  const primary = (tag ?? "").toLowerCase().split("-")[0] ?? "";
  return (LANGUAGES as readonly string[]).includes(primary) ? (primary as Language) : "en";
}

/** The messengers a member can be told in, Slack first: where they have both, it tells them unless they chose. */
export const MESSENGERS = ["slack", "discord"] as const;
export type Messenger = (typeof MESSENGERS)[number];

/** What a route carries to a channel: a producer's kind, by the producer's key. */
export const ROUTE_KINDS = ["hr:leave-approved"] as const;
export type RouteKind = (typeof ROUTE_KINDS)[number];

/** Under whose name a channel reads a message: the person it is about, or the app. */
export const ROUTE_AS = ["person", "app"] as const;
export type RouteAs = (typeof ROUTE_AS)[number];

/**
 * The secret settings that keep one value, in the order an administrator meets them; the bot's
 * token is kept per workspace, by its id (ADR-0014), and said with each workspace.
 */
export const FIXED_SECRETS = [
  "slackConfigToken",
  "slackConfigRefreshToken",
  "slackClientSecret",
  "slackSigningSecret",
] as const;
export type FixedSecretName = (typeof FIXED_SECRETS)[number];

export interface SecretView {
  readonly set: boolean;
  readonly setAt: string | null;
  readonly expiresAt: string | null;
  /** `administrator`, or the host it was sealed from; null while unset. */
  readonly source: string | null;
}

/**
 * Whether Slack can reach the console: `ok` for a public https address; `none` where the
 * deployment names no address; `not_https`; `private` for a loopback or private network.
 */
export type AddressState = "ok" | "none" | "not_https" | "private";

/**
 * How HR stands for the messenger: `on` reachable in a version this plugin reads; `off` disabled
 * or not installed; `no_capability` HR's api not turned on for this plugin; `outside` a version
 * of HR this plugin was not written for. The role it asks of HR is said beside it.
 */
export type HrState = "on" | "off" | "no_capability" | "outside";

export interface PersonBrief {
  readonly id: string;
  readonly login: string;
  readonly name: string | null;
}

/** The app, made once and installed in each workspace that takes it. */
export interface AppView {
  readonly appId: string | null;
  /** The language of the names the app shows in Slack, its shortcut's among them. */
  readonly language: Language;
  /** The names someone chose for the app and its bot; null where the language's own stand. */
  readonly appName: string | null;
  readonly botName: string | null;
  /** The icon chosen, whether Slack took it, and why not: `manual` where the token may not set it. */
  readonly iconUrl: string | null;
  readonly iconSet: boolean;
  readonly iconProblem: string | null;
  /** Whether the app's manifest, as last written, holds the leave shortcut. */
  readonly shortcut: boolean;
  readonly manifestAt: string | null;
  readonly problem: string | null;
  readonly problemAt: string | null;
  readonly rotatedAt: string | null;
}

/** A project as the pages name it. */
export interface ProjectBrief {
  readonly id: string;
  readonly key: string;
  readonly name: string;
}

/**
 * A connection through which nothing is sent until somebody acts, as the console's administrators
 * are told of it on their front page: a token missing or refused, or the app or the bot taken away
 * there. What passes by itself, a call Slack asks to wait for, is none, and neither is what is wrong
 * with a role or a command.
 */
export interface BrokenView {
  /** Which, as the notice names it and the Connection page opens on it: `slack-T0123ABCD`, `discord`, `discord-<server id>`. */
  readonly item: string;
  /** The workspace's or the server's id; null for the Discord application. */
  readonly id: string | null;
  readonly name: string;
  readonly since: string;
  /** `token` missing or refused; `removed` there; `waiting`, back, for an administrator to accept it. */
  readonly why: "token" | "removed" | "waiting";
  /** What happened and what brings it back, in the reader's language. */
  readonly text: string;
}

/** A workspace the app is installed in, its bot token as the console says it. */
export interface WorkspaceView {
  readonly teamId: string;
  readonly teamName: string | null;
  /** Connected, or waiting since it installed the app for whoever keeps the messenger to accept it. */
  readonly state: "pending" | "connected";
  readonly botUserId: string | null;
  /** The bot's handle as Slack made it from the bot's name, once read. */
  readonly botHandle: string | null;
  /** The workspace every project no other names is told in. */
  readonly default: boolean;
  /** The projects told here, by the console's ids. */
  readonly projects: readonly string[];
  readonly connectedAt: string | null;
  /** Who gave out the link it was installed through, and who installed it, by their id in Slack. */
  readonly connectedBy: PersonBrief | null;
  readonly installedBy: string | null;
  /**
   * Whether the console is told whose each account here is, by which an agent account knows who
   * wrote to it in Slack: `told`; `administrator`, not until an administrator of the console
   * accepts the workspace; `off`, the capability being off.
   */
  readonly accounts: "off" | "told" | "administrator";
  /** Whether whoever reads this may accept it, waiting, or as an administrator for its accounts. */
  readonly mayAccept: boolean;
  readonly problem: string | null;
  readonly problemAt: string | null;
  readonly matchedAt: string | null;
  readonly matched: number;
  readonly unmatched: number;
  readonly token: SecretView;
}

/**
 * What is left to set up, the first in this order: a public address, the configuration token, the
 * app, a workspace waiting to be accepted, an installation, HR's role for the messenger, people with
 * no email, a route; else `ready`.
 */
export const NEXT_STEPS = [
  "address",
  "config_token",
  "app",
  "accept",
  "install",
  "hr_role",
  "no_email",
  "no_route",
  "ready",
] as const;
export type NextStep = (typeof NEXT_STEPS)[number];

export interface StatusReport {
  /** The next thing to do, and a line saying it in the caller's language. */
  readonly next: NextStep;
  readonly text: string;
  /** The people the console knows no email for, whom no account can be matched to. */
  readonly noEmail: number;
  readonly address: { readonly url: string | null; readonly state: AddressState };
  /**
   * The workspace's language where an administrator set one, else null: what the app and a route
   * read in unless someone chooses, before the language of whoever connects or adds them.
   */
  readonly workspaceLanguage: Language | null;
  /** The names the app and its bot take in each language where nobody chose any. */
  readonly defaultNames: Readonly<Record<Language, { readonly app: string; readonly bot: string }>>;
  readonly secrets: Readonly<Record<FixedSecretName, SecretView>>;
  readonly app: AppView | null;
  /** The workspaces the app is installed in, the default first. */
  readonly workspaces: readonly WorkspaceView[];
  /** The workspaces nothing can be sent to until somebody acts, the first to break first. */
  readonly broken: readonly BrokenView[];
  /**
   * Of the projects the messenger is placed on, those the caller may see, by which what each
   * workspace is told of is named. Where one workspace is connected there is nothing to say of
   * them, and none is listed.
   */
  readonly projects: readonly ProjectBrief[];
  /**
   * Slack's address that installs the app in a workspace, the newest link still good, and until
   * when; null where none is.
   */
  readonly authorizeUrl: string | null;
  readonly installUntil: string | null;
  /** Slack's page of the app where its distribution to other workspaces is turned on, once. */
  readonly distributionUrl: string | null;
  readonly hr: {
    readonly state: HrState;
    readonly version: string | null;
    /** The versions of HR this plugin was written against. */
    readonly range: string;
    /** The roles of HR granted to this plugin, and those it asks. */
    readonly granted: readonly string[];
    readonly asked: readonly string[];
  };
  readonly routes: number;
  /** Deliveries that failed in the last day. */
  readonly failures: number;
}

export interface RouteView {
  readonly id: string;
  readonly messenger: Messenger;
  readonly kind: RouteKind;
  /**
   * The Slack workspace or the Discord server the channel is in, and whether the app is installed
   * there, or an administrator's acceptance of the server stands, now.
   */
  readonly teamId: string;
  readonly teamName: string | null;
  readonly connected: boolean;
  readonly channelId: string;
  readonly channelName: string;
  readonly language: Language;
  /** At Discord the app's always: a bot writes there under nobody else's name. */
  readonly as: RouteAs;
  /** Whether it was said that everyone in the server may read it, of a channel at Discord. */
  readonly open: boolean;
}

export interface ChannelView {
  readonly id: string;
  readonly name: string;
  /** In Slack a private channel; at Discord one that not everyone in the server reads. */
  readonly private: boolean;
  /** Whether the app is in it: a private channel takes posts only then, a public one always. */
  readonly member: boolean;
  /** The category it stands under at Discord; null in Slack, and where it stands under none. */
  readonly category: string | null;
}

/**
 * How a person stands: `matched` to an account; `no_email`, the console knows no address for
 * them; `no_account`, the last match found no account with their address; `not_checked`, not
 * matched since they joined or since their address changed.
 */
export type MatchState = "matched" | "no_email" | "no_account" | "not_checked";

export interface PersonMatch {
  readonly person: PersonBrief;
  readonly state: MatchState;
  /** Their accounts, one in each workspace they are matched in. */
  readonly slack: readonly {
    readonly teamId: string;
    readonly memberId: string;
    readonly name: string;
  }[];
}

export interface PeopleReport {
  readonly connected: boolean;
  /** The earliest of the workspaces' last matchings; null while one was never matched. */
  readonly matchedAt: string | null;
  readonly workspaces: readonly {
    readonly teamId: string;
    readonly teamName: string | null;
    readonly matchedAt: string | null;
  }[];
  readonly counts: Readonly<Record<MatchState, number>>;
  readonly people: readonly PersonMatch[];
  /** How many there are of the state asked for, of which `people` is the first page. */
  readonly total: number;
}

export type Outcome = "sent" | "skipped" | "failed";

/**
 * What a delivery line says, as a code the page says in its reader's language, any detail after
 * a colon: sent on (`told:<how many>`), told (`thread`, `next_step`, `approved:<posts>`, ...),
 * passed over (`unreached`, `no_words`, `not_connected`, `no_grant`, `outside:<version>`, ...), or failed
 * (`slack:<code>`, `discord:<code>`, `console:<code>`, `rate_limited`).
 */
export const NOTES = [
  "told",
  "unreached",
  "no_words",
  "thread",
  "nobody",
  "next_step",
  "approved",
  "approved_partly",
  "approved_unshown",
  "unshown",
  "rejected",
  "returned",
  "cancel_asked",
  "cancelled",
  "cancelled_partly",
  "kept",
  "no_thread",
  "nothing_there",
  "not_leave",
  "not_connected",
  "no_capability",
  "outside",
  "no_grant",
  "hidden",
  "slack",
  "discord",
  "console",
  "rate_limited",
  "failed",
] as const;
export type NoteCode = (typeof NOTES)[number];

/** A line of the log: never which project, what it was about or whom it was for (ADR-0019). */
export interface ActivityRow {
  readonly id: string;
  readonly at: string;
  readonly kind: string;
  readonly outcome: Outcome;
  readonly note: string;
  readonly attempt: number;
}

/**
 * What a member is told of in a direct message: the console's kinds of notification (ADR-0017),
 * by the console's own names, since the console decides who is told of what and the messenger
 * sends that on. A task given to them; one they are at work on ready to begin; one up for their
 * verdict, or one they work on or own back from review with its verdict; one they own moved; one
 * of theirs changed; a comment that names them, on whatever task; one of theirs commented or put
 * away; a decision waiting for them; one they raised answered; an agent account that reports to
 * them standing otherwise; what a plugin has to say to them; a project they were put in; notes that
 * wait on the skills they keep; and, for an administrator, how the workspace stands, and who came
 * in. Written out here and held equal to the console's
 * `NOTIFICATION_KINDS` by a test: the module that exports them is the console's whole API, which
 * a bundle of the plugin's has no use for.
 */
export const NOTICE_KINDS = [
  "assigned",
  "ready",
  "review",
  "moved",
  "changed",
  "mentioned",
  "commented",
  "archived",
  "decision",
  "answered",
  "agent",
  "plugin",
  "added",
  "skills",
  "workspace",
  "joined",
] as const satisfies readonly NotificationKind[];
export type NoticeKind = (typeof NOTICE_KINDS)[number];

/** The kind the console tells an administrator under, and nobody else: how the workspace stands. */
export const ADMINISTRATORS_KIND = "workspace" satisfies NoticeKind;

/**
 * What a member turns off here beside a kind: the tasks whose notifications they turned on
 * themselves in the console, which tell them of everything on them whatever their kinds.
 */
export const FOLLOWED = "followed";

/** Everything a member chooses of what the console tells them: each kind, and the tasks they turned on. */
export const NOTICE_CHOICES = [...NOTICE_KINDS, FOLLOWED] as const;
export type NoticeChoice = (typeof NOTICE_CHOICES)[number];

/**
 * The choices in the groups and the order of the console's own settings, so that a kind stands in
 * the same place on both pages; after them the tasks a member turned on themselves, which are no
 * kind and come whatever the kinds say.
 */
export const NOTICE_GROUPS = {
  tasks: ["assigned", "ready", "review", "mentioned", "commented", "moved", "changed", "archived"],
  decisions: ["decision", "answered"],
  agents: ["agent"],
  plugins: ["plugin"],
  membership: ["added"],
  skills: ["skills"],
  workspace: [ADMINISTRATORS_KIND, "joined"],
  followed: [FOLLOWED],
} as const satisfies Readonly<Record<string, readonly NoticeChoice[]>>;
export type NoticeGroup = keyof typeof NOTICE_GROUPS;

/** Where a member chooses what they are told at all: the console's own settings, by its path. */
export const CONSOLE_NOTIFICATIONS_PATH = "/settings/notifications";

/** At once, or in one message a day at a time of the workspace's zone. */
export const CADENCES = ["now", "daily"] as const;
export type Cadence = (typeof CADENCES)[number];

/** A member's own choice of what reaches them in a messenger, as the page and their agent read it. */
export interface NoticesView {
  /**
   * Of what the console tells them, what is sent on: each kind, and the tasks they
   * turned on themselves. A kind off in the console tells them nothing, whatever stands here.
   */
  readonly kinds: Readonly<Record<NoticeChoice, boolean>>;
  readonly cadence: Cadence;
  /** The time of the day's message, `HH:MM` in the workspace's zone, and the zone. */
  readonly at: string;
  readonly timeZone: string;
  /** Whether they ever chose, or stand on the defaults. */
  readonly chosen: boolean;
  /**
   * What the console tells them of at all, which they choose there: each kind, the projects that
   * tell them nothing, of those the messenger is on, and whether what their own agents do counts.
   * Null where the console did not say.
   */
  readonly console: {
    readonly kinds: Readonly<Record<NoticeKind, boolean>>;
    readonly projectsOff: readonly { readonly key: string; readonly name: string }[];
    readonly ownAgents: boolean;
  } | null;
  /** An agent account, which the console wakes itself for what it tells it: nothing is sent to it. */
  readonly agentAccount: boolean;
  /**
   * Whether they administer the console, whom alone it tells how the workspace stands and who
   * came in.
   */
  readonly administrator: boolean;
  /** The Slack workspaces they have an account in. */
  readonly accounts: readonly { readonly teamId: string; readonly teamName: string | null }[];
  /** Whether the messenger writes to people at Discord here, and their account it writes to. */
  readonly discordOn: boolean;
  readonly discord: { readonly name: string } | null;
  /** The messenger they are told in as they stand, chosen or not; null with no account in either. */
  readonly to: Messenger | null;
  /** Lines waiting for the day's message. */
  readonly waiting: number;
}

/** How a project stands with Slack, for its page: the workspace it is told in. */
export interface ProjectNoticesView {
  readonly project: ProjectBrief;
  readonly workspace: {
    readonly teamId: string;
    readonly teamName: string | null;
    readonly default: boolean;
  } | null;
}

/**
 * What is left to set Discord up, the first in this order: the capability, a public address, the
 * bot's token, the application read, its client secret, where it sends what is pressed, the
 * address a sign-in comes back to, a server the bot is in, a server waiting to be accepted; else
 * `ready`.
 */
export const DISCORD_STEPS = [
  "off",
  "address",
  "bot_token",
  "connect",
  "client_secret",
  "endpoint",
  "redirect",
  "install",
  "accept",
  "ready",
] as const;
export type DiscordStep = (typeof DISCORD_STEPS)[number];

/** The Discord application, as its bot's token last read it. */
export interface DiscordAppView {
  readonly applicationId: string;
  readonly name: string;
  readonly botUserId: string | null;
  /** Whether anyone may add the bot to a server: it should be the application's owner alone. */
  readonly botPublic: boolean;
  /** Whether the application sends what is pressed to the plugin, and knows where a sign-in comes back. */
  readonly endpointSet: boolean;
  readonly redirectSet: boolean;
  readonly checkedAt: string;
  readonly problem: string | null;
  readonly problemAt: string | null;
}

/** A Discord server the bot is in. */
export interface DiscordServerView {
  /** The server's id, which the workspace's own Discord server id is to equal. */
  readonly guildId: string;
  readonly name: string | null;
  /** Connected, or waiting since the bot was seen in it for an administrator to accept it. */
  readonly state: "pending" | "connected";
  readonly acceptedBy: PersonBrief | null;
  readonly acceptedAt: string | null;
  /** Whether the console is told whose each account is, as for a Slack workspace. */
  readonly accounts: "off" | "told" | "administrator";
  /** Whether whoever reads this may accept it: an administrator of the console. */
  readonly mayAccept: boolean;
  readonly memberRoleId: string | null;
  readonly agentRoleId: string | null;
  readonly entranceChannelId: string | null;
  readonly agentsChannelId: string | null;
  /** The invite a member who is not in the server joins it by; null where none is named. */
  readonly inviteUrl: string | null;
  /** Whether the workspace names this server for its agents, in the console's settings (Services). */
  readonly ofWorkspace: boolean;
  readonly problem: string | null;
  readonly problemAt: string | null;
}

/**
 * What a server lists of its roles and its text channels now, for whoever names one: each by name,
 * as Discord orders them, with why it cannot be named where it cannot. Everyone's role, the roles
 * apps hold and a channel the bot does not see are left out.
 */
export interface DiscordChoices {
  readonly guildId: string;
  /** Whether the bot may give a role there at all. */
  readonly givesRoles: boolean;
  /** `manages`: it manages the server or its people; `above`: it does not stand below the bot's own. */
  readonly roles: readonly {
    readonly id: string;
    readonly name: string;
    readonly refused: "manages" | "above" | null;
  }[];
  /** `silent`: the bot sees the channel and may not write in it. */
  readonly channels: readonly {
    readonly id: string;
    readonly name: string;
    readonly category: string | null;
    readonly refused: "silent" | null;
  }[];
  /** The agents' channel as it stands; none where none was made, or someone deleted it. */
  readonly agentsChannel: { readonly id: string; readonly name: string } | null;
}

export type DiscordSecretName = "discordBotToken" | "discordClientSecret";

/** How Discord stands, for whoever keeps the messenger. */
export interface DiscordStatus {
  /** Whether an administrator turned `outbound:discord.com` on. */
  readonly on: boolean;
  readonly next: DiscordStep;
  readonly text: string;
  readonly secrets: Readonly<Record<DiscordSecretName, SecretView>>;
  readonly app: DiscordAppView | null;
  /** The addresses the application's page at Discord takes: what is pressed, and a sign-in's return. */
  readonly interactionsUrl: string | null;
  readonly redirectUrl: string | null;
  /** The link that adds the bot to a server; null until the application is read. */
  readonly installUrl: string | null;
  /** The servers, the connected first. */
  readonly servers: readonly DiscordServerView[];
  /** The application, or an accepted server, where nothing works until somebody acts. */
  readonly broken: readonly BrokenView[];
  /** How many people and how many agent accounts are linked. */
  readonly linked: { readonly people: number; readonly agents: number };
  /**
   * Where the workspace sends its agents at Discord, by the server ids its settings name
   * (Services): `accepted` where one of them is an accepted server here, `elsewhere` where it names
   * only servers that are not, each by its id, and `none` where it names no Discord server.
   */
  readonly agentsServer: {
    readonly state: "accepted" | "elsewhere" | "none";
    readonly elsewhere: readonly string[];
  };
}

/** A member's own account at Discord, as their page and their agent read it. */
export interface DiscordAccountView {
  /** An agent account, which links its bot by the bot's own mark; a person signs in at Discord. */
  readonly agentAccount: boolean;
  /** Whether a link can be begun now: Discord on, the application read, its client secret set. */
  readonly ready: boolean;
  readonly account: {
    readonly userId: string;
    readonly name: string;
    readonly linkedAt: string;
  } | null;
  /**
   * The servers an administrator accepted: `given` where the role the server names for such an
   * account is theirs, `waiting` until the account joins the server, `blocked` where the bot may
   * not give it, `none` where the server names none; the agents' channel, said to an agent
   * account alone; and the invite a person who is not in the server joins it by, where whoever
   * keeps the messenger named one, said to a person alone, since a bot is added and not invited;
   * and, to a person too, whether leave is asked for there, with the server's own command.
   */
  readonly servers: readonly {
    readonly guildId: string;
    readonly name: string | null;
    readonly role: "given" | "waiting" | "blocked" | "none";
    readonly agentsChannelId: string | null;
    readonly inviteUrl: string | null;
    readonly leaveCommand: boolean;
  }[];
}

/** Who is linked to an account at Discord, for whoever keeps the messenger. */
export interface DiscordPeopleReport {
  readonly people: readonly {
    readonly person: PersonBrief;
    readonly kind: "person" | "agent";
    readonly userId: string;
    readonly name: string;
    readonly linkedAt: string;
    /** In how many of the accepted servers that name a role for them the role is theirs. */
    readonly roles: { readonly given: number; readonly of: number };
  }[];
  readonly total: number;
  /**
   * Who is asked to link and has not, people first: every active person while a sign-in can be
   * begun for an accepted server, every active agent account while an accepted server has a place
   * for one, and nobody of a kind that cannot link now.
   */
  readonly unlinked: readonly {
    readonly person: PersonBrief;
    readonly kind: "person" | "agent";
  }[];
  readonly unlinkedTotal: number;
}
