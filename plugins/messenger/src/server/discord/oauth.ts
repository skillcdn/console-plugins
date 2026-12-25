// Where Discord sends the browser back once a person signed in there to link their account: a
// person's endpoint, since the state is theirs alone, so that the console says who came back, and
// a return is taken only where its state was given to that same person, is still good and was
// never spent; a state is spent on its first return, on the version read, whatever comes of it.
// The code is exchanged with the application's secret and the proof key of the sign-in begun; the
// console seals the token Discord answers before the plugin reads the answer, under the person's
// id, and withholds the one that would renew it. The token is used once, to ask Discord whose it
// is, then revoked and forgotten: what is kept of the sign-in is the account's id and its name.
import {
  defineEndpoint,
  type EndpointResponse,
  type PluginContext,
  PluginError,
  z,
} from "@skillcdn/console/plugin";
import { callerPerson, MEMBER } from "../access.js";
import { CLIENT_SECRET, codeOf, DiscordError, discord, discordCall, USER_TOKEN } from "./api.js";
import { discordEndpoints } from "./app.js";
import { accountName, digestOf, writeLink } from "./links.js";
import { discordStates, snowflake } from "./records.js";
import { type DiscordAppRecord, discordAppOf } from "./store.js";
import { discordWords } from "./words.js";

/** The seconds a person's token is kept at the most, should the forgetting not come about. */
const TOKEN_SECONDS = 600;

const user = z.object({
  id: snowflake,
  username: z.string().optional(),
  global_name: z.string().nullish(),
  bot: z.boolean().optional(),
});

/** A line for whoever came back, in their language. */
function said(text: string): EndpointResponse {
  return {
    status: 200,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
    body: text,
  };
}

/** On to the page of one's account, where the console has an address to send to. */
async function toPage(ctx: PluginContext, text: string): Promise<EndpointResponse> {
  const origin = (await ctx.console.workspace().catch(() => null))?.url ?? null;
  return origin === null
    ? said(text)
    : {
        status: 302,
        headers: { location: `${origin}/plugins/messenger/discord`, "cache-control": "no-store" },
      };
}

/** Revokes the token at Discord and forgets it here; neither failing costs the link. */
async function forget(ctx: PluginContext, app: DiscordAppRecord, personId: string): Promise<void> {
  try {
    await discordCall(ctx, "POST", "/oauth2/token/revoke", {
      auth: "none",
      form: { client_id: app.data.applicationId, token_type_hint: "access_token" },
      secrets: [
        { name: USER_TOKEN, key: personId, as: "body:token" },
        { name: CLIENT_SECRET, as: "body:client_secret" },
      ],
    });
  } catch (error) {
    ctx.log.warn("a person's token was not revoked at Discord", {
      code: error instanceof DiscordError ? error.word : codeOf(error),
    });
  }
  await ctx.secrets.forget(USER_TOKEN, personId).catch(() => false);
}

export const discordOauthEndpoint = defineEndpoint({
  auth: "person",
  roles: [MEMBER],
  methods: ["GET"],
  async run(ctx, request) {
    const words = discordWords(ctx.language);
    const person = callerPerson(ctx);
    const app = await discordAppOf(ctx);
    const state = (request.query.state ?? "").slice(0, 100);
    const code = (request.query.code ?? "").slice(0, 500);
    const refused = (request.query.error ?? "").slice(0, 80);
    if (person === null || app === null || !/^[0-9a-f]{64}$/.test(state)) {
      return said(words.oauth.stale);
    }
    const now = ctx.now();
    const kept = (
      await ctx.records(discordStates).list({ where: { digest: await digestOf(state) }, limit: 1 })
    ).items[0];
    // Given to this person, and no other: a return someone else was led to opens nothing.
    if (
      kept === undefined ||
      kept.data.personId !== person.id ||
      kept.data.until <= now.toISOString()
    ) {
      return said(words.oauth.stale);
    }
    // Good once: spent on the version read, so that two returns of one state cannot both spend it.
    try {
      await ctx
        .records(discordStates)
        .update(kept.id, { until: now.toISOString() }, { baseVersion: kept.version });
    } catch (error) {
      if (codeOf(error) === "plugin.conflict") {
        return said(words.oauth.stale);
      }
      throw error;
    }
    if (refused.length > 0 || code.length === 0) {
      return said(words.oauth.refused(refused || "no_code"));
    }
    const { redirect } = await discordEndpoints(ctx);
    if (redirect === null) {
      return said(words.oauth.stale);
    }
    try {
      const exchanged = await discordCall(ctx, "POST", "/oauth2/token", {
        auth: "none",
        form: {
          grant_type: "authorization_code",
          code,
          redirect_uri: redirect,
          client_id: app.data.applicationId,
          code_verifier: kept.data.verifier,
        },
        secrets: [{ name: CLIENT_SECRET, as: "body:client_secret" }],
        seal: {
          [USER_TOKEN]: { path: "$.access_token", key: person.id, expiresIn: TOKEN_SECONDS },
        },
        withhold: ["$.refresh_token"],
      });
      if (exchanged.sealed?.[USER_TOKEN] !== "sealed") {
        return said(words.oauth.refused("no_token"));
      }
      let account: z.infer<typeof user> | null = null;
      try {
        const read = user.safeParse(
          await discord(ctx, "GET", "/users/@me", { auth: { user: person.id } }),
        );
        account = read.success ? read.data : null;
      } finally {
        await forget(ctx, app, person.id);
      }
      if (account === null || account.bot === true) {
        return said(words.oauth.refused("no_account"));
      }
      const link = await writeLink(
        ctx,
        person.id,
        { userId: account.id, name: accountName(account) },
        "person",
      );
      return toPage(ctx, words.said.linked(link.data.name));
    } catch (error) {
      if (error instanceof PluginError) {
        return said(error.message);
      }
      const word = error instanceof DiscordError ? error.word : (codeOf(error) ?? "failed");
      ctx.log.warn("a sign-in at Discord did not complete", { code: word });
      return said(words.oauth.refused(word));
    }
  },
});
