// The records of the Discord side (ADR-0033), beside Slack's and in collections of their own: an
// id of Discord's is a number where Slack's is letters, a server is accepted and holds no token,
// and a link is proven by a sign-in or a bot's own mark where Slack's is matched by an address, so
// that one shape for both would be the looser of the two. One application, read from Discord by
// its bot's token; the servers its bot is in, each waiting until an administrator of the console
// accepts it; the links of people and of agent accounts to their accounts at Discord, one each;
// and what a link begun waits on, a sign-in's return or a bot's mark, forgotten within a day.
// Every schema bounds what it holds, since what Discord answers is data from elsewhere.
//
// The console's own record routes answer none of them but to an administrator: whoever keeps the
// messenger and every member read what is theirs to read through the queries.
import { defineCollection, z } from "@skillcdn/console/plugin";

/** An id of Discord's: a number of 17 to 20 digits, kept as text, and nothing else goes into an address. */
export const snowflake = z.string().regex(/^\d{17,20}$/);
const id = z.string().min(1).max(64);
const instant = z.string().min(1).max(40);

/** The most servers kept, waiting or accepted: what the bot is in past it is not listed. */
export const SERVERS_AT_MOST = 20;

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
    problem: z.string().max(500).nullable(),
    problemAt: instant.nullable(),
  }),
  indexes: ["applicationId"],
});

export const discordServers = defineCollection("discord-servers", {
  schema: z.object({
    guildId: snowflake,
    name: z.string().max(200).nullable(),
    /**
     * `pending` once the bot is seen in it, until an administrator of the console accepts it;
     * `connected`; or `removed` once the bot left it or someone disconnected it. Nothing is said to
     * the console of a server that is not connected, and no role is given there.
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
    /** When the server's command was last registered. */
    commandsAt: instant.nullable(),
    problem: z.string().max(500).nullable(),
    problemAt: instant.nullable(),
    seenAt: instant,
  }),
  indexes: ["guildId", "state"],
});

/** A role the plugin gave an account in a server: what it takes back, and no other. */
const given = z.object({ guildId: snowflake, roleId: snowflake });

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

export const discordCollections = [
  discordApps,
  discordServers,
  discordLinks,
  discordStates,
  discordProofs,
];

export type DiscordAppData = z.infer<typeof discordApps.schema>;
export type DiscordServerData = z.infer<typeof discordServers.schema>;
export type DiscordLinkData = z.infer<typeof discordLinks.schema>;
export type DiscordStateData = z.infer<typeof discordStates.schema>;
export type DiscordProofData = z.infer<typeof discordProofs.schema>;
