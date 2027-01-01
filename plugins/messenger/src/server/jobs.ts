// What time brings: every hour the records brought to their shape where an upgrade did not run,
// the configuration token renewed before it expires, the app's manifest written where it differs,
// each workspace checked that it still has the app, the administrators told of one that has not, and the people of a workspace installed since
// matched the first time; every day the people matched again in every workspace, so that a new
// member, a left one or a changed account is caught where no event said so; and every five
// minutes the message of the day sent to each person who chose one, once their time has come. And
// every hour what is kept of whoever the console no longer has is removed (erased.ts).
import type { JobDefinition, PluginContext } from "@skillcdn/console/plugin";
import { sayAccountsOf, saysAccounts } from "./accounts.js";
import { keepConnection } from "./connection.js";
import { keepDisconnected } from "./disconnected.js";
import { keepDiscord } from "./discord/keep.js";
import { forgetGone } from "./erased.js";
import { refusalCode } from "./integrations/hr/contract.js";
import { matchEveryone } from "./matching.js";
import { day } from "./notices.js";
import { isUnanswered } from "./slack/api.js";
import { connectionsOf, everyConnection, noteTeamProblem } from "./store.js";

async function matchWhenConnected(ctx: PluginContext, onlyFirst: boolean): Promise<void> {
  for (const connection of await connectionsOf(ctx)) {
    if (onlyFirst && connection.data.matchedAt !== null) {
      continue;
    }
    try {
      await matchEveryone(ctx, connection);
    } catch (error) {
      ctx.log.warn("the matching did not complete", {
        code: refusalCode(error) ?? (error instanceof Error ? error.name : null),
      });
      // A call the console ended before Slack answered is the next run's, and no word of Slack's.
      if (isUnanswered(error)) {
        return;
      }
      await noteTeamProblem(ctx, connection, error instanceof Error ? error.message : null);
    }
  }
}

export const keep: JobDefinition = {
  about:
    "Keeps Slack's configuration token, the app's manifest and the workspaces current, and Discord's application, servers, accounts and roles; removes what is kept of members who were erased.",
  every: "PT1H",
  async run(ctx) {
    await keepConnection(ctx);
    await matchWhenConnected(ctx, true);
    // What the console keeps of whose each account is, brought to the links: said within the
    // hour of an administrator turning the capability on, and of a link it was not told of; and
    // taken back of a workspace that went while the capability was off or the console refused.
    if (saysAccounts(ctx)) {
      for (const connection of await everyConnection(ctx)) {
        await sayAccountsOf(ctx, connection);
      }
    }
    // Discord's side, where it is on: its application, its servers, its accounts and its roles.
    await keepDiscord(ctx);
    // A member erased whose event failed or never came: the rest of the hour does not wait on it.
    try {
      await forgetGone(ctx);
    } catch (error) {
      ctx.log.warn("what is kept of members the console no longer has was not all removed", {
        code: refusalCode(error) ?? (error instanceof Error ? error.name : null),
      });
    }
    // What the hour found broken, or working again, is said to the console's administrators.
    await keepDisconnected(ctx);
  },
};

export const match: JobDefinition = {
  about: "Matches people to their Slack accounts by email again, in every workspace.",
  every: "P1D",
  async run(ctx) {
    await matchWhenConnected(ctx, false);
  },
};

export const jobs: Readonly<Record<string, JobDefinition>> = { keep, match, day };
