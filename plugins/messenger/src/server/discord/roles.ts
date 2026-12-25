// The roles a link brings at Discord: in each server an administrator accepted, the role the
// server names for a linked person, or the one it names for an agent account's bot. What a server
// lets such a role see is its keeper's to say there; the plugin gives the role and takes it back,
// and only one it gave itself: each is kept on the link, by its server, so that a role someone
// gave by hand is never touched. A role is given when the link is written and whenever its holder
// asks again; what could not be given then, the account not having joined the server yet, is tried
// again every hour, the longest untried first, within a bound of calls, since Discord tells a
// module that listens to nothing of nobody's joining.
import { type PluginContext, PluginError } from "@skillcdn/console/plugin";
import {
  DiscordError,
  discord,
  isGone,
  MISSING_PERMISSIONS,
  route,
  UNKNOWN_MEMBER,
  UNKNOWN_ROLE,
} from "./api.js";
import { type DiscordLinkData, discordLinks } from "./records.js";
import {
  type DiscordLinkRecord,
  type DiscordServerRecord,
  everyLink,
  noteServerProblem,
  serversOf,
} from "./store.js";
import { discordWords } from "./words.js";

type Given = DiscordLinkData["given"][number];

/** How a link stands in a server: its role given, waiting for the account to join, or none named. */
export type RoleStanding = "given" | "waiting" | "none";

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

/** How many calls bringing a link's roles to what they should be would make. */
export function owed(link: DiscordLinkRecord, servers: readonly DiscordServerRecord[]): number {
  const wanted = wantedOf(link, servers);
  return (
    link.data.given.filter((one) => !wanted.some((other) => same(one, other))).length +
    wanted.filter((one) => !link.data.given.some((other) => same(one, other))).length
  );
}

/** How a link stands in a server now, from what it was given. */
export function standingOf(link: DiscordLinkRecord, server: DiscordServerRecord): RoleStanding {
  const roleId = roleFor(server, link.data.kind);
  if (server.data.state !== "connected" || roleId === null) {
    return "none";
  }
  return link.data.given.some((one) => same(one, { guildId: server.data.guildId, roleId }))
    ? "given"
    : "waiting";
}

const memberRole = (userId: string, one: Given): string =>
  route`/guilds/${one.guildId}/members/${userId}/roles/${one.roleId}`;

/**
 * Brings a link's roles to what they should be: one it gave in a server no longer connected, or
 * that the server no longer names, taken back, and the one each connected server names given.
 * Answers the link as it stands after and the calls made. An account that has not joined a server
 * is left waiting; a role the bot may not give is said on the server, for whoever keeps it.
 */
export async function bringRoles(
  ctx: PluginContext,
  link: DiscordLinkRecord,
  servers: DiscordServerRecord[],
): Promise<{ readonly link: DiscordLinkRecord; readonly calls: number }> {
  const wanted = wantedOf(link, servers);
  const words = discordWords(ctx.language).problem;
  let given = [...link.data.given];
  let calls = 0;
  // A server's problem is written once, and the servers handed in stand as they are after.
  const note = async (server: DiscordServerRecord, problem: string | null): Promise<void> => {
    const at = servers.indexOf(server);
    const after = await noteServerProblem(ctx, server, problem);
    if (at !== -1) {
      servers[at] = after;
    }
  };
  for (const one of link.data.given.filter((kept) => !wanted.some((other) => same(kept, other)))) {
    calls += 1;
    try {
      await discord(ctx, "DELETE", memberRole(link.data.userId, one));
      given = given.filter((kept) => !same(kept, one));
    } catch (error) {
      if (!(error instanceof DiscordError)) {
        throw error;
      }
      // Nothing left to take where the server, the role or the member is gone; one the bot may no
      // longer take stays kept, and is tried again.
      if (isGone(error) || error.code === UNKNOWN_MEMBER || error.code === UNKNOWN_ROLE) {
        given = given.filter((kept) => !same(kept, one));
      }
    }
  }
  for (const one of wanted.filter((asked) => !given.some((other) => same(asked, other)))) {
    const server = servers.find((kept) => kept.data.guildId === one.guildId);
    calls += 1;
    try {
      await discord(ctx, "PUT", memberRole(link.data.userId, one));
      given.push(one);
      if (server !== undefined && server.data.problem === words.roleOrder) {
        await note(server, null);
      }
    } catch (error) {
      if (!(error instanceof DiscordError)) {
        throw error;
      }
      if (error.code === UNKNOWN_MEMBER || server === undefined) {
        continue;
      }
      await note(
        server,
        error.code === MISSING_PERMISSIONS
          ? words.roleOrder
          : error.code === UNKNOWN_ROLE
            ? words.roleGone
            : words.roleRefused(error.word),
      );
    }
  }
  if (calls === 0) {
    return { link, calls };
  }
  const after = await ctx
    .records(discordLinks)
    .update(link.id, { given, triedAt: ctx.now().toISOString() });
  return { link: after, calls };
}

/** Takes back every role a link was given, as it is dropped; what is gone already costs nothing. */
export async function takeRoles(ctx: PluginContext, link: DiscordLinkRecord): Promise<void> {
  for (const one of link.data.given) {
    try {
      await discord(ctx, "DELETE", memberRole(link.data.userId, one));
    } catch (error) {
      if (error instanceof PluginError && error.code === "rate_limited") {
        throw error;
      }
      ctx.log.warn("a role was not taken back at Discord", {
        code: error instanceof DiscordError ? error.word : null,
      });
    }
  }
}

/**
 * The pass over every link, the longest untried first, within a bound of calls: what a link is
 * owed and was not given, or holds and should not, is brought right. Answers how many calls it
 * made and how many links are still owed something it did not reach.
 */
export async function rolesPass(
  ctx: PluginContext,
  budget: number,
): Promise<{ readonly calls: number; readonly left: number }> {
  const servers = await serversOf(ctx);
  const links = (await everyLink(ctx))
    .filter((link) => owed(link, servers) > 0)
    .sort((a, b) => (a.data.triedAt ?? "").localeCompare(b.data.triedAt ?? ""));
  let calls = 0;
  let done = 0;
  for (const link of links) {
    if (calls + owed(link, servers) > budget) {
      break;
    }
    calls += (await bringRoles(ctx, link, servers)).calls;
    done += 1;
  }
  return { calls, left: links.length - done };
}
