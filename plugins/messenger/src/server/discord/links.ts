// Whose an account at Discord is. A bot cannot read a member's address at Discord, so nobody is
// matched by email: a link is made by proving that one holds both accounts. A person signs in at
// Discord from the console, signed in there as themselves: the address `discord-link` answers
// carries a state that is random, good once and for ten minutes, and theirs alone, with a proof
// key for the code that comes back (oauth.ts). An agent account's own account at Discord is a bot,
// which signs in nowhere: it says which bot is its own, the plugin writes a message for that one
// attempt in the server's entrance channel, the bot leaves its mark on it, and the plugin reads
// the marks for the bot's id and no other. One account for one member, one member for one
// account; what is linked is said to the console and given the server's role, and taken back when
// the link is dropped, by its holder, by whoever keeps the messenger, or because the member left.
import {
  arg,
  defineCommand,
  defineQuery,
  type PluginContext,
  PluginError,
  type PluginHookEvent,
  type PluginRecord,
  z,
} from "@skillcdn/console/plugin";
import type {
  DiscordAccountView,
  DiscordPeopleReport,
  PersonBrief,
} from "../../shared/contracts.js";
import { callerPerson, MEMBER, ROLE, requireRole } from "../access.js";
import { safe } from "../slack/blocks.js";
import { serverWords } from "../words.js";
import { sayLink } from "./accounts.js";
import {
  CLIENT_SECRET,
  codeOf,
  DiscordError,
  discord,
  discordOn,
  isGone,
  isSnowflake,
  refusalOfDiscord,
  requireDiscord,
  route,
  UNKNOWN_USER,
} from "./api.js";
import { discordEndpoints } from "./app.js";
import { wordsOf } from "./message.js";
import { askedOf, sayLinked, sayUnlinked } from "./notices.js";
import {
  type DiscordLinkData,
  type DiscordProofData,
  discordLinks,
  discordProofs,
  discordStates,
  snowflake,
} from "./records.js";
import { bringRoles, roleFor, standingOf, takeRoles } from "./roles.js";
import {
  connectedServers,
  type DiscordLinkRecord,
  type DiscordServerRecord,
  discordAppOf,
  everyLink,
  linkOfPerson,
  linksOfUser,
  serversOf,
} from "./store.js";
import { discordWords } from "./words.js";

/** How long a sign-in begun is good for, and a bot's proof. */
const STATE_MS = 10 * 60 * 1000;
const PROOF_MS = 15 * 60 * 1000;
/** The mark a bot leaves on its proof, and how an address spells it. */
export const PROOF_MARK = "✅";
const PROOF_MARK_PATH = encodeURIComponent(PROOF_MARK);
/** At most this many pages of a hundred marks are read of one message. */
const MARK_PAGES_AT_MOST = 5;
/** The proofs one hour looks at: each is one agent account's, and one at a time. */
const STALE_PROOFS_AN_HOUR = 20;

const user = z.object({
  id: snowflake,
  username: z.string().optional(),
  global_name: z.string().nullish(),
  bot: z.boolean().optional(),
});
type DiscordUser = z.infer<typeof user>;

/** The name an account goes by at Discord: the one it shows, else its handle, else its id. */
export function accountName(found: DiscordUser): string {
  const name = [found.global_name, found.username].find(
    (candidate) => typeof candidate === "string" && candidate.trim().length > 0,
  );
  return (name ?? found.id).trim().slice(0, 200);
}

const hex = (bytes: Uint8Array): string =>
  [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");

const base64url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");

async function sha256(text: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
}

/** A state as the records keep it: its digest, so that what is kept opens no return. */
export async function digestOf(state: string): Promise<string> {
  return hex(await sha256(state));
}

/** Whether the caller's account is an agent's, as the console says it. */
async function isAgentAccount(ctx: PluginContext, personId: string): Promise<boolean> {
  return (await ctx.console.people.get(personId))?.kind === "agent";
}

/** Whether the caller is a person who holds a role here: the console refuses first, this is the second line. */
function holdsRole(ctx: PluginContext): boolean {
  return (
    ctx.caller.kind === "person" &&
    ctx.caller.roles.some((role) => role === MEMBER || role === ROLE)
  );
}

/** The member who calls: refused to the console itself, to another plugin, and to whoever holds no role. */
function ownPerson(ctx: PluginContext) {
  const person = callerPerson(ctx);
  if (ctx.caller.kind === "console") {
    throw new PluginError("no_person", discordWords(ctx.language).refused.personOnly);
  }
  if (person === null || !holdsRole(ctx)) {
    throw new PluginError("forbidden", serverWords(ctx.language).refused.noRole);
  }
  return person;
}

/**
 * Writes a link, proven already: refused where the account is another member's or the member
 * holds another account; said to the console, and given the role each accepted server names.
 * Where two were written for one account at one moment, the earlier stands.
 */
export async function writeLink(
  ctx: PluginContext,
  personId: string,
  account: { readonly userId: string; readonly name: string },
  kind: DiscordLinkData["kind"],
): Promise<DiscordLinkRecord> {
  const words = discordWords(ctx.language).refused;
  const others = await linksOfUser(ctx, account.userId);
  if (others.some((link) => link.data.personId !== personId)) {
    throw new PluginError("taken", words.taken);
  }
  const own = await linkOfPerson(ctx, personId);
  if (own !== null && own.data.userId !== account.userId) {
    throw new PluginError("linked_already", words.linkedAlready(own.data.name));
  }
  const link =
    own ??
    (await ctx.records(discordLinks).create({
      personId,
      userId: account.userId,
      name: account.name,
      kind,
      linkedAt: ctx.now().toISOString(),
      given: [],
      triedAt: null,
    }));
  const first = [...(await linksOfUser(ctx, account.userId))].sort(
    (a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
  )[0];
  if (first !== undefined && first.id !== link.id) {
    await ctx.records(discordLinks).archive(link.id);
    throw new PluginError("taken", words.taken);
  }
  await sayLink(ctx, personId, account.userId);
  await sayLinked(ctx, { personId, kind: link.data.kind });
  try {
    return (await bringRoles(ctx, link, await serversOf(ctx))).link;
  } catch (error) {
    // The link is made whatever became of its roles: what was not given now, the hour gives.
    ctx.log.warn("the roles of a new link were not given", {
      code: error instanceof DiscordError ? error.word : codeOf(error),
    });
    return (await linkOfPerson(ctx, personId)) ?? link;
  }
}

/**
 * Drops a link: its roles taken back, the console told, the record put away, and its holder one of
 * those who are asked to link again. Answers the servers where Discord refused taking the role
 * back.
 */
export async function dropLink(ctx: PluginContext, link: DiscordLinkRecord): Promise<string[]> {
  const left = await takeRoles(ctx, link);
  await sayLink(ctx, link.data.personId, null);
  await ctx.records(discordLinks).archive(link.id);
  await sayUnlinked(ctx, link.data);
  return left;
}

/** How a link stands in each accepted server, as its holder reads it. */
function standings(
  link: DiscordLinkRecord | null,
  servers: readonly DiscordServerRecord[],
  agent: boolean,
): DiscordAccountView["servers"] {
  return servers.map((server) => ({
    guildId: server.data.guildId,
    name: server.data.name,
    role:
      link !== null
        ? standingOf(link, server)
        : roleFor(server, agent ? "agent" : "person") === null
          ? "none"
          : "waiting",
    agentsChannelId: agent ? server.data.agentsChannelId : null,
    inviteUrl: agent ? null : server.data.inviteUrl,
    leaveCommand: !agent && server.data.leaveCommand === true,
  }));
}

async function accountView(
  ctx: PluginContext,
  personId: string,
  link: DiscordLinkRecord | null,
): Promise<DiscordAccountView> {
  const agent = await isAgentAccount(ctx, personId).catch(() => false);
  const app = await discordAppOf(ctx);
  const ready = discordOn(ctx) && app !== null && (agent || (await ctx.secrets.has(CLIENT_SECRET)));
  return {
    agentAccount: agent,
    ready,
    account:
      link === null
        ? null
        : { userId: link.data.userId, name: link.data.name, linkedAt: link.data.linkedAt },
    servers: standings(link, await connectedServers(ctx), agent),
  };
}

/** What a linked member is told of how they stand: the account, and each server's role. */
function linkedText(ctx: PluginContext, view: DiscordAccountView): string {
  const words = discordWords(ctx.language).said;
  const lines = [words.linked(view.account?.name ?? "")];
  for (const server of view.servers) {
    lines.push(words.standing(server.name ?? server.guildId, server.role));
    if (server.role === "waiting" && server.inviteUrl !== null) {
      lines.push(words.joinAt(server.inviteUrl));
    }
    if (server.agentsChannelId !== null) {
      lines.push(words.agentsChannel(server.agentsChannelId));
    }
  }
  if (view.servers.some((server) => server.leaveCommand)) {
    lines.push(words.leaveThere);
  }
  return lines.join("\n");
}

export const discordLink = defineCommand({
  about:
    "Links one's own account at Discord: answers where to sign in, or tries one's roles again.",
  roles: [MEMBER],
  async run(ctx) {
    const person = ownPerson(ctx);
    requireDiscord(ctx);
    const words = discordWords(ctx.language);
    try {
      const link = await linkOfPerson(ctx, person.id);
      if (link !== null) {
        // Linked already: what they hold is read again and given where it is missing, for someone
        // who joined a server since, or left it and came back.
        const { link: after } = await bringRoles(ctx, link, await serversOf(ctx), {
          afresh: true,
        });
        const view = await accountView(ctx, person.id, after);
        return { text: linkedText(ctx, view), data: { linked: true, ...view } };
      }
      if (await isAgentAccount(ctx, person.id)) {
        throw new PluginError("agent_account", words.refused.agentLinksBot);
      }
      const app = await discordAppOf(ctx);
      const { redirect } = await discordEndpoints(ctx);
      if (app === null || redirect === null || !(await ctx.secrets.has(CLIENT_SECRET))) {
        throw new PluginError("not_connected", words.refused.notReady);
      }
      const state = hex(crypto.getRandomValues(new Uint8Array(32)));
      const verifier = base64url(crypto.getRandomValues(new Uint8Array(48)));
      const until = new Date(ctx.now().getTime() + STATE_MS).toISOString();
      // One sign-in begun at a time: what was begun before opens nothing any more.
      const before = await ctx
        .records(discordStates)
        .list({ where: { personId: person.id }, limit: 50 });
      for (const old of before.items) {
        await ctx.records(discordStates).archive(old.id);
      }
      await ctx
        .records(discordStates)
        .create({ personId: person.id, digest: await digestOf(state), verifier, until });
      const query = new URLSearchParams({
        response_type: "code",
        client_id: app.data.applicationId,
        scope: "identify",
        state,
        redirect_uri: redirect,
        code_challenge: base64url(await sha256(verifier)),
        code_challenge_method: "S256",
      });
      const url = `https://discord.com/oauth2/authorize?${query.toString()}`;
      return { text: words.said.linkAt(url), data: { linked: false, url, until } };
    } catch (error) {
      throw refusalOfDiscord(ctx, error);
    }
  },
});

export const discordUnlink = defineCommand({
  about: "Drops the link to an account at Discord: one's own, or anyone's for the messenger role.",
  args: {
    person: arg.person({
      about: "whose, by login; one's own unless said",
      optional: true,
      anyone: true,
    }),
  },
  roles: [MEMBER, ROLE],
  async run(ctx, args) {
    const words = discordWords(ctx.language);
    const caller = callerPerson(ctx);
    // A person who holds a role here, or the console itself for someone it names: no other plugin.
    if (ctx.caller.kind !== "console" && !holdsRole(ctx)) {
      throw new PluginError("forbidden", serverWords(ctx.language).refused.noRole);
    }
    const personId = args.person?.id ?? caller?.id ?? null;
    if (personId === null) {
      throw new PluginError("no_person", words.refused.personOnly);
    }
    // Another's link is dropped by whoever keeps the messenger alone.
    if (personId !== caller?.id) {
      requireRole(ctx);
    }
    const link = await linkOfPerson(ctx, personId);
    if (link === null) {
      throw new PluginError("not_linked", words.refused.notLinked);
    }
    let left: string[];
    try {
      left = await dropLink(ctx, link);
    } catch (error) {
      throw refusalOfDiscord(ctx, error);
    }
    const names = (await serversOf(ctx))
      .filter((server) => left.includes(server.data.guildId))
      .map((server) => server.data.name ?? server.data.guildId);
    return {
      text: [
        words.said.unlinked(link.data.name),
        ...(names.length > 0 ? [words.said.rolesKept(names.join(", "))] : []),
      ].join("\n"),
      data: { person: personId, linked: false, rolesKept: left },
    };
  },
});

/** The server a bot proves itself in: the one named, else the first accepted that names an entrance. */
async function proofServer(
  ctx: PluginContext,
  named: string | undefined,
): Promise<DiscordServerRecord & { readonly data: { readonly entranceChannelId: string } }> {
  const words = discordWords(ctx.language).refused;
  const connected = await connectedServers(ctx);
  const found =
    named === undefined
      ? connected.find((server) => server.data.entranceChannelId !== null)
      : connected.find((server) => server.data.guildId === named.trim());
  if (found === undefined || found.data.entranceChannelId === null) {
    throw new PluginError("no_entrance", words.noEntrance);
  }
  return found as DiscordServerRecord & { readonly data: { readonly entranceChannelId: string } };
}

/** Puts proofs away, each with its message taken down. */
async function putAway(
  ctx: PluginContext,
  proofs: readonly PluginRecord<DiscordProofData>[],
): Promise<void> {
  for (const proof of proofs) {
    try {
      await discord(
        ctx,
        "DELETE",
        route`/channels/${proof.data.channelId}/messages/${proof.data.messageId}`,
      );
    } catch (error) {
      if (!(error instanceof DiscordError)) {
        throw error;
      }
    }
    await ctx.records(discordProofs).archive(proof.id);
  }
}

/** The proofs a member has open. */
async function clearProofs(ctx: PluginContext, personId: string): Promise<void> {
  const open = await ctx.records(discordProofs).list({ where: { personId }, limit: 50 });
  await putAway(ctx, open.items);
}

/** The proofs past their time, whose messages would stand in the entrance channel for good. */
export async function clearStaleProofs(ctx: PluginContext): Promise<void> {
  const now = ctx.now().toISOString();
  const open = await ctx.records(discordProofs).list({ limit: STALE_PROOFS_AN_HOUR });
  await putAway(
    ctx,
    open.items.filter((proof) => proof.data.until <= now),
  );
}

/** Drops the links of members who are in the console no more, whose event was missed or refused. */
export async function dropLinksOfGone(ctx: PluginContext): Promise<void> {
  const active = new Set(
    (await ctx.console.people.list())
      .filter((person) => person.status === "active")
      .map((person) => person.id),
  );
  for (const link of await everyLink(ctx)) {
    // The list is bounded, so that whoever it leaves out is asked for by themselves.
    if (
      !active.has(link.data.personId) &&
      (await ctx.console.people.get(link.data.personId))?.status === "deactivated"
    ) {
      await dropLink(ctx, link);
    }
  }
}

/** Whether the bot left its mark on the proof's message; its account as Discord says it, if so. */
async function markOf(
  ctx: PluginContext,
  proof: { readonly channelId: string; readonly messageId: string; readonly botId: string },
): Promise<DiscordUser | null> {
  const path = `${route`/channels/${proof.channelId}/messages/${proof.messageId}/reactions/`}${PROOF_MARK_PATH}`;
  let after: string | undefined;
  for (let page = 0; page < MARK_PAGES_AT_MOST; page += 1) {
    const read = z
      .array(z.unknown())
      .max(100)
      .parse(
        await discord(ctx, "GET", path, {
          query: { limit: "100", ...(after === undefined ? {} : { after }) },
        }),
      );
    const users = read.flatMap((raw) => {
      const parsed = user.safeParse(raw);
      return parsed.success ? [parsed.data] : [];
    });
    const found = users.find((one) => one.id === proof.botId);
    if (found !== undefined) {
      return found;
    }
    after = users.at(-1)?.id;
    if (read.length < 100 || after === undefined) {
      break;
    }
  }
  return null;
}

export const discordBot = defineCommand({
  about:
    "Links an agent account's own bot at Discord by its mark on a message; --confirm checks it.",
  args: {
    bot: arg.text({
      about: "the bot's user id at Discord; left out with --confirm",
      optional: true,
      max: 20,
    }),
    confirm: arg.boolean({ about: "check the bot's mark, and link it", optional: true }),
    server: arg.text({
      about: "the server to prove it in, by its id; the first accepted unless said",
      optional: true,
      max: 20,
    }),
  },
  roles: [MEMBER],
  async run(ctx, args) {
    const person = ownPerson(ctx);
    requireDiscord(ctx);
    const words = discordWords(ctx.language);
    if (!(await isAgentAccount(ctx, person.id))) {
      throw new PluginError("not_agent", words.refused.personSignsIn);
    }
    if ((await discordAppOf(ctx)) === null) {
      throw new PluginError("not_connected", words.refused.notReady);
    }
    try {
      const own = await linkOfPerson(ctx, person.id);
      if (args.confirm === true) {
        if (own !== null) {
          const view = await accountView(ctx, person.id, own);
          return { text: linkedText(ctx, view), data: { linked: true, ...view } };
        }
        const now = ctx.now().toISOString();
        const proof = [
          ...(await ctx.records(discordProofs).list({ where: { personId: person.id }, limit: 50 }))
            .items,
        ]
          .filter((one) => one.data.until > now)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
        if (proof === undefined) {
          throw new PluginError("no_proof", words.refused.noProof);
        }
        let marked: DiscordUser | null;
        try {
          marked = await markOf(ctx, proof.data);
        } catch (error) {
          if (isGone(error)) {
            throw new PluginError("no_proof", words.refused.noProof);
          }
          throw error;
        }
        if (marked === null) {
          throw new PluginError("not_marked", words.refused.notMarked(PROOF_MARK));
        }
        const link = await writeLink(
          ctx,
          person.id,
          { userId: proof.data.botId, name: accountName(marked) },
          "agent",
        );
        // Linked by now: a message that could not be taken down is the hour's.
        await clearProofs(ctx, person.id).catch(() => undefined);
        const view = await accountView(ctx, person.id, link);
        return { text: linkedText(ctx, view), data: { linked: true, ...view } };
      }
      if (args.bot === undefined) {
        // Asked with nothing, as the notice that leads here is seen to: how it stands, or what
        // the account is to say next.
        if (own !== null) {
          const view = await accountView(ctx, person.id, own);
          return { text: linkedText(ctx, view), data: { linked: true, ...view } };
        }
        throw new PluginError("no_bot", words.refused.botAsked);
      }
      const botId = args.bot.trim();
      if (!isSnowflake(botId)) {
        throw new PluginError("invalid_id", words.refused.invalidId(botId));
      }
      if (own !== null) {
        if (own.data.userId !== botId) {
          throw new PluginError("linked_already", words.refused.linkedAlready(own.data.name));
        }
        const view = await accountView(ctx, person.id, own);
        return { text: linkedText(ctx, view), data: { linked: true, ...view } };
      }
      if ((await linksOfUser(ctx, botId)).length > 0) {
        throw new PluginError("taken", words.refused.taken);
      }
      let found: DiscordUser | null = null;
      try {
        const parsed = user.safeParse(await discord(ctx, "GET", route`/users/${botId}`));
        found = parsed.success ? parsed.data : null;
      } catch (error) {
        if (!(error instanceof DiscordError) || error.code !== UNKNOWN_USER) {
          throw error;
        }
      }
      if (found === null || found.bot !== true) {
        throw new PluginError("not_a_bot", words.refused.notABot(botId));
      }
      const server = await proofServer(ctx, args.server);
      await clearProofs(ctx, person.id);
      const channelId = server.data.entranceChannelId;
      const posted = z.object({ id: snowflake }).safeParse(
        await discord(ctx, "POST", route`/channels/${channelId}/messages`, {
          json: {
            content: discordWords((await ctx.console.workspace()).language).proof(
              wordsOf(safe(person.name ?? person.login)),
              botId,
              PROOF_MARK,
            ),
            // The message names the bot and wakes nobody: no mention in it is one, and the
            // account's name is drawn as words.
            allowed_mentions: { parse: [] },
          },
        }),
      );
      if (!posted.success) {
        throw new PluginError("discord", words.refused.discordSaid("no_message"));
      }
      const until = new Date(ctx.now().getTime() + PROOF_MS).toISOString();
      await ctx.records(discordProofs).create({
        personId: person.id,
        botId,
        guildId: server.data.guildId,
        channelId,
        messageId: posted.data.id,
        until,
      });
      const reaction = `PUT /channels/${channelId}/messages/${posted.data.id}/reactions/${PROOF_MARK_PATH}/@me`;
      return {
        text: words.said.proofAsked(PROOF_MARK, reaction),
        data: {
          linked: false,
          server: server.data.guildId,
          channelId,
          messageId: posted.data.id,
          mark: PROOF_MARK,
          reaction,
          until,
        },
      };
    } catch (error) {
      throw refusalOfDiscord(ctx, error);
    }
  },
});

export const discordAccount = defineQuery({
  about: "One's own account at Discord: whether it is linked, and one's role in each server.",
  roles: [MEMBER],
  async run(ctx): Promise<DiscordAccountView> {
    const person = ownPerson(ctx);
    return accountView(ctx, person.id, await linkOfPerson(ctx, person.id));
  },
});

export const discordPeople = defineQuery({
  about: "Who is linked to an account at Discord and how their roles stand, and who is not.",
  args: {
    limit: arg.number({
      about: "how many to list of each; fifty unless said",
      optional: true,
      integer: true,
      min: 1,
      max: 200,
    }),
  },
  roles: [ROLE],
  async run(ctx, args): Promise<DiscordPeopleReport> {
    requireRole(ctx);
    const links = await everyLink(ctx);
    const servers = await connectedServers(ctx);
    const everyone = new Map((await ctx.console.people.list()).map((one) => [one.id, one]));
    const rows = links.flatMap((link) => {
      const person = everyone.get(link.data.personId);
      if (person === undefined) {
        return [];
      }
      const named = servers.filter((server) => roleFor(server, link.data.kind) !== null);
      return [
        {
          person: { id: person.id, login: person.login, name: person.name ?? null },
          kind: link.data.kind,
          userId: link.data.userId,
          name: link.data.name,
          linkedAt: link.data.linkedAt,
          roles: {
            given: named.filter((server) => standingOf(link, server) === "given").length,
            of: named.length,
          },
        },
      ];
    });
    const byName = (a: { readonly person: PersonBrief }, b: { readonly person: PersonBrief }) =>
      (a.person.name ?? a.person.login).localeCompare(b.person.name ?? b.person.login);
    rows.sort(byName);
    // Who is asked to link and has not: nobody of a kind that cannot link now, so that the list
    // is of those the front page asks and of nobody it does not.
    const asked = await askedOf(ctx);
    const linked = new Set(links.map((link) => link.data.personId));
    const unlinked = [...everyone.values()]
      .filter((one) => one.status === "active" && !linked.has(one.id))
      .map((one) => ({
        person: { id: one.id, login: one.login, name: one.name ?? null },
        kind: one.kind === "agent" ? ("agent" as const) : ("person" as const),
      }))
      .filter((row) => asked[row.kind])
      .sort((a, b) => (a.kind === b.kind ? byName(a, b) : a.kind === "person" ? -1 : 1));
    const limit = args.limit ?? 50;
    return {
      people: rows.slice(0, limit),
      total: rows.length,
      unlinked: unlinked.slice(0, limit),
      unlinkedTotal: unlinked.length,
    };
  },
});

/** A member left: their link is dropped, with its roles and what the console was told. */
export async function onPersonGone(ctx: PluginContext, event: PluginHookEvent): Promise<void> {
  const data = event.data as { readonly login?: unknown } | null;
  const login = typeof data?.login === "string" ? data.login.toLowerCase() : null;
  if (login === null || !discordOn(ctx) || (await discordAppOf(ctx)) === null) {
    return;
  }
  const person = (await ctx.console.people.list({ q: login })).find(
    (one) => one.login.toLowerCase() === login,
  );
  const link = person === undefined ? null : await linkOfPerson(ctx, person.id);
  if (link !== null) {
    await dropLink(ctx, link);
  }
}
