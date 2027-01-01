// The records of the Discord side (ADR-0033), beside Slack's and in collections of their own: an
// id of Discord's is a number where Slack's is letters, a server is accepted and holds no token,
// and a link is proven by a sign-in or a bot's own mark where Slack's is matched by an address, so
// that one shape for both would be the looser of the two. One application, read from Discord by
// its bot's token; the servers its bot is in, each waiting until an administrator of the console
// accepts it; the links of people and of agent accounts to their accounts at Discord, one each;
// what a link begun waits on, a sign-in's return or a bot's mark, forgotten within a day; where
// each message that asks a decision is, until the decision is answered; and the routes to a
// channel of a server, with what each posted, to be struck through once the thing is taken back.
// Every schema bounds what it holds, since what Discord answers is data from elsewhere.
//
// The console's own record routes answer none of them but to an administrator: whoever keeps the
// messenger and every member read what is theirs to read through the queries.
import { defineCollection, z } from "@skillcdn/console/plugin";
import { LANGUAGES, ROUTE_KINDS } from "../../shared/contracts.js";

/** An id of Discord's: a number of 17 to 20 digits, kept as text, and nothing else goes into an address. */
export const snowflake = z.string().regex(/^\d{17,20}$/);
const id = z.string().min(1).max(64);
const instant = z.string().min(1).max(40);

/** The most servers kept, waiting or accepted: what the bot is in past it is not listed. */
export const SERVERS_AT_MOST = 20;

/**
 * What may be wrong with the application, and in a server: kept as a code with Discord's own word
 * beside it, and said in the language of whoever reads it (words.ts), since it is written by
 * whoever ran into it, the hour among them, and read by someone else.
 */
export const APP_PROBLEMS = ["endpoint", "no_token", "token_refused", "failed"] as const;
export const SERVER_PROBLEMS = ["role_order", "role_gone", "role_refused", "commands"] as const;
export type AppProblem = (typeof APP_PROBLEMS)[number];
export type ServerProblem = (typeof SERVER_PROBLEMS)[number];
const problemDetail = z.string().max(100).nullable();

export const discordApps = defineCollection("discord-apps", {
  schema: z.object({
    applicationId: snowflake,
    /** The application's public key, in hex: what Discord signs its requests with; no secret. */
    publicKey: z.string().regex(/^[0-9a-f]{64}$/),
    name: z.string().max(200),
    botUserId: snowflake.nullable(),
    /** Whether anyone may add the bot to a server: it should be the application's owner alone. */
    botPublic: z.boolean(),
    /** Whether the application sends what is pressed to the plugin's endpoint, as Discord last said. */
    endpointSet: z.boolean(),
    /** Whether the application's redirects hold the address a sign-in comes back to. */
    redirectSet: z.boolean(),
    checkedAt: instant,
    connectedBy: id.nullable(),
    problem: z.enum(APP_PROBLEMS).nullable(),
    problemDetail,
    problemAt: instant.nullable(),
  }),
  indexes: ["applicationId"],
});

export const discordServers = defineCollection("discord-servers", {
  schema: z.object({
    guildId: snowflake,
    name: z.string().max(200).nullable(),
    /**
     * `pending` once the bot is seen in it, until an administrator of the console accepts it, and
     * again once someone disconnected it; `connected`; or `removed` once the bot is in it no more.
     * Nothing is said to the console of a server that is not connected, and no role is given there.
     */
    state: z.enum(["pending", "connected", "removed"]),
    acceptedBy: id.nullable(),
    acceptedAt: instant.nullable(),
    /** The role a linked person is given, and the one a linked agent account's bot is. */
    memberRoleId: snowflake.nullable(),
    agentRoleId: snowflake.nullable(),
    /** The channel a bot proves itself in: one a bot sees before it holds the agents' role. */
    entranceChannelId: snowflake.nullable(),
    /** The channel the plugin made for the agent accounts alone. */
    agentsChannelId: snowflake.nullable(),
    /**
     * The invite a member who is not in the server joins it by, as whoever keeps the messenger
     * named it and Discord answered for it: one of this server's that never ends. Every member is
     * shown it, so it is no secret of the server's.
     */
    inviteUrl: z
      .string()
      .regex(/^https:\/\/discord\.gg\/[A-Za-z0-9-]{2,64}$/)
      .nullable(),
    /**
     * Since when an accepted server's bot is in it no more, though nobody here disconnected it: kept
     * until it is accepted again or taken off. Left out or null of any other.
     */
    brokenAt: instant.nullable().optional(),
    /** When the server's commands were last registered. */
    commandsAt: instant.nullable(),
    /** Whether the one that opens one's leave was among them, as it is while HR is; left out is no. */
    leaveCommand: z.boolean().optional(),
    problem: z.enum(SERVER_PROBLEMS).nullable(),
    problemDetail,
    problemAt: instant.nullable(),
    seenAt: instant,
  }),
  indexes: ["guildId", "state"],
});

/**
 * A role an account holds in a server for its link: given by the plugin, which takes it back, or
 * held already when the plugin came to give it, someone's own giving, which it never takes.
 */
const given = z.object({
  guildId: snowflake,
  roleId: snowflake,
  byHand: z.literal(true).optional(),
});

export const discordLinks = defineCollection("discord-links", {
  schema: z.object({
    personId: id,
    userId: snowflake,
    /** The name the account goes by at Discord, as it was when linked. */
    name: z.string().max(200),
    /** A person's, proven by signing in at Discord; or an agent account's bot, by its own mark. */
    kind: z.enum(["person", "agent"]),
    linkedAt: instant,
    given: z.array(given).max(SERVERS_AT_MOST),
    /** When its roles were last tried, so that the hourly pass takes the longest untried first. */
    triedAt: instant.nullable(),
  }),
  indexes: ["personId", "userId", "kind", "triedAt"],
  owner: "personId",
});

/**
 * A sign-in begun: the digest of the state Discord carries back, the verifier its code is
 * exchanged with, whose it is and until when. Spent on its first return, whatever comes of it.
 */
export const discordStates = defineCollection("discord-states", {
  schema: z.object({
    personId: id,
    digest: z.string().regex(/^[0-9a-f]{64}$/),
    verifier: z.string().regex(/^[A-Za-z0-9_-]{43,128}$/),
    until: instant,
  }),
  indexes: ["digest", "personId"],
  history: false,
  retention: { days: 1 },
});

/** A bot's proof asked: the message the plugin wrote for it, which the bot leaves its mark on. */
export const discordProofs = defineCollection("discord-proofs", {
  schema: z.object({
    personId: id,
    botId: snowflake,
    guildId: snowflake,
    channelId: snowflake,
    messageId: snowflake,
    until: instant,
  }),
  indexes: ["personId"],
  history: false,
  retention: { days: 1 },
});

/**
 * A decision's message sent at once to someone it asks at Discord, as `asked` keeps one in Slack:
 * where it is, whose account it went to and the pictures it shows by its own files, so that it is
 * drawn again once the decision is answered, wherever that was, and the record put away then.
 */
export const discordAsked = defineCollection("discord-asked", {
  schema: z.object({
    decisionId: id,
    personId: id,
    userId: snowflake,
    channelId: snowflake,
    messageId: snowflake,
    /** The pictures the message shows: each a file of the decision, and the message's file of it. */
    shown: z.array(z.object({ fileId: id, copy: z.string().regex(/^[a-z0-9.-]{1,40}$/) })).max(10),
  }),
  indexes: ["decisionId", "personId"],
  history: false,
  retention: { days: 90 },
});

/**
 * A route to a channel of a server, beside `routes` for Slack's. What stands there is the
 * application's own, under its name: a bot writes under nobody else's.
 */
export const discordRoutes = defineCollection("discord-routes", {
  schema: z.object({
    kind: z.enum(ROUTE_KINDS),
    guildId: snowflake,
    channelId: snowflake,
    channelName: z.string().min(1).max(200),
    language: z.enum(LANGUAGES),
    /**
     * Whether whoever wrote the route said that everyone in the server may read what goes there. A
     * channel they all read is told only where it was said, as it stands when it is told.
     */
    open: z.boolean(),
  }),
  indexes: ["kind", "channelId", "guildId"],
});

/** What a route posted about one thing, each once: where it is, and whom it mentions. */
export const discordPosts = defineCollection("discord-posts", {
  schema: z.object({
    /** The producer, by key, and the thing it told of, as a thread names them. */
    plugin: z.string().min(1).max(32),
    thing: id,
    routeId: id,
    channelId: snowflake,
    messageId: snowflake,
    userId: snowflake,
    language: z.enum(LANGUAGES),
  }),
  indexes: ["thing", "userId"],
  history: false,
  retention: { days: 400 },
});

export const discordCollections = [
  discordApps,
  discordServers,
  discordLinks,
  discordStates,
  discordProofs,
  discordAsked,
  discordRoutes,
  discordPosts,
];

export type DiscordAppData = z.infer<typeof discordApps.schema>;
export type DiscordServerData = z.infer<typeof discordServers.schema>;
export type DiscordLinkData = z.infer<typeof discordLinks.schema>;
export type DiscordStateData = z.infer<typeof discordStates.schema>;
export type DiscordProofData = z.infer<typeof discordProofs.schema>;
export type DiscordAskedData = z.infer<typeof discordAsked.schema>;
export type DiscordRouteData = z.infer<typeof discordRoutes.schema>;
export type DiscordPostData = z.infer<typeof discordPosts.schema>;
