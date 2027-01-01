// The words the pages show, in English and Korean, chosen by the language the console sends:
// the tag's pack, else its primary subtag's, else English. Nothing a page shows is a literal
// elsewhere.
import type {
  AddressState,
  Cadence,
  FixedSecretName,
  HrState,
  MatchState,
  Messenger,
  NoteCode,
  NoticeChoice,
  NoticeGroup,
  Outcome,
  RouteAs,
  RouteKind,
} from "../shared/contracts.js";

/** A note that must be read: a few words that say it, and the sentence under them. */
export interface Note {
  readonly title: string;
  readonly body: string;
}

export interface Words {
  readonly failed: string;
  readonly yes: string;
  readonly no: string;
  readonly never: string;
  readonly refresh: string;
  readonly openSettings: string;
  readonly languages: Readonly<Record<"en" | "ko", string>>;
  readonly connection: {
    readonly title: string;
    readonly lead: string;
    readonly next: string;
    readonly ready: string;
    readonly problem: string;
    /** A connection that broke, at the top of the page. */
    readonly broken: {
      readonly title: (place: string) => string;
      readonly since: (when: string) => string;
      readonly install: string;
      readonly prepare: string;
      readonly addBot: string;
      readonly forget: string;
      readonly forgetSure: string;
    };
    readonly steps: string;
    readonly address: string;
    readonly addressState: Readonly<Record<AddressState, string>>;
    readonly addressHint: Readonly<Record<AddressState, string>>;
    readonly token: string;
    readonly tokenSet: (expires: string) => string;
    readonly tokenPasted: string;
    readonly tokenMissing: string;
    readonly app: string;
    readonly appMissing: string;
    readonly appMade: (appId: string) => string;
    readonly appLanguage: string;
    readonly appName: string;
    readonly appNameHint: string;
    readonly botName: string;
    readonly botNameHint: string;
    readonly icon: string;
    readonly iconHint: string;
    readonly handle: string;
    readonly iconState: Readonly<Record<"none" | "set" | "manual" | "waiting" | "refused", string>>;
    readonly iconManual: string;
    readonly openInSlack: string;
    readonly make: string;
    readonly update: string;
    readonly install: string;
    readonly installedIn: (names: string) => string;
    readonly notInstalled: string;
    readonly installOpen: string;
    readonly installAnother: string;
    readonly installPrepare: string;
    readonly installLink: (until: string) => string;
    readonly installHint: string;
    readonly distribution: string;
    readonly openDistribution: string;
    readonly workspaces: string;
    readonly noWorkspace: string;
    readonly people: string;
    readonly botToken: string;
    readonly tokenKept: string;
    readonly default: string;
    readonly makeDefault: string;
    readonly matchedCount: (count: string) => string;
    readonly notMatchedYet: string;
    readonly remove: string;
    readonly removeSure: string;
    readonly waiting: string;
    readonly accept: string;
    readonly acceptedByAdministrator: string;
    readonly acceptHint: string;
    readonly accountsTitle: string;
    readonly accounts: Readonly<Record<"told" | "administrator", string>>;
    readonly accountsHint: string;
    readonly told: string;
    readonly toldHint: (workspace: string) => string;
    readonly toldNone: string;
    readonly toldUnseen: (count: string) => string;
    readonly project: string;
    readonly toldAdd: string;
    readonly toldRemove: (project: string) => string;
    readonly done: string;
    readonly todo: string;
    readonly blocked: string;
    readonly appEdit: string;
    readonly details: string;
    readonly workspace: string;
    readonly bot: string;
    readonly shortcut: string;
    readonly shortcutOn: string;
    readonly shortcutOff: string;
    readonly renewed: string;
    readonly secrets: string;
    readonly secretNames: Readonly<Record<FixedSecretName, string>>;
    readonly secretFrom: (source: string) => string;
    readonly secretPasted: string;
    readonly secretUnset: string;
    readonly expires: (when: string) => string;
    readonly hr: string;
    readonly hrState: Readonly<Record<HrState, string>>;
    readonly hrHint: Readonly<Record<HrState, string>>;
    /** Which HR is on, and from which one on the messenger reads it. */
    readonly hrVersion: (version: string, from: string) => string;
    readonly hrRole: string;
    readonly hrGranted: string;
    readonly hrNotGranted: string;
    readonly hrGrantHint: string;
    readonly tryIt: string;
    readonly testChannel: string;
    readonly testChannelHint: string;
    readonly test: string;
    readonly disconnect: string;
    readonly disconnectSure: string;
    readonly disconnectHint: string;
    readonly failures: (count: string) => Note;
    /** Discord's part of the page: the application, the addresses it takes, and its servers. */
    readonly discord: {
      readonly title: string;
      readonly lead: string;
      readonly steps: Readonly<Record<"token" | "application" | "signIn" | "server", string>>;
      readonly showSteps: string;
      readonly openPortal: string;
      readonly tokenHow: string;
      readonly notRead: string;
      readonly checked: (when: string) => string;
      readonly botPublic: Note;
      readonly clientSecret: string;
      readonly interactions: string;
      readonly redirect: string;
      readonly atDiscord: string;
      readonly notAtDiscord: string;
      readonly pasteHint: string;
      readonly read: string;
      readonly readAgain: string;
      readonly addBot: string;
      readonly addBotHint: string;
      readonly linked: (people: string, agents: string) => string;
      readonly servers: string;
      readonly readServers: string;
      readonly connected: string;
      readonly ofWorkspace: string;
      readonly acceptHint: string;
      readonly acceptedBy: string;
      readonly accounts: string;
      readonly accountsState: Readonly<Record<"off" | "told" | "administrator", string>>;
      readonly rolesLead: string;
      readonly memberRole: string;
      readonly memberRoleHint: string;
      readonly agentRole: string;
      readonly agentRoleHint: string;
      readonly entrance: string;
      readonly entranceHint: string;
      readonly invite: string;
      readonly inviteHint: string;
      readonly invitePlaceholder: string;
      readonly nameNone: string;
      readonly listing: string;
      readonly listAgain: string;
      readonly notListed: string;
      readonly roleRefused: Readonly<Record<"manages" | "above", string>>;
      readonly roleGone: string;
      readonly channelSilent: string;
      readonly channelGone: string;
      readonly givesNoRoles: Note;
      readonly noRoleToName: Note;
      readonly save: string;
      readonly agentsChannel: string;
      readonly agentsChannelHint: string;
      readonly agentsChannelNeedsRole: string;
      readonly makeAgentsChannel: string;
      readonly agentsChannelGone: string;
      readonly remakeAgentsChannel: string;
      readonly remove: string;
      readonly removeSure: string;
      readonly leave: string;
      readonly leaveSure: string;
    };
  };
  readonly routes: {
    readonly title: string;
    readonly lead: string;
    readonly notConnected: Note;
    readonly list: string;
    readonly none: string;
    readonly kind: string;
    readonly channel: string;
    readonly workspace: string;
    /** Over a Slack workspace and a Discord server alike. */
    readonly place: string;
    readonly placeGone: string;
    readonly language: string;
    readonly as: string;
    readonly kinds: Readonly<Record<RouteKind, string>>;
    readonly kindHints: Readonly<Record<RouteKind, string>>;
    readonly asNames: Readonly<Record<RouteAs, string>>;
    readonly asHints: Readonly<Record<RouteAs, string>>;
    readonly asAtDiscord: string;
    readonly remove: string;
    readonly add: string;
    readonly save: string;
    readonly channelPick: string;
    readonly channelPrivate: string;
    /** Of a channel at Discord, that everyone in the server reads it. */
    readonly channelOpen: string;
    readonly channelMissing: string;
    readonly open: Note;
    readonly openMay: string;
    readonly openFirst: string;
    readonly noChannels: string;
    readonly connectFirst: string;
    readonly saved: string;
  };
  readonly people: {
    readonly title: string;
    readonly lead: string;
    readonly notConnected: Note;
    readonly matchNow: string;
    readonly lastMatched: string;
    readonly matchedAt: (when: string) => string;
    readonly neverMatched: string;
    readonly states: Readonly<Record<MatchState, string>>;
    /** What a state means for whoever has no account in Slack, and what mends it: of all of them, not of one. */
    readonly stateHints: Readonly<Record<Exclude<MatchState, "matched">, string>>;
    readonly all: string;
    readonly person: string;
    readonly state: string;
    readonly account: string;
    readonly accountIn: (name: string, workspace: string) => string;
    readonly nobody: string;
    readonly more: (shown: string, total: string) => string;
    /** Who is linked to an account at Discord, under the Slack accounts. */
    readonly discord: {
      readonly title: string;
      readonly lead: string;
      readonly nobody: string;
      readonly kind: string;
      readonly kinds: Readonly<Record<"person" | "agent", string>>;
      readonly account: string;
      readonly linkedAt: string;
      readonly roles: string;
      readonly rolesOf: (given: string, of: string) => string;
      readonly unlink: string;
      readonly unlinkSure: string;
      readonly unlinked: (count: string) => string;
      readonly unlinkedHint: string;
    };
  };
  readonly notifications: {
    readonly title: string;
    readonly lead: string;
    /** With no account in either: what links one, in Slack alone and where Discord is on too. */
    readonly noAccount: Note & { readonly bodyDiscord: string };
    readonly choose: string;
    readonly chooseHint: string;
    readonly chooseHintOff: string;
    readonly offThere: string;
    readonly projectsOff: (names: string) => string;
    readonly openConsole: string;
    readonly groups: Readonly<Record<NoticeGroup, string>>;
    readonly kinds: Readonly<Record<NoticeChoice, string>>;
    readonly when: string;
    readonly cadences: Readonly<Record<Cadence, string>>;
    readonly at: string;
    readonly atHint: (zone: string) => string;
    readonly save: string;
    /** The console's own settings, where what one is told at all is chosen. */
    readonly where: string;
    readonly whereHint: Readonly<Record<Messenger, string>>;
    /** The messenger one is told in, where one has an account in both. */
    readonly messenger: string;
    readonly messengerHint: string;
    /** The way to the page that links one's account at Discord, where one has none. */
    readonly linkDiscord: string;
    readonly linkDiscordHint: string;
    readonly waiting: (count: string) => string;
    readonly defaults: string;
    /** What the defaults are, Slack among them where one has an account in both. */
    readonly defaultsHint: (both: boolean) => string;
    readonly reset: string;
  };
  /** A member's own account at Discord. */
  readonly discord: {
    readonly title: string;
    readonly lead: string;
    readonly notReady: Note;
    readonly link: string;
    readonly linkWhy: string;
    readonly linkHint: string;
    readonly connect: string;
    readonly approve: string;
    readonly approveHint: (until: string) => string;
    readonly account: string;
    readonly name: string;
    readonly id: string;
    readonly linkedAt: string;
    readonly servers: string;
    readonly noServers: string;
    /** That what the console tells one can be read there, and the way to choose it. */
    /** Leave asked for with the server's own command. */
    readonly leave: string;
    readonly leaveHint: string;
    readonly told: string;
    readonly toldHint: string;
    readonly toldPress: string;
    readonly standing: Readonly<Record<"given" | "waiting" | "blocked" | "none", string>>;
    readonly standingHint: Readonly<Record<"waiting" | "blocked" | "none", string>>;
    readonly join: (server: string) => string;
    readonly joinHint: string;
    readonly agentsChannel: string;
    readonly retry: string;
    readonly disconnect: string;
    readonly disconnectSure: string;
    readonly disconnectHint: string;
    readonly agent: Note;
    readonly agentBegin: string;
    readonly agentConfirm: string;
  };
  readonly activity: {
    readonly title: string;
    readonly lead: string;
    readonly all: string;
    readonly outcomes: Readonly<Record<Outcome, string>>;
    readonly when: string;
    readonly event: string;
    readonly outcome: string;
    readonly note: string;
    readonly attempt: string;
    readonly none: string;
    readonly kinds: Readonly<Record<string, string>>;
    readonly notes: Readonly<Record<NoteCode, (detail: string) => string>>;
  };
}

/**
 * What a delivery's note says after a step asked, where more people decide it than Slack is asked
 * for: how many the step passed over, whom the console asks all the same. Nothing where none.
 */
const passedOver = {
  en: (passed: string): string =>
    passed === ""
      ? ""
      : passed === "1"
        ? " 1 more who decides was not asked in Slack: the console asks them."
        : ` ${passed} more who decide were not asked in Slack: the console asks them.`,
  ko: (passed: string): string =>
    passed === "" ? "" : ` 결재자 ${passed}명은 Slack에서 묻지 않았고, 콘솔에서 묻습니다.`,
};

const EN: Words = {
  failed: "Something went wrong.",
  yes: "Yes",
  no: "No",
  never: "Never",
  refresh: "Refresh",
  openSettings: "Open the plugin's settings",
  languages: { en: "English", ko: "Korean" },
  connection: {
    title: "Connection",
    lead: "The console connected to Slack, through an app it makes and keeps, and to Discord, through the organization's own application.",
    next: "Next",
    ready: "Ready",
    problem: "Something went wrong",
    broken: {
      title: (place) => `${place} is disconnected`,
      since: (when) => `Since ${when}.`,
      install: "Install in Slack again",
      prepare: "Prepare a link to install it again",
      addBot: "Add the bot again",
      forget: "Take it off this page",
      forgetSure: "Press again to take it off",
    },
    steps: "Connecting Slack",
    address: "The console's address",
    addressState: {
      ok: "Reachable",
      none: "None",
      not_https: "Not https",
      private: "Private",
    },
    addressHint: {
      ok: "Slack reaches the console at this address.",
      none: "The deployment names no public address (PUBLIC_URL), so Slack cannot reach the console.",
      not_https:
        "Slack reaches an app over https alone; the deployment serves the console over https first.",
      private:
        "This address is on this machine or a private network, where Slack cannot reach it. Slack needs a public https address.",
    },
    token: "App configuration token",
    tokenSet: (expires) => `Set; renewed by the plugin, next before ${expires}`,
    tokenPasted: "Set by an administrator; the plugin renews it within the hour",
    tokenMissing:
      "Not set. At api.slack.com/apps, under Your App Configuration Tokens, generate a token for the workspace; an administrator pastes the access token and the refresh token on the plugin's settings page.",
    app: "The app",
    appMissing:
      "Not made yet. The plugin makes it from its manifest, with the configuration token.",
    appMade: (appId) => `Made in Slack (${appId}).`,
    appLanguage: "Language in Slack",
    appName: "App name",
    appNameHint: "Up to 35 characters, in any script. Left empty, the language's own.",
    botName: "Bot name",
    botNameHint:
      "Latin letters, digits, spaces, '.', '_' and '-', 80 at most: Slack makes the handle (@) from it. Renamed once installed, the handle may stay; disconnect and connect again while nobody uses the app.",
    icon: "Icon",
    iconHint:
      "The public https address of a square image of 512 to 2000 pixels, which Slack fetches.",
    handle: "Handle",
    iconState: {
      none: "Slack's own",
      set: "Set",
      manual: "Upload by hand",
      waiting: "Not set yet",
      refused: "Refused by Slack",
    },
    iconManual:
      "The configuration token may not set the icon: upload it on Slack's page of the app, under Display Information.",
    openInSlack: "Open in Slack",
    make: "Make the app",
    update: "Update the app",
    install: "Installed in a workspace",
    installedIn: (names) => `Installed in ${names}.`,
    notInstalled: "Not installed yet.",
    installOpen: "Install in Slack",
    installAnother: "Install in another workspace",
    installPrepare: "Prepare an installation link",
    installLink: (until) =>
      `Or hand this link to whoever may install apps there. It is good once, until ${until}:`,
    installHint:
      "Someone who may install apps in a workspace opens it in a new tab, with or without an account on the console; Slack then opens the app there.",
    distribution:
      "A workspace other than the one the app was made in takes it once its distribution is turned on, once, on Slack's page: Activate Public Distribution.",
    openDistribution: "Open Slack's distribution page",
    workspaces: "Slack workspaces",
    noWorkspace: "The app is not installed in a workspace yet.",
    people: "People",
    botToken: "Bot token",
    tokenKept: "Kept",
    default: "Default",
    makeDefault: "Make default",
    matchedCount: (count) => `${count} matched`,
    notMatchedYet: "Matched within the hour",
    remove: "Disconnect",
    removeSure: "Press again to uninstall",
    waiting: "Waiting",
    accept: "Accept",
    acceptedByAdministrator: "An administrator accepts it",
    acceptHint:
      "A workspace that installed the app through a link waits until an administrator of the console accepts it, since its members' email addresses then stand for people here: nothing is matched or told there before. Accept only a workspace you know; disconnect any other.",
    accountsTitle: "Whose account is whose, for agent accounts",
    accounts: { told: "On", administrator: "Not until an administrator accepts it" },
    accountsHint:
      "An agent account is told which member wrote to it in Slack, and takes a supervisor's word there as an instruction: so only of a workspace an administrator of the console accepted.",
    told: "Where projects are told",
    toldHint: (workspace) =>
      `Projects are told in ${workspace}, the default. Add only those told in another workspace; whoever has no account there is told in the default.`,
    toldNone: "No project is told here.",
    toldUnseen: (count) => `${count} more are projects you may not see.`,
    project: "Project",
    toldAdd: "Add",
    toldRemove: (project) => `Tell ${project} in the default again`,
    done: "Done",
    todo: "To do",
    blocked: "Opens once the steps above are done.",
    appEdit: "Change the language, the names or the icon",
    details: "The Slack app",
    workspace: "Workspace",
    bot: "Bot user",
    shortcut: "Leave shortcut",
    shortcutOn: "In the app",
    shortcutOff: "Not in the app",
    renewed: "Token renewed",
    secrets: "Secrets",
    secretNames: {
      slackConfigToken: "App configuration token",
      slackConfigRefreshToken: "Configuration refresh token",
      slackClientSecret: "Client secret",
      slackSigningSecret: "Signing secret",
    },
    secretFrom: (source) => `Received from ${source}`,
    secretPasted: "Set by an administrator",
    secretUnset: "Not set",
    expires: (when) => `expires ${when}`,
    hr: "HR",
    hrState: {
      on: "Connected",
      off: "Off",
      no_capability: "Not allowed",
      outside: "Other version",
    },
    hrHint: {
      on: "Leave is requested and cancelled from Slack with the shortcut, and each request's thread follows HR's events.",
      off: "HR is not enabled, so the shortcut is not in the app and no thread is begun.",
      no_capability:
        "HR's api is not turned on for the messenger: an administrator turns \"Plugin hr\" (plugins:hr) on, on the plugin's settings page.",
      outside:
        "This version of HR is not one the messenger was written for, so it leaves HR alone.",
    },
    hrVersion: (version, from) => `HR ${version}; the messenger reads HR from ${from} on`,
    hrRole: "Role asked of HR",
    hrGranted: "Granted",
    hrNotGranted: "Not granted",
    hrGrantHint:
      "Without HR's role the messenger cannot read a request, and no thread is begun. An administrator grants it on the plugin's settings page.",
    tryIt: "Try it in Slack",
    testChannel: "Channel",
    testChannelHint: "A channel's id (C0123ABCD); left empty, a direct message to you.",
    test: "Send a test message",
    disconnect: "Disconnect everything",
    disconnectSure: "Press again to uninstall and delete",
    disconnectHint:
      "Uninstalls the app from every workspace and deletes it, to start again with a new one. Each workspace keeps its routes and its matched accounts, which come back when the app is installed there again.",
    failures: (count) => ({
      title: `${count} deliveries failed in the last day`,
      body: "The Activity page says why.",
    }),
    discord: {
      title: "Discord",
      lead: "The organization's own application at Discord: the servers its bot is in, whose account there is whose, and the role a linked account is given. A member who links theirs can be told there of what the console tells them; and a route tells a server's channel of approved leave.",
      steps: {
        token: "The bot's token",
        application: "The application",
        signIn: "Signing in and /link",
        server: "The bot in a server",
      },
      showSteps: "Show how it is set up",
      openPortal: "Open Discord's developer portal",
      tokenHow:
        "Make an application at Discord's developer portal and reset the token on its Bot page. An administrator pastes it into the plugin's settings.",
      notRead:
        "The token says which application it is of: read it, and its name and id stand here.",
      checked: (when) => `read ${when}`,
      botPublic: {
        title: "Anyone can add this bot to a server",
        body: "On the application's Bot page at Discord, turn Public Bot off, so that its owner alone adds it. A server someone else added still waits here to be accepted.",
      },
      clientSecret: "Client secret",
      interactions: "Interactions Endpoint URL",
      redirect: "OAuth2 redirect",
      atDiscord: "Set at Discord",
      notAtDiscord: "Not at Discord yet",
      pasteHint:
        "On the application's page at Discord: the client secret is under OAuth2, and an administrator pastes it into the plugin's settings; the redirect is added under OAuth2, Redirects. The plugin sets the Interactions Endpoint URL itself; where Discord did not take it, paste it under General Information. Then read the application again.",
      read: "Read the application",
      readAgain: "Read the application again",
      addBot: "Add the bot to a server",
      addBotHint:
        "Whoever manages the server opens this and approves at Discord. Then read the application again: the server is listed below and waits to be accepted.",
      linked: (people, agents) =>
        `Linked accounts: ${people} of people, ${agents} of agent accounts.`,
      servers: "Discord servers",
      readServers: "Read the servers again",
      connected: "Connected",
      ofWorkspace: "The agents' server",
      acceptHint:
        "A server the bot was added to waits until an administrator of the console accepts it, since an account linked there then stands for its member to an agent account. Accept only a server you know, and take the bot out of any other.",
      acceptedBy: "Accepted by",
      accounts: "Whose account is whose",
      accountsState: {
        off: "Off",
        told: "Told to the console",
        administrator: "Not until an administrator accepts it",
      },
      rolesLead:
        "A role is given to every linked account and taken back when its link is dropped. Name one that opens channels: one that manages the server is not taken, and the bot gives only roles below its own.",
      memberRole: "Role of linked people",
      memberRoleHint: "Given to each person who links an account.",
      agentRole: "Role of agent accounts' bots",
      agentRoleHint: "Given to each agent account's bot, and opens the agents' channel.",
      entrance: "Entrance channel",
      entranceHint: "Where an agent account's bot proves it is the account's own.",
      invite: "Invite link",
      inviteHint:
        "Shown on My Discord account to a member who is not in the server yet. One that never expires; left empty, no way in is shown.",
      invitePlaceholder: "https://discord.gg/…",
      nameNone: "None",
      listing: "Reading from Discord…",
      listAgain: "Read the list again",
      notListed: "The roles and channels could not be listed; name them by their ids",
      roleRefused: {
        manages: "manages the server or mentions everyone",
        above: "not below the bot's role",
      },
      roleGone: "gone at Discord",
      channelSilent: "the bot may not write there",
      channelGone: "not seen by the bot any more",
      givesNoRoles: {
        title: "The bot may not give roles in this server",
        body: "In the server's settings at Discord, allow the bot's role to manage roles, or add the bot again.",
      },
      noRoleToName: {
        title: "This server has no role to name yet",
        body: "In the server's settings at Discord, under Roles, make one that opens channels for linked people and another for agent accounts' bots, both below the bot's role. Then read the list again.",
      },
      save: "Save",
      agentsChannel: "Agents' channel",
      agentsChannelHint:
        "A channel the agent accounts' role alone sees, where the agents open threads between themselves.",
      agentsChannelNeedsRole: "Name a role of agent accounts' bots first.",
      makeAgentsChannel: "Make the agents' channel",
      agentsChannelGone: "Gone at Discord",
      remakeAgentsChannel: "Make it again",
      remove: "Disconnect",
      removeSure: "Press again to disconnect",
      leave: "Take the bot out",
      leaveSure: "Press again to take it out",
    },
  },
  routes: {
    title: "Routes",
    lead: "Which events go to which channel, in which language, under whose name.",
    notConnected: {
      title: "Connect Slack or Discord first",
      body: "A route names a channel of a Slack workspace or of a Discord server.",
    },
    list: "Routes",
    none: "No route yet: nothing goes to a channel.",
    kind: "What",
    channel: "Channel",
    workspace: "Workspace",
    place: "Workspace or server",
    placeGone: "Not connected now",
    language: "Language",
    as: "Under whose name",
    kinds: { "hr:leave-approved": "Leave, once approved" },
    kindHints: {
      "hr:leave-approved":
        "Who is out and when, with the kind of leave where HR shows it to colleagues; never the reason. Struck through if it is cancelled.",
    },
    asNames: { person: "The person's", app: "The app's" },
    asHints: {
      person:
        "In the person's name and picture, under the app's mark; the app's, naming them, where their account is not matched.",
      app: "Always the app's, naming the person.",
    },
    asAtDiscord:
      "The app's: a bot writes at Discord under no other name. The person is mentioned, and leave is told only of someone who linked an account and is in the server.",
    remove: "Remove",
    add: "Add a route",
    save: "Save the route",
    channelPick: "Choose a channel",
    channelPrivate: "private",
    channelOpen: "everyone reads it",
    channelMissing: "A channel missing here is one the bot does not see or write in at Discord.",
    open: {
      title: "Everyone in the server reads this channel",
      body: "Those the console does not know among them. A channel only your people see keeps who is on leave to them.",
    },
    openMay: "Everyone there may read who is on leave",
    openFirst: "Say that everyone in the server may read it, or choose another channel.",
    noChannels: "There is no channel the app can post to.",
    connectFirst: "Connect Slack or Discord to choose a channel",
    saved: "Saved.",
  },
  people: {
    title: "People",
    lead: "Each person matched to their Slack account by email: the console's address against the workspace's members.",
    notConnected: {
      title: "Connect Slack first",
      body: "Then the people are matched within the hour, and every day after.",
    },
    matchNow: "Match now",
    lastMatched: "Last matched",
    matchedAt: (when) => when,
    neverMatched: "Not matched yet",
    states: {
      matched: "Matched",
      no_email: "No email",
      no_account: "No account",
      not_checked: "Not checked",
    },
    stateHints: {
      no_email:
        "The console knows no address for them: an administrator writes it on the console's People page.",
      no_account: "No member of any workspace the app is in has their address.",
      not_checked: "Matched at the next run.",
    },
    all: "Everyone",
    person: "Person",
    state: "State",
    account: "Slack account",
    accountIn: (name, workspace) => `${name} in ${workspace}`,
    nobody: "Nobody here.",
    more: (shown, total) => `${shown} of ${total} shown.`,
    discord: {
      title: "Discord",
      lead: "Whoever linked an account at Discord: a person by signing in there from the console, an agent account by its bot's own mark. Nobody is matched by email.",
      nobody: "Nobody is linked yet.",
      kind: "Kind",
      kinds: { person: "Person", agent: "Agent account" },
      account: "Discord account",
      linkedAt: "Linked",
      roles: "Roles",
      rolesOf: (given, of) => `${given} of ${of} given`,
      unlink: "Drop the link",
      unlinkSure: "Press again to drop it",
      unlinked: (count) => `Not linked yet · ${count}`,
      unlinkedHint:
        "The console's front page asks each of them to link, and tells them of it once. A person signs in at Discord themselves; nobody links for them.",
    },
  },
  notifications: {
    title: "My messenger notifications",
    lead: "Which of what the console tells you reaches you in a messenger too, where and when. Your agent chooses the same with notify.",
    noAccount: {
      title: "No account of yours is linked",
      body: "Nothing reaches you yet: no account of yours is matched in a Slack workspace the app is in. The address in Slack has to be the one the console knows for you.",
      bodyDiscord:
        "Nothing reaches you yet. Link your account at Discord, or use the address the console knows for you in a Slack workspace the app is in.",
    },
    choose: "What, and when",
    chooseHint:
      "What is off in the console stays off here. Turn it on in its notification settings, or by a task's bell.",
    chooseHintOff:
      "What is dimmed is off in the console. Turn it on in its notification settings, or by a task's bell.",
    offThere: "Off in the console",
    projectsOff: (names) =>
      `Projects off in the console: ${names}. Of those, only tasks whose bell is on are sent.`,
    openConsole: "Console notification settings",
    groups: {
      tasks: "Tasks",
      decisions: "Decisions",
      agents: "Agent accounts",
      plugins: "Plugins",
      membership: "Membership",
      skills: "Skills",
      workspace: "The workspace",
      followed: "Tasks whose bell is on",
    },
    kinds: {
      assigned: "Given to you",
      ready: "Ready to begin",
      review: "Review",
      moved: "Moved",
      changed: "Changed",
      mentioned: "Named in a comment",
      commented: "Comment",
      archived: "Put away",
      decision: "Waits for your answer",
      answered: "Your question was answered",
      agent: "Your agent account",
      plugin: "From a plugin",
      added: "Added to a project",
      skills: "The skills you keep",
      workspace: "How the workspace stands",
      joined: "A new member",
      followed: "Everything on them",
    },
    when: "When",
    cadences: { now: "As it happens", daily: "Once a day" },
    at: "At",
    atHint: (zone) => `In the workspace's time zone, ${zone}, within a few minutes after.`,
    save: "Save",
    where: "Where",
    whereHint: {
      slack:
        "You are told in Slack, in a direct message: in the workspace the project is told in where you have an account there, else the default.",
      discord:
        "You are told at Discord, in a direct message from the console's bot. Allow direct messages in the server's privacy settings there, or none arrives.",
    },
    messenger: "Messenger",
    messengerHint: "You have an account in both. You are told in one of them, never in both.",
    linkDiscord: "Link my Discord account",
    linkDiscordHint: "With your account at Discord linked, you can be told there instead.",
    waiting: (count) => `${count} waiting for the day's message.`,
    defaults: "Back to the defaults",
    defaultsHint: (both) =>
      `Everything the console tells you, as it happens${both ? ", in Slack" : ""}.`,
    reset: "Reset",
  },
  discord: {
    title: "My Discord account",
    lead: "Your account at Discord, linked to you on the console.",
    notReady: {
      title: "Discord is not set up here yet",
      body: "Whoever keeps the messenger finishes it first; then you link your account on this page.",
    },
    link: "Link your account",
    linkWhy:
      "Once linked, agent accounts know that it is you who writes to them at Discord, each server gives you its role, and what the console tells you can reach you there. Your agent does the same with discord-link.",
    linkHint:
      "You sign in at Discord and approve. The console is told which account is yours, by its id and its name, and nothing else of it is read or kept; the role each server names for linked people is then given to it. Members who are in a server with you see this account mentioned where a message of theirs from the console names you.",
    connect: "Connect my Discord account",
    approve: "Approve at Discord",
    approveHint: (until) =>
      `Opens Discord in a new tab. Approve there in this browser, where you are signed in to the console, before ${until}; this page shows the account once you are back.`,
    account: "Your account",
    name: "Account",
    id: "Discord id",
    linkedAt: "Linked",
    servers: "Servers",
    noServers: "No server is connected yet.",
    leave: "Time off",
    leaveHint:
      "Type `/time-off` in the server to request time off or to cancel yours. What it answers is shown to you alone.",
    told: "Notifications",
    toldHint:
      "What the console tells you can reach you here in a direct message. With an account in Slack too, you are told there unless you choose Discord.",
    toldPress: "Choose where I am told",
    standing: {
      given: "Role given",
      waiting: "Waiting",
      blocked: "Not given yet",
      none: "No role",
    },
    standingHint: {
      waiting: "The role follows once this account has joined the server: join it, then try again.",
      blocked:
        "The bot may not give it in this server yet. It follows once whoever keeps the messenger has mended that.",
      none: "This server names no role for a linked account.",
    },
    join: (server) => `Join ${server}`,
    joinHint: "Not in the server yet? Join it with the account you link:",
    agentsChannel: "Agents' channel",
    retry: "Try my roles again",
    disconnect: "Disconnect",
    disconnectSure: "Press again to disconnect",
    disconnectHint:
      "Disconnecting takes back the roles given, and tells the console the account is no longer yours.",
    agent: {
      title: "An agent account links its own bot",
      body: "This is an agent account, which signs in nowhere. It says which bot at Discord is its own, the plugin writes a message for that bot in a server's entrance channel, the bot leaves its mark on it with its own token, and the agent confirms. The agent runs both itself:",
    },
    agentBegin: "console plugin messenger discord-bot --bot <the bot's user id>",
    agentConfirm: "console plugin messenger discord-bot --confirm",
  },
  activity: {
    title: "Activity",
    lead: "How each notification the messenger had someone to send to went, kept for a month. Whose it was and what it was about are not shown.",
    all: "All",
    outcomes: { sent: "Sent", skipped: "Passed over", failed: "Failed" },
    when: "When",
    event: "Event",
    outcome: "Outcome",
    note: "What happened",
    attempt: "Try",
    none: "Nothing yet.",
    kinds: {
      "plugin:hr:leave-requested": "Leave requested",
      "plugin:hr:leave-advanced": "Next step",
      "plugin:hr:leave-approved": "Leave approved",
      "plugin:hr:leave-rejected": "Leave rejected",
      "plugin:hr:leave-returned": "Sent back",
      "plugin:hr:leave-cancelling": "Cancellation asked",
      "plugin:hr:leave-cancelled": "Leave cancelled",
      "plugin:hr:leave-kept": "Leave kept",
      "console:task.created": "Task created",
      "console:task.updated": "Task changed",
      "console:task.moved": "Task moved",
      "console:task.commented": "Task commented",
      "console:task.archived": "Task put away",
      "console:run.ended": "Run ended",
      "console:decision.raised": "Decision raised",
      "console:decision.addressed": "Decision addressed",
      "console:decision.answered": "Decision answered",
      "console:agent.state_changed": "Agent account state",
      "console:agent.move_changed": "Agent account move",
      "console:agent.sign_in_ending": "Agent account sign-in ending",
      "console:plugin.notified": "Plugin's notice",
      "console:workspace.directory_changed": "Check of who is in",
      "console:workspace.notified": "Console's notice",
      "console:workspace.notes_waiting": "Notes on the skills",
      "console:project.member_added": "Added to a project",
    },
    notes: {
      told: (count) => (count === "1" ? "Sent on to 1 person." : `Sent on to ${count} people.`),
      unreached: () => "Nobody the console told of it takes it in a messenger.",
      no_words: () =>
        "The console told someone of it, and it says nothing the messenger can send on.",
      thread: (passed) => `The conversation is begun and the step asked.${passedOver.en(passed)}`,
      nobody: () => "Nobody of this request is in Slack.",
      next_step: (passed) => `The step is closed and the next asked.${passedOver.en(passed)}`,
      approved: (posts) =>
        `Said in the request's thread where it has one; ${posts === "1" ? "1 channel post" : `${posts} channel posts`}.`,
      approved_partly: (channels) =>
        `Said in the request's thread where it has one; not posted to ${channels}.`,
      approved_unshown: () =>
        "Said in the thread; no channel is told, since HR's calendar does not show it to everyone.",
      unshown: () => "No channel is told: HR's calendar does not show it to everyone.",
      rejected: () => "The rejection is said in the thread.",
      returned: () => "The request sent back is said in the thread.",
      cancel_asked: (passed) => `The cancellation is asked in the thread.${passedOver.en(passed)}`,
      cancelled: (places) => `Struck through in ${places} places.`,
      cancelled_partly: (channels) => `Struck through; not in ${channels}.`,
      kept: () => "The leave kept is said in the thread.",
      no_thread: () => "Nothing was told of this request before.",
      nothing_there: () =>
        "Nothing to say of it at Discord: what waits for an answer is asked as a decision of its own.",
      not_leave: () => "Not an event the messenger tells.",
      not_connected: () => "No messenger is connected.",
      no_capability: () => "HR's api is not turned on for the messenger.",
      outside: (version) => `HR ${version} is not a version the messenger reads.`,
      no_grant: () => "The messenger holds no role in HR to read the request.",
      hidden: () => "HR does not show the messenger the request.",
      slack: (code) => `Slack refused: ${code}.`,
      discord: (code) => `Discord refused: ${code}.`,
      console: (code) => `The console refused: ${code}.`,
      rate_limited: () => "The messenger was asked to wait; the console tries again.",
      failed: () => "Something went wrong.",
    },
  },
};

const KO: Words = {
  failed: "문제가 생겼습니다.",
  yes: "예",
  no: "아니요",
  never: "없음",
  refresh: "새로고침",
  openSettings: "플러그인 설정 열기",
  languages: { en: "영어", ko: "한국어" },
  connection: {
    title: "연결",
    lead: "콘솔을 Slack과 Discord에 연결합니다. Slack 앱은 콘솔이 만들어 관리하고, Discord는 조직이 만든 애플리케이션을 씁니다.",
    next: "다음 할 일",
    ready: "준비 완료",
    problem: "문제가 생겼습니다",
    broken: {
      title: (place) => `${place} 연결이 끊겼습니다`,
      since: (when) => `끊긴 때: ${when}.`,
      install: "Slack에 다시 설치",
      prepare: "다시 설치할 링크 만들기",
      addBot: "봇 다시 넣기",
      forget: "목록에서 지우기",
      forgetSure: "한 번 더 누르면 지웁니다",
    },
    steps: "Slack 연결하기",
    address: "콘솔 주소",
    addressState: {
      ok: "연결 가능",
      none: "없음",
      not_https: "https 아님",
      private: "사설 주소",
    },
    addressHint: {
      ok: "Slack이 이 주소로 콘솔에 닿습니다.",
      none: "배포에 공개 주소(PUBLIC_URL)가 없어 Slack이 콘솔에 닿을 수 없습니다.",
      not_https: "Slack은 https로만 앱에 닿습니다. 배포에서 먼저 콘솔을 https로 서비스해야 합니다.",
      private:
        "이 주소는 이 컴퓨터나 사설망에 있어 Slack이 닿을 수 없습니다. Slack에는 공개된 https 주소가 필요합니다.",
    },
    token: "앱 설정 토큰",
    tokenSet: (expires) => `설정됨. 플러그인이 갱신하며, 다음 갱신은 ${expires} 전`,
    tokenPasted: "관리자가 설정함. 플러그인이 한 시간 안에 갱신합니다",
    tokenMissing:
      "설정되지 않았습니다. api.slack.com/apps의 Your App Configuration Tokens에서 워크스페이스의 토큰을 만들고, 관리자가 Access Token과 Refresh Token을 플러그인 설정 페이지에 붙여 넣으세요.",
    app: "앱",
    appMissing: "아직 만들지 않았습니다. 플러그인이 설정 토큰으로 매니페스트에서 앱을 만듭니다.",
    appMade: (appId) => `Slack에 만들어짐 (${appId}).`,
    appLanguage: "Slack에서 쓰는 언어",
    appName: "앱 이름",
    appNameHint: "35자까지, 한글도 됩니다. 비우면 언어별 기본값입니다.",
    botName: "봇 이름",
    botNameHint:
      "라틴 문자, 숫자, 공백, '.', '_', '-'로 80자까지. Slack이 이 이름에서 핸들(@)을 만듭니다. 설치한 뒤 바꾸면 핸들은 그대로일 수 있으니, 아무도 쓰지 않을 때 연결을 해제하고 다시 연결하세요.",
    icon: "아이콘",
    iconHint: "512~2000px 정사각형 이미지의 공개 https 주소. Slack이 직접 가져갑니다.",
    handle: "핸들",
    iconState: {
      none: "Slack 기본",
      set: "올림",
      manual: "손으로 올려야 함",
      waiting: "아직 올리지 않음",
      refused: "Slack이 받지 않음",
    },
    iconManual:
      "설정 토큰으로는 아이콘을 올릴 수 없습니다. Slack의 앱 페이지 Display Information에서 올리세요.",
    openInSlack: "Slack에서 열기",
    make: "앱 만들기",
    update: "앱 업데이트",
    install: "워크스페이스에 설치",
    installedIn: (names) => `${names}에 설치됨.`,
    notInstalled: "아직 설치하지 않았습니다.",
    installOpen: "Slack에 설치",
    installAnother: "다른 워크스페이스에 설치",
    installPrepare: "설치 링크 만들기",
    installLink: (until) =>
      `또는 그곳에 앱을 설치할 수 있는 사람에게 이 링크를 전하세요. ${until}까지 한 번 쓸 수 있습니다:`,
    installHint:
      "워크스페이스에 앱을 설치할 수 있는 사람이 새 탭에서 엽니다. 콘솔 계정이 없어도 됩니다. 설치하면 Slack이 그곳에서 앱을 엽니다.",
    distribution:
      "앱을 만든 워크스페이스가 아닌 곳에 설치하려면, Slack 페이지의 Activate Public Distribution에서 배포를 한 번 활성화해야 합니다.",
    openDistribution: "Slack 배포 페이지 열기",
    workspaces: "Slack 워크스페이스",
    noWorkspace: "아직 앱을 설치한 워크스페이스가 없습니다.",
    people: "사람",
    botToken: "봇 토큰",
    tokenKept: "보관됨",
    default: "기본",
    makeDefault: "기본으로",
    matchedCount: (count) => `${count}명 연결`,
    notMatchedYet: "한 시간 안에 연결",
    remove: "연결 해제",
    removeSure: "한 번 더 누르면 제거합니다",
    waiting: "수락 대기",
    accept: "수락",
    acceptedByAdministrator: "관리자가 수락합니다",
    acceptHint:
      "링크로 앱을 설치한 워크스페이스는 콘솔 관리자가 수락할 때까지 기다립니다. 수락하면 그곳 구성원의 이메일 주소로 콘솔의 사람을 알아보기 때문입니다. 그 전에는 계정을 연결하지도, 알리지도 않습니다. 아는 워크스페이스만 수락하고, 아니면 연결을 해제하세요.",
    accountsTitle: "에이전트 계정에 알리는 계정 연결",
    accounts: { told: "활성", administrator: "관리자의 수락이 필요함" },
    accountsHint:
      "에이전트 계정은 Slack에서 어느 구성원이 썼는지 듣고, 감독자의 말을 지시로 받습니다. 그래서 콘솔 관리자가 수락한 워크스페이스의 계정 연결만 알립니다.",
    told: "프로젝트를 알리는 곳",
    toldHint: (workspace) =>
      `프로젝트는 기본 워크스페이스인 ${workspace}에 알립니다. 다른 워크스페이스에 알릴 것만 추가하세요. 그곳에 계정이 없는 사람에게는 기본 워크스페이스에서 알립니다.`,
    toldNone: "여기에 알리는 프로젝트가 없습니다.",
    toldUnseen: (count) => `볼 수 없는 프로젝트 ${count}개가 더 있습니다.`,
    project: "프로젝트",
    toldAdd: "추가",
    toldRemove: (project) => `${project}: 기본 워크스페이스로 되돌리기`,
    done: "완료",
    todo: "할 일",
    blocked: "위 단계를 마치면 열립니다.",
    appEdit: "언어, 이름, 아이콘 바꾸기",
    details: "Slack 앱",
    workspace: "워크스페이스",
    bot: "봇 사용자",
    shortcut: "휴가 단축키",
    shortcutOn: "앱에 있음",
    shortcutOff: "앱에 없음",
    renewed: "토큰 갱신",
    secrets: "비밀 값",
    secretNames: {
      slackConfigToken: "앱 설정 토큰",
      slackConfigRefreshToken: "설정 갱신 토큰",
      slackClientSecret: "클라이언트 시크릿",
      slackSigningSecret: "서명 시크릿",
    },
    secretFrom: (source) => `${source}에서 받아 저장됨`,
    secretPasted: "관리자가 설정",
    secretUnset: "없음",
    expires: (when) => `${when} 만료`,
    hr: "HR",
    hrState: {
      on: "연결됨",
      off: "비활성",
      no_capability: "허용 안 됨",
      outside: "다른 버전",
    },
    hrHint: {
      on: "Slack에서 단축키로 휴가를 신청하고 취소하며, 신청마다 HR의 알림을 따라 스레드가 이어집니다.",
      off: "HR이 활성화되어 있지 않아 단축키가 앱에 없고 스레드도 만들지 않습니다.",
      no_capability:
        '메신저에 HR의 api가 활성화되어 있지 않습니다. 관리자가 플러그인 설정 페이지에서 "플러그인 hr 호출"(plugins:hr)을 활성화해야 합니다.',
      outside: "메신저가 읽도록 만들어진 HR 버전이 아니라 HR을 건드리지 않습니다.",
    },
    hrVersion: (version, from) => `HR ${version} · 메신저는 HR ${from}부터 지원합니다`,
    hrRole: "HR에 요청한 역할",
    hrGranted: "부여됨",
    hrNotGranted: "부여되지 않음",
    hrGrantHint:
      "HR의 역할이 없으면 메신저가 신청을 읽지 못해 스레드를 만들지 않습니다. 관리자가 플러그인 설정 페이지에서 부여합니다.",
    tryIt: "Slack에서 시험해 보기",
    testChannel: "채널",
    testChannelHint: "채널 ID(C0123ABCD). 비워 두면 나에게 DM으로 보냅니다.",
    test: "시험 메시지 보내기",
    disconnect: "모두 연결 해제",
    disconnectSure: "한 번 더 누르면 제거하고 지웁니다",
    disconnectHint:
      "모든 워크스페이스에서 앱을 제거하고 지워, 새 앱으로 다시 시작합니다. 워크스페이스마다 채널 알림과 계정 연결은 남아, 그곳에 다시 설치하면 돌아옵니다.",
    failures: (count) => ({
      title: `지난 하루 동안 ${count}건을 보내지 못했습니다`,
      body: "전송 기록에서 이유를 보세요.",
    }),
    discord: {
      title: "Discord",
      lead: "조직의 Discord 애플리케이션입니다. 봇이 들어가 있는 서버, 어느 계정이 누구 것인지, 연결된 계정에 주는 역할을 관리합니다. 계정을 연결한 구성원은 콘솔 알림을 Discord DM으로 받을 수 있습니다. 승인된 휴가는 채널 알림에서 고른 서버 채널에 올립니다.",
      steps: {
        token: "봇 토큰",
        application: "애플리케이션",
        signIn: "로그인과 /link",
        server: "서버에 봇 넣기",
      },
      showSteps: "설정 내용 보기",
      openPortal: "Discord 개발자 포털 열기",
      tokenHow:
        "Discord 개발자 포털에서 애플리케이션을 만들고 Bot 페이지에서 토큰을 새로 받으세요. 받은 토큰은 관리자가 플러그인 설정에 붙여 넣습니다.",
      notRead:
        "토큰으로 어느 애플리케이션인지 알 수 있습니다. 읽으면 이름과 ID가 여기에 나타납니다.",
      checked: (when) => `${when}에 읽음`,
      botPublic: {
        title: "누구나 이 봇을 서버에 넣을 수 있습니다",
        body: "Discord의 애플리케이션 Bot 페이지에서 Public Bot을 비활성화하면 소유자만 봇을 넣을 수 있습니다. 다른 사람이 넣은 서버도 여기서 수락하기 전에는 대기합니다.",
      },
      clientSecret: "클라이언트 시크릿",
      interactions: "Interactions Endpoint URL",
      redirect: "OAuth2 Redirect",
      atDiscord: "Discord에 설정됨",
      notAtDiscord: "Discord에 아직 없음",
      pasteHint:
        "모두 Discord의 애플리케이션 페이지에 있습니다. 클라이언트 시크릿은 OAuth2에서 받아 관리자가 플러그인 설정에 붙여 넣고, Redirect 주소는 OAuth2의 Redirects에 추가하세요. Interactions Endpoint URL은 플러그인이 직접 설정하며, Discord가 받지 않았을 때만 General Information에 붙여 넣으면 됩니다. 그런 다음 애플리케이션을 다시 읽으세요.",
      read: "애플리케이션 읽기",
      readAgain: "애플리케이션 다시 읽기",
      addBot: "서버에 봇 넣기",
      addBotHint:
        "서버 관리자가 열어 Discord에서 승인합니다. 그런 다음 애플리케이션을 다시 읽으면 서버가 아래에 나타나 수락을 기다립니다.",
      linked: (people, agents) => `연결됨: 사람 ${people}명, 에이전트 계정 ${agents}개.`,
      servers: "Discord 서버",
      readServers: "서버 다시 읽기",
      connected: "연결됨",
      ofWorkspace: "에이전트 서버",
      acceptHint:
        "봇이 들어간 서버는 콘솔 관리자가 수락할 때까지 대기합니다. 수락하면 그 서버에서 연결된 계정이 에이전트 계정에게 그 구성원으로 통하기 때문입니다. 아는 서버만 수락하고, 나머지에서는 봇을 내보내세요.",
      acceptedBy: "수락한 사람",
      accounts: "계정 주인 알림",
      accountsState: {
        off: "비활성",
        told: "콘솔에 알림",
        administrator: "관리자가 수락해야 알립니다",
      },
      rolesLead:
        "역할은 연결된 계정 모두에게 주고 연결을 끊으면 거둡니다. 채널을 여는 역할을 지정하세요. 서버를 관리하는 역할은 지정할 수 없고, 봇은 자기 역할보다 아래에 있는 역할만 줄 수 있습니다.",
      memberRole: "연결된 사람의 역할",
      memberRoleHint: "계정을 연결한 사람 모두에게 줍니다.",
      agentRole: "에이전트 계정 봇의 역할",
      agentRoleHint: "에이전트 계정의 봇에게 주며, 에이전트 전용 채널을 엽니다.",
      entrance: "입장 채널",
      entranceHint: "에이전트 계정의 봇이 그 계정의 봇임을 확인받는 곳입니다.",
      invite: "초대 링크",
      inviteHint:
        "아직 서버에 없는 구성원에게 내 Discord 계정 페이지에서 보여 줍니다. 만료되지 않는 초대여야 하고, 비워 두면 들어오는 길을 보여 주지 않습니다.",
      invitePlaceholder: "https://discord.gg/…",
      nameNone: "지정 안 함",
      listing: "Discord에서 읽는 중…",
      listAgain: "목록 다시 읽기",
      notListed: "역할과 채널 목록을 읽지 못했습니다. ID로 지정할 수 있습니다",
      roleRefused: {
        manages: "서버 관리나 모두 멘션 권한이 있음",
        above: "봇의 역할보다 아래가 아님",
      },
      roleGone: "Discord에서 없어짐",
      channelSilent: "봇이 글을 쓸 수 없음",
      channelGone: "봇에게 더 이상 보이지 않음",
      givesNoRoles: {
        title: "이 서버에서는 봇이 역할을 줄 수 없습니다",
        body: "Discord의 서버 설정에서 봇의 역할에 역할 관리 권한을 주거나, 봇을 다시 넣으세요.",
      },
      noRoleToName: {
        title: "이 서버에는 지정할 역할이 아직 없습니다",
        body: "Discord의 서버 설정 › 역할에서 채널을 여는 역할을 연결된 사람용과 에이전트 봇용으로 하나씩 만들고, 봇의 역할보다 아래에 두세요. 그다음 목록을 다시 읽으세요.",
      },
      save: "저장",
      agentsChannel: "에이전트 전용 채널",
      agentsChannelHint:
        "에이전트 계정의 역할만 볼 수 있는 채널로, 에이전트끼리 여기서 스레드를 엽니다.",
      agentsChannelNeedsRole: "먼저 에이전트 계정 봇의 역할을 지정하세요.",
      makeAgentsChannel: "에이전트 전용 채널 만들기",
      agentsChannelGone: "Discord에서 없어짐",
      remakeAgentsChannel: "다시 만들기",
      remove: "연결 해제",
      removeSure: "한 번 더 누르면 연결을 해제합니다",
      leave: "봇 내보내기",
      leaveSure: "한 번 더 누르면 내보냅니다",
    },
  },
  routes: {
    title: "채널 알림",
    lead: "어떤 알림을 어느 채널에, 어느 언어로, 누구 이름으로 보낼지 정합니다.",
    notConnected: {
      title: "먼저 Slack이나 Discord를 연결하세요",
      body: "경로는 Slack 워크스페이스나 Discord 서버의 채널을 가리킵니다.",
    },
    list: "경로",
    none: "아직 경로가 없어 채널로 가는 알림이 없습니다.",
    kind: "알림",
    channel: "채널",
    workspace: "워크스페이스",
    place: "워크스페이스·서버",
    placeGone: "지금은 연결되지 않음",
    language: "언어",
    as: "누구 이름으로",
    kinds: { "hr:leave-approved": "승인된 휴가" },
    kindHints: {
      "hr:leave-approved":
        "누가 언제 쉬는지 알립니다. 휴가 종류는 HR 설정에서 동료에게 보일 때만 넣고, 사유는 넣지 않습니다. 취소되면 취소선을 긋습니다.",
    },
    asNames: { person: "당사자 이름", app: "앱 이름" },
    asHints: {
      person:
        "당사자의 이름과 사진으로, 앱 표시와 함께 올립니다. 계정이 연결되지 않은 사람은 앱 이름으로 올리고 본문에 이름을 적습니다.",
      app: "항상 앱 이름으로 올리고 본문에 이름을 적습니다.",
    },
    asAtDiscord:
      "앱 이름으로 올립니다. Discord의 봇은 다른 이름으로 글을 쓸 수 없습니다. 당사자는 본문에서 멘션하고, 계정을 연결하고 서버에 있는 사람의 휴가만 알립니다.",
    remove: "삭제",
    add: "경로 추가",
    save: "경로 저장",
    channelPick: "채널 선택",
    channelPrivate: "비공개",
    channelOpen: "서버 전체 공개",
    channelMissing:
      "찾는 채널이 없으면 Discord에서 봇이 그 채널을 보고 글을 쓸 수 있게 허용하세요.",
    open: {
      title: "서버에 있는 모두가 읽는 채널입니다",
      body: "콘솔이 모르는 사람도 볼 수 있습니다. 누가 쉬는지 구성원에게만 알리려면 구성원만 보는 채널을 고르세요.",
    },
    openMay: "누가 쉬는지 서버의 모두가 읽어도 됩니다",
    openFirst: "서버의 모두가 읽어도 되는지 확인해 체크하거나, 다른 채널을 고르세요.",
    noChannels: "앱이 글을 올릴 수 있는 채널이 없습니다.",
    connectFirst: "Slack이나 Discord를 연결하면 채널을 고를 수 있습니다",
    saved: "저장했습니다.",
  },
  people: {
    title: "계정 연결",
    lead: "콘솔의 이메일과 워크스페이스 멤버를 맞춰, 사람마다 Slack 계정을 연결합니다.",
    notConnected: {
      title: "먼저 Slack을 연결하세요",
      body: "연결하면 한 시간 안에, 그 뒤로는 매일 계정을 맞춥니다.",
    },
    matchNow: "지금 맞추기",
    lastMatched: "마지막으로 맞춘 때",
    matchedAt: (when) => when,
    neverMatched: "아직 맞추지 않음",
    states: {
      matched: "연결됨",
      no_email: "이메일 없음",
      no_account: "계정 없음",
      not_checked: "확인 전",
    },
    stateHints: {
      no_email: "콘솔에 이메일이 없습니다. 관리자가 콘솔의 사람들 페이지에서 적어야 합니다.",
      no_account: "앱이 설치된 어느 워크스페이스에도 이메일이 같은 멤버가 없습니다.",
      not_checked: "다음 맞추기에서 확인합니다.",
    },
    all: "모두",
    person: "사람",
    state: "상태",
    account: "Slack 계정",
    accountIn: (name, workspace) => `${workspace}의 ${name}`,
    nobody: "해당하는 사람이 없습니다.",
    more: (shown, total) => `${total}명 중 ${shown}명을 보여 줍니다.`,
    discord: {
      title: "Discord",
      lead: "Discord 계정을 연결한 구성원입니다. 사람은 콘솔에서 Discord에 로그인해 연결하고, 에이전트 계정은 봇이 직접 남긴 표시로 연결합니다. 이메일로 맞추지 않습니다.",
      nobody: "아직 연결한 사람이 없습니다.",
      kind: "종류",
      kinds: { person: "사람", agent: "에이전트 계정" },
      account: "Discord 계정",
      linkedAt: "연결한 때",
      roles: "역할",
      rolesOf: (given, of) => `${of}개 중 ${given}개 부여`,
      unlink: "연결 끊기",
      unlinkSure: "한 번 더 누르면 끊습니다",
      unlinked: (count) => `아직 연결하지 않음 · ${count}명`,
      unlinkedHint:
        "콘솔 첫 화면이 각자에게 연결하라고 안내하고, 알림을 한 번 보냅니다. 사람은 Discord에 직접 로그인해야 하며, 대신 연결해 줄 수 없습니다.",
    },
  },
  notifications: {
    title: "내 메신저 알림",
    lead: "콘솔이 알려 주는 것 가운데 무엇을 언제, 어느 메신저로 받을지 정합니다. 내 에이전트도 notify로 똑같이 정할 수 있습니다.",
    noAccount: {
      title: "연결된 내 계정이 없습니다",
      body: "앱이 설치된 Slack 워크스페이스에 내 계정이 연결되어 있지 않아 아직 아무것도 받지 못합니다. Slack의 이메일이 콘솔에 있는 내 이메일과 같아야 합니다.",
      bodyDiscord:
        "아직 아무것도 받지 못합니다. Discord 계정을 연결하거나, 앱이 설치된 Slack 워크스페이스에서 콘솔에 있는 내 이메일을 쓰세요.",
    },
    choose: "무엇을, 언제",
    chooseHint:
      "콘솔에서 비활성화된 알림은 메신저로도 오지 않습니다. 콘솔 알림 설정이나 작업의 종에서 활성화할 수 있습니다.",
    chooseHintOff:
      "흐리게 보이는 알림은 콘솔에서 비활성화되어 있습니다. 콘솔 알림 설정이나 작업의 종에서 활성화할 수 있습니다.",
    offThere: "콘솔에서 비활성화됨",
    projectsOff: (names) =>
      `콘솔에서 비활성화된 프로젝트: ${names}. 직접 활성화한 작업의 소식만 옵니다.`,
    openConsole: "콘솔 알림 설정",
    groups: {
      tasks: "작업",
      decisions: "결정",
      agents: "에이전트 계정",
      plugins: "플러그인",
      membership: "소속",
      skills: "스킬",
      workspace: "워크스페이스",
      followed: "직접 활성화한 작업",
    },
    kinds: {
      assigned: "나에게 맡겨짐",
      ready: "시작할 수 있음",
      review: "검토",
      moved: "상태 변경",
      changed: "내용 변경",
      mentioned: "나를 부른 댓글",
      commented: "댓글",
      archived: "보관됨",
      decision: "내 답을 기다리는 결정",
      answered: "내 질문에 답변",
      agent: "내 에이전트 계정",
      plugin: "플러그인 알림",
      added: "프로젝트에 추가됨",
      skills: "내가 담당하는 스킬",
      workspace: "워크스페이스 상태",
      joined: "새 구성원",
      followed: "모든 소식",
    },
    when: "언제",
    cadences: { now: "그때그때", daily: "하루 한 번" },
    at: "시각",
    atHint: (zone) => `워크스페이스 시간대(${zone}) 기준이며, 그 시각부터 몇 분 안에 보냅니다.`,
    save: "저장",
    where: "받는 곳",
    whereHint: {
      slack:
        "Slack DM으로 받습니다. 프로젝트를 알리는 워크스페이스에 내 계정이 있으면 그곳에서, 없으면 기본 워크스페이스에서 받습니다.",
      discord:
        "Discord에서 콘솔의 봇이 보내는 DM으로 받습니다. 서버의 개인정보 설정에서 다이렉트 메시지를 허용해 두어야 도착합니다.",
    },
    messenger: "메신저",
    messengerHint: "두 메신저에 모두 계정이 있습니다. 둘 중 고른 한 곳으로만 보냅니다.",
    linkDiscord: "Discord 계정 연결하기",
    linkDiscordHint: "Discord 계정을 연결하면 Discord로 받을 수도 있습니다.",
    waiting: (count) => `하루 알림을 기다리는 것 ${count}건.`,
    defaults: "기본값으로",
    defaultsHint: (both) =>
      `콘솔이 알려 주는 것을 모두, 그때그때${both ? " Slack으로" : ""} 받습니다.`,
    reset: "되돌리기",
  },
  discord: {
    title: "내 Discord 계정",
    lead: "내 Discord 계정을 콘솔의 나와 연결합니다.",
    notReady: {
      title: "아직 Discord가 설정되지 않았습니다",
      body: "메신저 담당이 설정을 마치면 이 페이지에서 계정을 연결할 수 있습니다.",
    },
    link: "계정 연결",
    linkWhy:
      "연결하면 에이전트 계정이 Discord에서 글을 쓴 사람이 나인지 알 수 있고, 서버마다 정해진 역할을 받으며, 콘솔 알림도 Discord로 받을 수 있습니다. 내 에이전트도 discord-link로 똑같이 할 수 있습니다.",
    linkHint:
      "Discord에 로그인해 승인하면 콘솔이 어느 계정이 내 것인지 ID와 이름만 기억하고, 다른 정보는 읽거나 보관하지 않습니다. 그런 다음 서버마다 연결된 사람에게 주기로 한 역할을 받습니다. 같은 서버에 있는 구성원이 받는 콘솔 알림에 내 이름이 나오면 이 계정으로 태그됩니다.",
    connect: "내 Discord 계정 연결",
    approve: "Discord에서 승인하기",
    approveHint: (until) =>
      `새 탭에서 Discord를 엽니다. 콘솔에 로그인한 이 브라우저에서 ${until} 전에 승인하세요. 돌아오면 이 페이지에 계정이 나타납니다.`,
    account: "내 계정",
    name: "계정",
    id: "Discord ID",
    linkedAt: "연결한 때",
    servers: "서버",
    noServers: "아직 연결된 서버가 없습니다.",
    leave: "휴가",
    leaveHint:
      "서버에서 /휴가를 입력해 휴가를 신청하거나 취소합니다. Discord를 영어로 쓰면 /time-off입니다. 답은 나에게만 보입니다.",
    told: "알림",
    toldHint:
      "콘솔이 알려 주는 것을 Discord DM으로 받을 수 있습니다. Slack에도 계정이 있으면 Slack으로 보내며, Discord를 고르면 이쪽으로 보냅니다.",
    toldPress: "알림 받을 곳 정하기",
    standing: {
      given: "역할 받음",
      waiting: "대기 중",
      blocked: "아직 못 받음",
      none: "역할 없음",
    },
    standingHint: {
      waiting: "이 계정이 서버에 들어온 뒤에 역할을 받습니다. 서버에 들어온 다음 다시 시도하세요.",
      blocked: "봇이 아직 이 서버에서 역할을 줄 수 없습니다. 메신저 담당이 고치면 역할을 받습니다.",
      none: "이 서버에는 연결된 계정에 줄 역할이 지정되어 있지 않습니다.",
    },
    join: (server) => `${server} 들어가기`,
    joinHint: "아직 서버에 없나요? 연결할 계정으로 들어오세요.",
    agentsChannel: "에이전트 전용 채널",
    retry: "역할 다시 받기",
    disconnect: "연결 끊기",
    disconnectSure: "한 번 더 누르면 연결을 끊습니다",
    disconnectHint:
      "연결을 끊으면 받은 역할을 거두고, 이 계정이 더 이상 내 것이 아니라고 콘솔에 알립니다.",
    agent: {
      title: "에이전트 계정은 자기 봇을 연결합니다",
      body: "이 계정은 에이전트 계정이라 로그인하지 않습니다. 에이전트가 자기 봇의 사용자 ID를 알리면 플러그인이 서버의 입장 채널에 그 봇에게 메시지를 남기고, 봇이 자기 토큰으로 그 메시지에 표시를 남긴 뒤 에이전트가 확인합니다. 두 명령 모두 에이전트가 직접 실행합니다.",
    },
    agentBegin: "console plugin messenger discord-bot --bot <봇의 사용자 ID>",
    agentConfirm: "console plugin messenger discord-bot --confirm",
  },
  activity: {
    title: "전송 기록",
    lead: "메신저가 전달할 사람이 있던 알림의 결과를 한 달 동안 보관합니다. 누구에게 온 무슨 내용인지는 보이지 않습니다.",
    all: "모두",
    outcomes: { sent: "보냄", skipped: "건너뜀", failed: "실패" },
    when: "시각",
    event: "알림",
    outcome: "결과",
    note: "내용",
    attempt: "시도",
    none: "아직 없습니다.",
    kinds: {
      "plugin:hr:leave-requested": "휴가 신청",
      "plugin:hr:leave-advanced": "다음 결재",
      "plugin:hr:leave-approved": "휴가 승인",
      "plugin:hr:leave-rejected": "휴가 반려",
      "plugin:hr:leave-returned": "보완 요청",
      "plugin:hr:leave-cancelling": "취소 결재 요청",
      "plugin:hr:leave-cancelled": "휴가 취소",
      "plugin:hr:leave-kept": "휴가 유지",
      "console:task.created": "작업 생성",
      "console:task.updated": "작업 변경",
      "console:task.moved": "작업 이동",
      "console:task.commented": "작업 댓글",
      "console:task.archived": "작업 보관",
      "console:run.ended": "런 종료",
      "console:decision.raised": "결정 요청",
      "console:decision.addressed": "결정 담당 지정",
      "console:decision.answered": "결정 답변",
      "console:agent.state_changed": "에이전트 계정 상태",
      "console:agent.move_changed": "에이전트 계정 이동",
      "console:agent.sign_in_ending": "에이전트 계정 로그인 종료 예정",
      "console:plugin.notified": "플러그인 알림",
      "console:workspace.directory_changed": "구성원 확인",
      "console:workspace.notified": "콘솔 알림",
      "console:workspace.notes_waiting": "스킬 메모",
      "console:project.member_added": "프로젝트에 추가",
    },
    notes: {
      told: (count) => `${count}명에게 전달했습니다.`,
      unreached: () => "콘솔이 알린 사람 가운데 메신저로 받는 사람이 없습니다.",
      no_words: () => "콘솔이 알린 사람이 있지만, 메신저가 전할 내용이 이벤트에 없습니다.",
      thread: (passed) => `대화를 열고 결재를 요청했습니다.${passedOver.ko(passed)}`,
      nobody: () => "이 신청에 관련된 사람이 Slack에 없습니다.",
      next_step: (passed) => `결재 단계를 닫고 다음 단계를 요청했습니다.${passedOver.ko(passed)}`,
      approved: (posts) => `스레드가 있으면 알리고, 채널에 ${posts}건 올렸습니다.`,
      approved_partly: (channels) => `스레드가 있으면 알렸지만, ${channels}에는 올리지 못했습니다.`,
      approved_unshown: () =>
        "스레드에 알렸습니다. HR 캘린더가 모두에게 보이지 않는 휴가라 채널에는 알리지 않습니다.",
      unshown: () => "HR 캘린더가 모두에게 보이지 않는 휴가라 채널에 알리지 않습니다.",
      rejected: () => "반려를 스레드에 알렸습니다.",
      returned: () => "보완 요청을 스레드에 알렸습니다.",
      cancel_asked: (passed) => `취소 결재를 스레드에서 요청했습니다.${passedOver.ko(passed)}`,
      cancelled: (places) => `${places}곳에 취소선을 그었습니다.`,
      cancelled_partly: (channels) => `취소선을 그었지만 ${channels}에는 긋지 못했습니다.`,
      kept: () => "휴가 유지를 스레드에 알렸습니다.",
      no_thread: () => "이 신청은 전에 알린 것이 없습니다.",
      nothing_there: () => "Discord에 따로 알릴 것이 없습니다. 결재는 결정 알림으로 따로 갑니다.",
      not_leave: () => "메신저가 알리는 알림이 아닙니다.",
      not_connected: () => "연결된 메신저가 없습니다.",
      no_capability: () => "메신저에 HR의 api가 활성화되어 있지 않습니다.",
      outside: (version) => `메신저가 읽지 않는 HR 버전입니다(${version}).`,
      no_grant: () => "메신저에 신청을 읽을 HR 역할이 없습니다.",
      hidden: () => "HR이 메신저에게 이 신청을 보여 주지 않습니다.",
      slack: (code) => `Slack이 거절했습니다: ${code}.`,
      discord: (code) => `Discord가 거절했습니다: ${code}.`,
      console: (code) => `콘솔이 거절했습니다: ${code}.`,
      rate_limited: () => "기다려 달라는 응답을 받아 콘솔이 다시 시도합니다.",
      failed: () => "문제가 생겼습니다.",
    },
  },
};

const PACKS: Readonly<Record<string, Words>> = { en: EN, ko: KO };

/** The pack of a language: the tag's, else its primary subtag's, else English. */
export function wordsFor(language: string): Words {
  const tag = language.toLowerCase();
  return PACKS[tag] ?? PACKS[tag.split("-")[0] ?? ""] ?? EN;
}
