// The organization's one application at Discord (ADR-0033). Discord has no way to make one from
// a manifest: a person makes it at the developer portal, once, and an administrator of the
// console pastes two secrets, the bot's token and the application's client secret. The rest is
// read: `discord-connect` asks Discord for the application the token is of, which answers its id
// and the public key its requests are verified with, neither a secret, sets where it sends what
// is pressed, and lists the servers its bot is in. The one thing no call can set is the address a
// sign-in comes back to, which the status says to paste at the portal, and says once it is there.
import {
  defineCommand,
  defineQuery,
  type PluginContext,
  PluginError,
  z,
} from "@skillcdn/console/plugin";
import type { DiscordAppView, DiscordStatus, DiscordStep } from "../../shared/contracts.js";
import { callerPerson, ROLE, requireRole } from "../access.js";
import { addressState } from "../address.js";
import { brokenInDiscord, keepDisconnected } from "../disconnected.js";
import { brokenSince } from "../store.js";
import { sayAccountsOfServer } from "./accounts.js";
import {
  BOT_TOKEN,
  CLIENT_SECRET,
  DiscordError,
  discord,
  discordOn,
  refusalOfDiscord,
  requireDiscord,
} from "./api.js";
import { keepLinkNotices } from "./notices.js";
import { discordApps, snowflake } from "./records.js";
import { installUrlOf, refreshServers, serversOfWorkspace, serverView } from "./servers.js";
import {
  type DiscordAppRecord,
  discordAppOf,
  everyLink,
  noteDiscordProblem,
  saveServer,
  serversOf,
} from "./store.js";
import { discordWords } from "./words.js";

const application = z.object({
  id: snowflake,
  name: z.string().optional(),
  verify_key: z.string().regex(/^[0-9a-fA-F]{64}$/),
  bot_public: z.boolean().optional(),
  bot: z.object({ id: snowflake }).nullish(),
  interactions_endpoint_url: z.string().nullish(),
  redirect_uris: z.array(z.unknown()).nullish(),
});

/** The endpoints as Discord is to reach them; none where the deployment names no address. */
export async function discordEndpoints(
  ctx: PluginContext,
): Promise<{ readonly interactions: string | null; readonly redirect: string | null }> {
  try {
    return {
      interactions: await ctx.endpoints.url("discord"),
      redirect: await ctx.endpoints.url("discord-oauth"),
    };
  } catch {
    return { interactions: null, redirect: null };
  }
}

/** Refuses where Discord cannot reach the console: it sends over https alone, to a public address. */
async function requireReachable(ctx: PluginContext): Promise<void> {
  const words = discordWords(ctx.language).refused;
  const url = (await ctx.console.workspace()).url;
  const state = addressState(url);
  if (state !== "ok") {
    throw new PluginError(
      "no_address",
      state === "none" ? words.noAddress : words.unreachable(url ?? ""),
    );
  }
}

/**
 * Reads the application the bot's token is of and keeps what it says. A token of another
 * application than the one kept takes every server away: they were accepted for a bot that is no
 * longer the plugin's, and those the new bot is in wait again.
 */
export async function keepApp(ctx: PluginContext, by: string | null): Promise<DiscordAppRecord> {
  const read = application.safeParse(await discord(ctx, "GET", "/applications/@me"));
  if (!read.success) {
    throw new PluginError("discord", discordWords(ctx.language).refused.discordSaid("application"));
  }
  const urls = await discordEndpoints(ctx);
  const before = await discordAppOf(ctx);
  const data = {
    applicationId: read.data.id,
    publicKey: read.data.verify_key.toLowerCase(),
    name: (read.data.name ?? read.data.id).slice(0, 200),
    botUserId: read.data.bot?.id ?? null,
    botPublic: read.data.bot_public === true,
    endpointSet:
      urls.interactions !== null && read.data.interactions_endpoint_url === urls.interactions,
    redirectSet: urls.redirect !== null && (read.data.redirect_uris ?? []).includes(urls.redirect),
    checkedAt: ctx.now().toISOString(),
  };
  if (before === null) {
    return ctx
      .records(discordApps)
      .create({ ...data, connectedBy: by, problem: null, problemDetail: null, problemAt: null });
  }
  if (before.data.applicationId !== data.applicationId) {
    for (const server of await serversOf(ctx)) {
      if (server.data.state !== "removed" || brokenSince(server.data) !== null) {
        // Nothing of it is broken: whoever keeps the messenger gave the plugin another bot.
        await sayAccountsOfServer(
          ctx,
          await saveServer(ctx, server, { state: "removed", acceptedBy: null, brokenAt: null }),
        );
      }
    }
  }
  return ctx.records(discordApps).update(before.id, {
    ...data,
    ...(by === null ? {} : { connectedBy: by }),
    problem: null,
    problemDetail: null,
    problemAt: null,
  });
}

/** Sets where the application sends what is pressed, which Discord tries before it takes it. */
async function setEndpoint(ctx: PluginContext, app: DiscordAppRecord): Promise<DiscordAppRecord> {
  const { interactions } = await discordEndpoints(ctx);
  if (app.data.endpointSet || interactions === null) {
    return app;
  }
  try {
    await discord(ctx, "PATCH", "/applications/@me", {
      json: { interactions_endpoint_url: interactions },
    });
    return ctx.records(discordApps).update(app.id, { endpointSet: true });
  } catch (error) {
    if (!(error instanceof DiscordError)) {
      throw error;
    }
    // Discord did not take the address, which it tries first: the status says to paste it.
    await noteDiscordProblem(ctx, app, "endpoint", error.word);
    return app;
  }
}

function appView(ctx: PluginContext, app: DiscordAppRecord): DiscordAppView {
  const { data } = app;
  return {
    applicationId: data.applicationId,
    name: data.name,
    botUserId: data.botUserId,
    botPublic: data.botPublic,
    endpointSet: data.endpointSet,
    redirectSet: data.redirectSet,
    checkedAt: data.checkedAt,
    problem:
      data.problem === null
        ? null
        : discordWords(ctx.language).problem[data.problem](data.problemDetail ?? ""),
    problemAt: data.problemAt,
  };
}

/** How Discord stands, from the records and the console alone: nothing is asked of Discord. */
export async function discordStatusOf(ctx: PluginContext): Promise<DiscordStatus> {
  const words = discordWords(ctx.language);
  const on = discordOn(ctx);
  const app = await discordAppOf(ctx);
  const [botToken, clientSecret] = await Promise.all([
    ctx.secrets.status(BOT_TOKEN),
    ctx.secrets.status(CLIENT_SECRET),
  ]);
  const urls = await discordEndpoints(ctx);
  const address = addressState((await ctx.console.workspace()).url);
  const kept = (await serversOf(ctx)).filter((server) => server.data.state !== "removed");
  const order = (state: string): number => (state === "connected" ? 0 : 1);
  const named = await serversOfWorkspace(ctx);
  const servers = await Promise.all(
    [...kept]
      .sort((a, b) => order(a.data.state) - order(b.data.state))
      .map((server) => serverView(ctx, server, named)),
  );
  // Where the workspace sends its agents: to a server accepted here, or to one where nobody is
  // linked and nothing is said to the console of who wrote.
  const accepted = servers.filter((server) => server.state === "connected");
  const elsewhere = named.filter((id) => !accepted.some((server) => server.guildId === id));
  const agentsServer: DiscordStatus["agentsServer"] = {
    state: accepted.some((server) => server.ofWorkspace)
      ? "accepted"
      : named.length > 0
        ? "elsewhere"
        : "none",
    elsewhere,
  };
  const called = (those: readonly { name: string | null; guildId: string }[]): string =>
    those.map((server) => server.name ?? server.guildId).join(", ");
  const links = await everyLink(ctx);
  const waiting = servers.filter((server) => server.state === "pending");
  const next: DiscordStep = !on
    ? "off"
    : address !== "ok"
      ? "address"
      : !botToken.set
        ? "bot_token"
        : app === null
          ? "connect"
          : !clientSecret.set
            ? "client_secret"
            : !app.data.endpointSet
              ? "endpoint"
              : !app.data.redirectSet
                ? "redirect"
                : servers.length === 0
                  ? "install"
                  : waiting.length === servers.length
                    ? "accept"
                    : "ready";
  const text = words.next[next](
    next === "endpoint"
      ? (urls.interactions ?? "")
      : next === "redirect"
        ? (urls.redirect ?? "")
        : called(waiting),
  );
  // Set up, what is left to say is where the agents are sent: the ids to write are the accepted.
  // Sent to a server that is not accepted here, nothing says that it is set up.
  const sent = {
    accepted: () => words.agentsServer.accepted(called(accepted.filter((one) => one.ofWorkspace))),
    elsewhere: () =>
      words.agentsServer.elsewhere(
        agentsServer.elsewhere.join(", "),
        accepted.map((server) => server.guildId).join(", "),
      ),
    none: () => words.agentsServer.none(accepted.map((server) => server.guildId).join(", ")),
  }[agentsServer.state];
  return {
    on,
    next,
    text:
      next !== "ready" ? text : agentsServer.state === "elsewhere" ? sent() : `${text} ${sent()}`,
    secrets: { discordBotToken: botToken, discordClientSecret: clientSecret },
    app: app === null ? null : appView(ctx, app),
    // An address Discord cannot reach is not one to paste at its page.
    interactionsUrl: address === "ok" ? urls.interactions : null,
    redirectUrl: address === "ok" ? urls.redirect : null,
    installUrl: app === null ? null : installUrlOf(app.data.applicationId),
    servers,
    broken: await brokenInDiscord(ctx),
    linked: {
      people: links.filter((link) => link.data.kind === "person").length,
      agents: links.filter((link) => link.data.kind === "agent").length,
    },
    agentsServer,
  };
}

export const discordConnect = defineCommand({
  about: "Reads the Discord application by its bot's token, and the servers its bot is in.",
  roles: [ROLE],
  async run(ctx) {
    requireRole(ctx);
    requireDiscord(ctx);
    await requireReachable(ctx);
    try {
      const app = await setEndpoint(ctx, await keepApp(ctx, callerPerson(ctx)?.id ?? null));
      await refreshServers(ctx);
      // The client secret may have been set since, which is what a person's sign-in waits for.
      await keepLinkNotices(ctx);
      await keepDisconnected(ctx);
      const report = await discordStatusOf(ctx);
      return {
        text: [discordWords(ctx.language).said.connected(app.data.name), report.text].join("\n"),
        data: report,
      };
    } catch (error) {
      throw refusalOfDiscord(ctx, error);
    }
  },
});

export const discordStatus = defineQuery({
  about: "How Discord stands, the application and each server, and what is next to set it up.",
  roles: [ROLE],
  async run(ctx): Promise<DiscordStatus> {
    requireRole(ctx);
    return discordStatusOf(ctx);
  },
});
