// A connection that broke, said to the console's administrators on their front page (the manifest's
// notice `disconnected`): a Slack workspace whose bot token is missing or refused, the Discord
// application likewise, a Discord server the bot was put out of. Each is an item of the one notice
// and leads to the Connection page, opened on it; the moment it broke is its occasion, so that one
// found broken every hour is told once, and one that breaks again is news to whoever closed the
// last. What passes by itself is none of these: a call the messenger is asked to wait for, or one
// nobody answered. The records say what is broken, and the notice is brought to them by the hour
// and by every command that may have mended or broken something, each word being said again to no
// effect.
import type { PluginContext } from "@skillcdn/console/plugin";
import type { BrokenView } from "../shared/contracts.js";
import { codeOf, discordOn } from "./discord/api.js";
import type { AppProblem } from "./discord/records.js";
import { discordAppOf, serversOf } from "./discord/store.js";
import { discordWords } from "./discord/words.js";
import { brokenSince, everyConnection } from "./store.js";
import { serverWords } from "./words.js";

/** The notice, by the key the manifest declares. */
export const DISCONNECTED = "disconnected";

/** What each is called as an item of the notice, which stands in the address of the page. */
export const itemOfWorkspace = (teamId: string): string => `slack-${teamId}`;
export const itemOfServer = (guildId: string): string => `discord-${guildId}`;
const APPLICATION = "discord";

/** What is wrong with the application's token, and so with everything done with it. */
export const isTokenProblem = (problem: AppProblem | null): boolean =>
  problem === "no_token" || problem === "token_refused";

const bySince = (a: BrokenView, b: BrokenView): number => a.since.localeCompare(b.since);

/** The Slack workspaces nothing can be sent to until somebody acts. */
export async function brokenInSlack(ctx: PluginContext): Promise<BrokenView[]> {
  const words = serverWords(ctx.language).broken;
  const found: BrokenView[] = [];
  for (const { data } of await everyConnection(ctx)) {
    const since = brokenSince(data);
    if (since === null) {
      continue;
    }
    const name = data.teamName ?? data.teamId;
    const why =
      data.state === "connected" ? "token" : data.state === "pending" ? "waiting" : "removed";
    found.push({
      item: itemOfWorkspace(data.teamId),
      id: data.teamId,
      name,
      since,
      why,
      text: words[why](name),
    });
  }
  return found.sort(bySince);
}

/**
 * What of Discord works no more until somebody acts: the application, where a server was accepted
 * for it, since one that is still being set up has nothing to lose; and each accepted server its
 * bot is in no more. Nothing where Discord is off.
 */
export async function brokenInDiscord(ctx: PluginContext): Promise<BrokenView[]> {
  if (!discordOn(ctx)) {
    return [];
  }
  const words = discordWords(ctx.language);
  const [app, servers] = [await discordAppOf(ctx), await serversOf(ctx)];
  const found: BrokenView[] = [];
  const problem = app?.data.problem ?? null;
  if (
    app !== null &&
    problem !== null &&
    isTokenProblem(problem) &&
    servers.some((server) => server.data.state === "connected")
  ) {
    found.push({
      item: APPLICATION,
      id: null,
      name: app.data.name,
      since: app.data.problemAt ?? app.data.checkedAt,
      why: "token",
      text: `${words.problem[problem]("")} ${words.broken.token}`,
    });
  }
  for (const { data } of servers) {
    const since = brokenSince(data);
    if (since === null || data.state === "connected") {
      continue;
    }
    const name = data.name ?? data.guildId;
    const why = data.state === "pending" ? "waiting" : "removed";
    found.push({
      item: itemOfServer(data.guildId),
      id: data.guildId,
      name,
      since,
      why,
      text: words.broken[why](name),
    });
  }
  return found.sort(bySince);
}

/** What the notice calls a place: which messenger, and which of its workspaces or servers. */
const placeOf = (messenger: string, one: BrokenView): string =>
  one.id === null ? messenger : `${messenger} · ${one.name}`;

/**
 * Brings the notice to the records: over for whatever works again, or that somebody took off, and
 * standing for whatever is broken. `gone` names what no record is left of. A console that refuses
 * the word costs what called this nothing: the hour says it again.
 */
export async function keepDisconnected(
  ctx: PluginContext,
  gone: readonly string[] = [],
): Promise<void> {
  try {
    const { notices } = ctx.console;
    const slack = await brokenInSlack(ctx);
    const discord = await brokenInDiscord(ctx);
    const broken = new Set([...slack, ...discord].map((one) => one.item));
    if ((await notices.list()).some((one) => one.key === DISCONNECTED && one.shown)) {
      if (broken.size === 0) {
        await notices.clear(DISCONNECTED);
      } else {
        const known = [
          ...(await everyConnection(ctx)).map(({ data }) => itemOfWorkspace(data.teamId)),
          APPLICATION,
          ...(await serversOf(ctx)).map(({ data }) => itemOfServer(data.guildId)),
          ...gone,
        ];
        for (const item of new Set(known)) {
          if (!broken.has(item)) {
            await notices.clear(DISCONNECTED, { item });
          }
        }
      }
    }
    const each = [
      ...slack.map((one) => ({ one, place: placeOf("Slack", one) })),
      ...discord.map((one) => ({ one, place: placeOf("Discord", one) })),
    ];
    for (const { one, place } of each) {
      await notices.show(DISCONNECTED, {
        item: one.item,
        occasion: one.since,
        values: { place },
      });
    }
  } catch (error) {
    ctx.log.warn("a broken connection was not said to the console", { code: codeOf(error) });
  }
}
