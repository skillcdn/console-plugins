// The roles a link brings at Discord: in each server an administrator accepted, the role the
// server names for a linked person, or the one it names for an agent account's bot. What a server
// lets such a role see is its keeper's to say there; the plugin gives the role and takes it back,
// and only one it gave itself: before it gives one it reads what the account holds, and a role held
// already is kept on the link as someone's own giving, never to be taken. A role is given when the
// link is written and whenever its holder asks again, when what they hold is read afresh, since
// whoever leaves a server and comes back has lost it; what could not be given then, the account
// not having joined the server yet, is tried again every hour, the longest untried first, within a
// bound of calls, since Discord tells a module that listens to nothing of nobody's joining.
import { type PluginContext, PluginError } from "@skillcdn/console/plugin";
import { isUnanswered } from "../slack/api.js";
import {
  DiscordError,
  discord,
  isGone,
  isTokenGone,
  MISSING_PERMISSIONS,
  route,
  UNKNOWN_MEMBER,
  UNKNOWN_ROLE,
} from "./api.js";
import { rolesHeld } from "./guild.js";
import { type DiscordLinkData, discordLinks, type ServerProblem } from "./records.js";
import {
  type DiscordLinkRecord,
  type DiscordServerRecord,
  everyLink,
  noteServerProblem,
  serversOf,
} from "./store.js";

type Given = DiscordLinkData["given"][number];

/**
 * How a link stands in a server: its role given; waiting for the account to join, or for the hour;
 * blocked, the bot not being able to give it until whoever keeps the server mends that; or none
 * named.
 */
export type RoleStanding = "given" | "waiting" | "blocked" | "none";

/** A server's problems that are of its roles, which another role named or one given takes off. */
const ROLE_PROBLEMS: readonly ServerProblem[] = ["role_order", "role_gone", "role_refused"];

export const hasRoleProblem = (server: DiscordServerRecord): boolean =>
  server.data.problem !== null && ROLE_PROBLEMS.includes(server.data.problem);

/** The calls giving one role takes: what the account holds is read before it is given. */
const CALLS_TO_GIVE = 2;

/** The role a server names for a link of this kind; none where it names none. */
export function roleFor(server: DiscordServerRecord, kind: DiscordLinkData["kind"]): string | null {
  return kind === "agent" ? server.data.agentRoleId : server.data.memberRoleId;
}

/** What a link should hold: in each connected server, the role it names for the link's kind. */
function wantedOf(link: DiscordLinkRecord, servers: readonly DiscordServerRecord[]): Given[] {
  return servers.flatMap((server) => {
    const roleId = roleFor(server, link.data.kind);
    return server.data.state === "connected" && roleId !== null
      ? [{ guildId: server.data.guildId, roleId }]
      : [];
  });
}

const same = (a: Given, b: Given): boolean => a.guildId === b.guildId && a.roleId === b.roleId;
const among = (list: readonly Given[], one: Given): boolean =>
  list.some((other) => same(one, other));

/** What a link holds and should not, and what it should and does not: whether any, and its calls. */
export function owed(
  link: DiscordLinkRecord,
  servers: readonly DiscordServerRecord[],
): { readonly any: boolean; readonly calls: number } {
  const wanted = wantedOf(link, servers);
  const takes = link.data.given.filter((one) => !among(wanted, one));
  const gives = wanted.filter((one) => !among(link.data.given, one));
  return {
    any: takes.length + gives.length > 0,
    calls: takes.filter((one) => one.byHand !== true).length + gives.length * CALLS_TO_GIVE,
  };
}

/** How a link stands in a server now, from what it was given. */
export function standingOf(link: DiscordLinkRecord, server: DiscordServerRecord): RoleStanding {
  const roleId = roleFor(server, link.data.kind);
  if (server.data.state !== "connected" || roleId === null) {
    return "none";
  }
  if (among(link.data.given, { guildId: server.data.guildId, roleId })) {
    return "given";
  }
  return hasRoleProblem(server) ? "blocked" : "waiting";
}

const memberRole = (userId: string, one: Given): string =>
  route`/guilds/${one.guildId}/members/${userId}/roles/${one.roleId}`;

/** Discord asking to wait, or the console ending the call: nothing is known, and it is tried again. */
const isWait = (error: unknown): boolean =>
  isUnanswered(error) || (error instanceof PluginError && error.code === "rate_limited");

export interface Bringing {
  /** Whether what the link says is given is read of Discord again, as its holder asks. */
  readonly afresh?: boolean;
  /** The one server to bring, for an answer that waits on nothing else. */
  readonly guildId?: string;
}

/**
 * Brings a link's roles to what they should be: one it gave in a server no longer connected, or
 * that the server no longer names, taken back, and the one each connected server names given.
 * Answers the link as it stands after and the calls made. An account that has not joined a server
 * is left waiting; a role the bot may not give is said on the server, for whoever keeps it. What
 * was given before a call that failed is kept, so that no role is given and forgotten.
 */
export async function bringRoles(
  ctx: PluginContext,
  link: DiscordLinkRecord,
  servers: DiscordServerRecord[],
  how: Bringing = {},
): Promise<{ readonly link: DiscordLinkRecord; readonly calls: number }> {
  const here = (one: Given): boolean => how.guildId === undefined || one.guildId === how.guildId;
  const wanted = wantedOf(link, servers);
  const before = link.data.given;
  let given: Given[] = [...before];
  let calls = 0;
  let tried = false;
  // A server's problem is written once, and the servers handed in stand as they are after.
  const note = async (
    server: DiscordServerRecord,
    problem: ServerProblem | null,
    detail: string | null = null,
  ): Promise<void> => {
    const at = servers.indexOf(server);
    const after = await noteServerProblem(ctx, server, problem, detail);
    if (at !== -1) {
      servers[at] = after;
    }
  };
  const takeBack = async (one: Given): Promise<void> => {
    tried = true;
    if (one.byHand !== true) {
      calls += 1;
      try {
        await discord(ctx, "DELETE", memberRole(link.data.userId, one));
      } catch (error) {
        if (!(error instanceof DiscordError) || isTokenGone(error)) {
          throw error;
        }
        // Nothing left to take where the server, the role or the member is gone; one the bot may no
        // longer take stays kept, and is tried again.
        if (!isGone(error) && error.code !== UNKNOWN_MEMBER && error.code !== UNKNOWN_ROLE) {
          return;
        }
      }
    }
    given = given.filter((kept) => !same(kept, one));
  };
  const give = async (one: Given, server: DiscordServerRecord): Promise<void> => {
    const kept = given.find((other) => same(one, other));
    tried = tried || kept === undefined;
    try {
      calls += 1;
      const held = await rolesHeld(ctx, one.guildId, link.data.userId);
      if (held?.has(one.roleId) === true) {
        // Held before the plugin gave it: someone's own giving, which it never takes back.
        given = kept === undefined ? [...given, { ...one, byHand: true }] : given;
        return;
      }
      given = given.filter((other) => !same(one, other));
      if (held === null) {
        return;
      }
      calls += 1;
      await discord(ctx, "PUT", memberRole(link.data.userId, one));
      given = [...given, one];
      if (hasRoleProblem(server)) {
        await note(server, null);
      }
    } catch (error) {
      if (!(error instanceof DiscordError) || isTokenGone(error)) {
        throw error;
      }
      if (error.code === UNKNOWN_MEMBER) {
        return;
      }
      await (error.code === MISSING_PERMISSIONS
        ? note(server, "role_order")
        : error.code === UNKNOWN_ROLE
          ? note(server, "role_gone")
          : note(server, "role_refused", error.word));
    }
  };
  const save = async (): Promise<DiscordLinkRecord> => {
    const unchanged =
      !tried &&
      given.length === before.length &&
      given.every((one) => before.some((kept) => same(one, kept) && one.byHand === kept.byHand));
    return unchanged
      ? link
      : ctx.records(discordLinks).update(link.id, { given, triedAt: ctx.now().toISOString() });
  };
  try {
    for (const one of before.filter((kept) => here(kept) && !among(wanted, kept))) {
      await takeBack(one);
    }
    for (const one of wanted.filter(here)) {
      const server = servers.find((kept) => kept.data.guildId === one.guildId);
      if (server !== undefined && (how.afresh === true || !among(given, one))) {
        await give(one, server);
      }
    }
  } catch (error) {
    await save();
    throw error;
  }
  return { link: await save(), calls };
}

/**
 * Takes back every role the plugin gave a link, as it is dropped; what is gone already costs
 * nothing. Answers the servers where Discord refused it, whose role stays with the account until
 * someone takes it there. An answer that did not come is thrown, so that the link stands and is
 * dropped again, and no role is left behind unsaid.
 */
export async function takeRoles(ctx: PluginContext, link: DiscordLinkRecord): Promise<string[]> {
  const left: string[] = [];
  for (const one of link.data.given.filter((kept) => kept.byHand !== true)) {
    try {
      await discord(ctx, "DELETE", memberRole(link.data.userId, one));
    } catch (error) {
      if (isWait(error)) {
        throw error;
      }
      if (isGone(error)) {
        continue;
      }
      left.push(one.guildId);
      ctx.log.warn("a role was not taken back at Discord", {
        code: error instanceof DiscordError ? error.word : null,
      });
    }
  }
  return left;
}

/**
 * The pass over every link, the longest untried first, within a bound of calls: what a link is
 * owed and was not given, or holds and should not, is brought right. One link is always begun,
 * whatever it costs, so that none stands before the others for good; and the pass ends where
 * Discord asks to wait. Answers how many calls it made and how many links it did not reach.
 */
export async function rolesPass(
  ctx: PluginContext,
  budget: number,
): Promise<{ readonly calls: number; readonly left: number }> {
  const servers = await serversOf(ctx);
  const links = (await everyLink(ctx))
    .filter((link) => owed(link, servers).any)
    .sort((a, b) => (a.data.triedAt ?? "").localeCompare(b.data.triedAt ?? ""));
  // A word on a server's roles stands while someone waits for one there, and no longer.
  for (const [at, server] of servers.entries()) {
    const waits = links.some((link) => standingOf(link, server) === "blocked");
    if (hasRoleProblem(server) && !waits) {
      servers[at] = await noteServerProblem(ctx, server, null);
    }
  }
  let calls = 0;
  let done = 0;
  for (const link of links) {
    if (calls > 0 && calls + owed(link, servers).calls > budget) {
      break;
    }
    try {
      calls += (await bringRoles(ctx, link, servers)).calls;
    } catch (error) {
      if (!isWait(error)) {
        throw error;
      }
      ctx.log.warn("Discord asked to wait before every role was given", {
        left: links.length - done,
      });
      break;
    }
    done += 1;
  }
  return { calls, left: links.length - done };
}
