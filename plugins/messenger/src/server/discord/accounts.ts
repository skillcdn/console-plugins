// Which account at Discord is which member's, said to the console under the messenger `discord`
// with the capability `people:accounts`, as Slack's are (accounts.ts, the console's ADR-0164): an
// agent account's wake from Discord then says which member wrote and whether a supervisor did. A
// link is written by a sign-in at Discord that came back to the person who began it, or by a
// bot's own mark on a message written for it, and by nothing else: no name, no message, no
// argument of a command reaches it. An id at Discord is the same in every server, and the console
// asks by the server a message came from, so that a link is said under every server an
// administrator of the console answers for, whether the account has joined it yet or not; of a
// server nobody answers for, one taken away among them, everything said is taken back. What the
// console keeps is brought to the links again every hour.
import type { PluginContext } from "@skillcdn/console/plugin";
import { saysAccounts } from "../accounts.js";
import { codeOf } from "./api.js";
import { type DiscordLinkRecord, type DiscordServerRecord, everyLink, serversOf } from "./store.js";

/** The messenger as the console names it, which is how an agent account's wake source is named. */
export const MESSENGER = "discord";
/** At most this many pages of two hundred are read of a server: ten thousand accounts. */
const PAGES_AT_MOST = 50;

/**
 * Whether an administrator of the console answers for a server: it is connected, and whoever
 * accepted it is an active administrator now.
 */
export async function answeredForServer(
  ctx: PluginContext,
  server: DiscordServerRecord,
): Promise<boolean> {
  const by = server.data.acceptedBy;
  if (server.data.state !== "connected" || by === null) {
    return false;
  }
  const person = await ctx.console.people.get(by);
  return person !== null && person.status === "active" && person.role === "admin";
}

/** Says one account, or takes one back; a refusal is logged by its code and costs nothing else. */
async function say(
  ctx: PluginContext,
  personId: string,
  guildId: string,
  userId: string | null,
): Promise<void> {
  try {
    if (userId === null) {
      await ctx.console.accounts.remove({ personId, messenger: MESSENGER, workspace: guildId });
    } else {
      await ctx.console.accounts.put({
        personId,
        messenger: MESSENGER,
        workspace: guildId,
        account: userId,
      });
    }
  } catch (error) {
    // The link stands whatever the console says of this: the hourly pass says it again.
    ctx.log.warn("an account at Discord was not said to the console", {
      code: codeOf(error),
      said: userId !== null,
    });
  }
}

/**
 * A link was written or dropped: the console is told the same, under every server an
 * administrator answers for, and of one dropped under every server kept.
 */
export async function sayLink(
  ctx: PluginContext,
  personId: string,
  userId: string | null,
): Promise<void> {
  if (!saysAccounts(ctx)) {
    return;
  }
  for (const server of await serversOf(ctx)) {
    try {
      if (userId === null || (await answeredForServer(ctx, server))) {
        await say(ctx, personId, server.data.guildId, userId);
      }
    } catch (error) {
      ctx.log.warn("an account at Discord was not said to the console", {
        code: codeOf(error),
        said: userId !== null,
      });
    }
  }
}

/** What the console keeps of a server as the messenger said it: each person's account. */
async function said(ctx: PluginContext, guildId: string): Promise<Map<string, string>> {
  const found = new Map<string, string>();
  let after: string | undefined;
  for (let page = 0; page < PAGES_AT_MOST; page += 1) {
    const read = await ctx.console.accounts.list({
      messenger: MESSENGER,
      workspace: guildId,
      limit: 200,
      ...(after === undefined ? {} : { after }),
    });
    for (const one of read.items) {
      found.set(one.personId, one.account);
    }
    after = read.after ?? undefined;
    if (after === undefined) {
      break;
    }
  }
  return found;
}

/**
 * Brings what the console keeps of a server to the live links: an account the console keeps and
 * no link stands for is taken back, a link it does not keep is said. Of a server no administrator
 * answers for, everything said is taken back. Nothing where the capability is off; a console that
 * refuses is logged, and the links are none the worse.
 */
export async function sayAccountsOfServer(
  ctx: PluginContext,
  server: DiscordServerRecord,
  links?: readonly DiscordLinkRecord[],
): Promise<void> {
  if (!saysAccounts(ctx)) {
    return;
  }
  const guildId = server.data.guildId;
  try {
    const wanted = new Map<string, string>();
    if (await answeredForServer(ctx, server)) {
      for (const link of links ?? (await everyLink(ctx))) {
        wanted.set(link.data.personId, link.data.userId);
      }
    }
    const kept = await said(ctx, guildId);
    for (const personId of kept.keys()) {
      if (!wanted.has(personId)) {
        await say(ctx, personId, guildId, null);
      }
    }
    for (const [personId, userId] of wanted) {
      if (kept.get(personId) !== userId) {
        await say(ctx, personId, guildId, userId);
      }
    }
  } catch (error) {
    ctx.log.warn("the accounts of a server were not said to the console", {
      code: codeOf(error),
    });
  }
}
