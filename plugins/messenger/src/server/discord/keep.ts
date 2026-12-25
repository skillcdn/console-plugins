// What the hour brings to the Discord side, with the job `keep`: the application read again, so
// that the status says where it sends what is pressed and where a sign-in comes back as Discord
// has them now; the servers the bot is in brought to the records, a new one waiting and one it
// left taken away; what the console keeps of each server's accounts brought to the links; the
// roles a link is owed tried again, within a bound; and a person's token that a sign-in left
// behind, should one ever be, forgotten.
import { type PluginContext, PluginError } from "@skillcdn/console/plugin";
import { isUnanswered, isUnset } from "../slack/api.js";
import { sayAccountsOfServer } from "./accounts.js";
import { codeOf, DiscordError, discordOn, isTokenGone, USER_TOKEN } from "./api.js";
import { keepApp } from "./app.js";
import { rolesPass } from "./roles.js";
import { refreshServers } from "./servers.js";
import { discordAppOf, everyLink, noteDiscordProblem, serversOf } from "./store.js";
import { discordWords } from "./words.js";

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
  if (!discordOn(ctx)) {
    return;
  }
  const app = await discordAppOf(ctx);
  if (app === null) {
    return;
  }
  const words = discordWords(ctx.language).problem;
  try {
    await keepApp(ctx, null);
    await refreshServers(ctx);
    await rolesPass(ctx, ROLE_CALLS_AN_HOUR);
  } catch (error) {
    const code = error instanceof DiscordError ? error.word : codeOf(error);
    ctx.log.warn("the hourly check of Discord did not complete", { code });
    // A call the console ended before Discord answered, or one Discord asked to wait for, is the
    // next hour's, and no word of Discord's.
    const waits = error instanceof PluginError && error.code === "rate_limited";
    if (!isUnanswered(error) && !waits) {
      await noteDiscordProblem(
        ctx,
        app,
        isUnset(error)
          ? words.noToken
          : isTokenGone(error)
            ? words.tokenRefused
            : words.failed(code ?? "failed"),
      );
    }
  }
  // What the console keeps is brought to the links whatever Discord answered: said within the hour
  // of an administrator turning the capability on, and taken back of a server that went.
  const links = await everyLink(ctx);
  for (const server of await serversOf(ctx)) {
    await sayAccountsOfServer(ctx, server, links);
  }
  await sweepTokens(ctx).catch(() => undefined);
}
