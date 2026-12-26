// What the hour brings to the Discord side, with the job `keep`: the application read again, so
// that the status says where it sends what is pressed and where a sign-in comes back as Discord
// has them now; the servers the bot is in brought to the records, a new one waiting and one it
// left taken away; the link of a member who left dropped, should its event have been missed; the
// roles a link is owed tried again, within a bound; a bot's proof nobody confirmed taken down;
// what the console keeps of each server's accounts brought to the links; a person's token that a
// sign-in left behind, should one ever be, forgotten; and who is asked to link said again.
import { type PluginContext, PluginError } from "@skillcdn/console/plugin";
import { isTokenProblem } from "../disconnected.js";
import { isUnanswered, isUnset } from "../slack/api.js";
import { toVersion6 } from "../upgrades.js";
import { sayAccountsOfServer } from "./accounts.js";
import { codeOf, DiscordError, discordOn, isTokenGone, USER_TOKEN } from "./api.js";
import { keepApp } from "./app.js";
import { clearStaleProofs, dropLinksOfGone } from "./links.js";
import { keepLinkNotices } from "./notices.js";
import { rolesPass } from "./roles.js";
import { refreshServers } from "./servers.js";
import { discordAppOf, everyLink, noteDiscordProblem, serversOf } from "./store.js";

/** The role calls the hourly pass makes at most, within what the console lets a plugin ask a minute. */
export const ROLE_CALLS_AN_HOUR = 40;
/** How long a person's token may stand before it is forgotten: a sign-in uses it at once. */
const TOKEN_MS = 10 * 60 * 1000;

/** Forgets a person's token a sign-in did not get to forget. */
async function sweepTokens(ctx: PluginContext): Promise<void> {
  const before = ctx.now().getTime() - TOKEN_MS;
  for (const kept of await ctx.secrets.keys(USER_TOKEN)) {
    if (kept.setAt === null || Date.parse(kept.setAt) < before) {
      await ctx.secrets.forget(USER_TOKEN, kept.key);
    }
  }
}

export async function keepDiscord(ctx: PluginContext): Promise<void> {
  // The servers brought to their shape where the upgrade did not run, as the connection's are.
  await toVersion6(ctx);
  if (!discordOn(ctx)) {
    return;
  }
  const app = await discordAppOf(ctx);
  if (app === null) {
    return;
  }
  try {
    await keepApp(ctx, null);
    await refreshServers(ctx);
    await dropLinksOfGone(ctx);
    await rolesPass(ctx, ROLE_CALLS_AN_HOUR);
    await clearStaleProofs(ctx);
  } catch (error) {
    const code = error instanceof DiscordError ? error.word : codeOf(error);
    ctx.log.warn("the hourly check of Discord did not complete", { code });
    // A call the console ended before Discord answered, or one Discord asked to wait for, is the
    // next hour's, and no word of Discord's.
    const waits = error instanceof PluginError && error.code === "rate_limited";
    if (!isUnanswered(error) && !waits) {
      await (isUnset(error)
        ? noteDiscordProblem(ctx, app, "no_token")
        : isTokenGone(error)
          ? noteDiscordProblem(ctx, app, "token_refused")
          : // Discord failing says nothing of the token: one it refused is refused still.
            isTokenProblem(app.data.problem)
            ? undefined
            : noteDiscordProblem(ctx, app, "failed", code));
    }
  }
  // What the console keeps is brought to the links whatever Discord answered: said within the hour
  // of an administrator turning the capability on, and taken back of a server that went.
  const links = await everyLink(ctx);
  for (const server of await serversOf(ctx)) {
    await sayAccountsOfServer(ctx, server, links);
  }
  await sweepTokens(ctx).catch(() => undefined);
  // Who is asked to link is said again, for a server that went with the hour, a secret set since
  // and whatever a call missed.
  await keepLinkNotices(ctx);
}
