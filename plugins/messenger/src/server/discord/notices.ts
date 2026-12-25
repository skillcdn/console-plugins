// Who is asked to link an account at Discord, on the console's front page (the manifest's
// `notices`): a person their own account, an agent account its bot. The console finds whom a
// notice is for, shows it, tells of it once and takes it away from whoever closes it; the plugin
// says only when each stands and for whom it is over. Nobody is asked what they cannot do: a
// person while no server is accepted or a sign-in cannot be begun or come back, an agent account
// while no accepted server has a place for one. Who is linked is said before a notice is shown, so that
// nobody is told of what they have done; and since each word may be said again to no effect, the
// hour says all of it again, for whatever a call missed. The console keeps for whom a notice is
// over while it stands for nobody too, so a link dropped is said whoever is asked at that moment.
import type { PluginContext } from "@skillcdn/console/plugin";
import { CLIENT_SECRET, codeOf, discordOn } from "./api.js";
import type { DiscordLinkData } from "./records.js";
import { connectedServers, type DiscordServerRecord, discordAppOf, everyLink } from "./store.js";

type Kind = DiscordLinkData["kind"];

/** The notices, by the kind of account each asks: the keys the manifest declares. */
export const LINK_NOTICES: Readonly<Record<Kind, string>> = {
  person: "discord-account",
  agent: "discord-bot",
};

/** The most people one call names (`MAX_NOTICE_PEOPLE`). */
const PEOPLE_A_CALL = 5000;

/**
 * Whether a server has a place for an agent account's bot: a role or a channel of theirs, and the
 * entrance a bot proves itself in. Without one a bot is linked to no effect, or cannot be.
 */
export const takesAgents = (server: DiscordServerRecord): boolean =>
  server.data.entranceChannelId !== null &&
  (server.data.agentRoleId !== null || server.data.agentsChannelId !== null);

/** Who can link now, and so who is asked to: by the kind of account. */
export async function askedOf(ctx: PluginContext): Promise<Readonly<Record<Kind, boolean>>> {
  const app = discordOn(ctx) ? await discordAppOf(ctx) : null;
  if (app === null) {
    return { person: false, agent: false };
  }
  const servers = await connectedServers(ctx);
  return {
    // A sign-in needs the client secret to be begun, and Discord to have the address it comes
    // back to: without it Discord refuses the person at its own page.
    person: servers.length > 0 && app.data.redirectSet && (await ctx.secrets.has(CLIENT_SECRET)),
    agent: servers.some(takesAgents),
  };
}

/** A notice was not said: the link, the server or the hour it came with stands all the same. */
function unsaid(ctx: PluginContext, error: unknown): void {
  ctx.log.warn("a notice of Discord was not said to the console", { code: codeOf(error) });
}

/**
 * Brings both notices to how Discord stands: where an account of a kind can be linked, whoever is
 * linked is said first, as many `aCall` as the console takes in one, and the notice shown after;
 * where it cannot, the notice is over for all.
 */
export async function keepLinkNotices(ctx: PluginContext, aCall = PEOPLE_A_CALL): Promise<void> {
  try {
    const asked = await askedOf(ctx);
    const links = asked.person || asked.agent ? await everyLink(ctx) : [];
    for (const kind of ["person", "agent"] as const) {
      const notice = LINK_NOTICES[kind];
      if (!asked[kind]) {
        await ctx.console.notices.clear(notice);
        continue;
      }
      const linked = links
        .filter((link) => link.data.kind === kind)
        .map((link) => link.data.personId);
      for (let from = 0; from < linked.length; from += aCall) {
        await ctx.console.notices.clear(notice, { people: linked.slice(from, from + aCall) });
      }
      await ctx.console.notices.show(notice);
    }
  } catch (error) {
    unsaid(ctx, error);
  }
}

/** A link was written: its holder has nothing left to do in the notice. */
export async function sayLinked(
  ctx: PluginContext,
  link: { readonly personId: string; readonly kind: Kind },
): Promise<void> {
  try {
    await ctx.console.notices.clear(LINK_NOTICES[link.kind], { people: [link.personId] });
  } catch (error) {
    unsaid(ctx, error);
  }
}

/**
 * A link was dropped: its holder is one of those the notice is for again. Said whether or not
 * anyone is asked now, and of someone who left too: the console keeps for whom a notice is over
 * across its being shown again, so one left unsaid would stand for everyone but them from then on.
 * It shows nothing by itself: the notice stands for them where it stands for all.
 */
export async function sayUnlinked(
  ctx: PluginContext,
  link: { readonly personId: string; readonly kind: Kind },
): Promise<void> {
  try {
    await ctx.console.notices.show(LINK_NOTICES[link.kind], { people: [link.personId] });
  } catch (error) {
    unsaid(ctx, error);
  }
}
