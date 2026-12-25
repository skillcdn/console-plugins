// The endpoint Discord posts to: its check that the address answers, and the server's one
// command, `/link`. It answers the request and nothing else (ADR-0011): the signature is verified
// first, with the application's public key, and a request that fails it is answered 401 before
// anything of it is read, which is what Discord tries the address with when it is saved. `/link`
// tells whoever typed it, and nobody else, where to link their account on the console, where the
// state of a sign-in is theirs; or, linked already, gives them the server's role now, for someone
// who joined the server after they linked. Nothing is listened to besides: Discord sends a
// module without a socket what is pressed and typed at it, and no message.
import {
  defineEndpoint,
  type EndpointResponse,
  type PluginContext,
  z,
} from "@skillcdn/console/plugin";
import { languageOf } from "../../shared/contracts.js";
import { codeOf, DiscordError } from "./api.js";
import { snowflake } from "./records.js";
import { bringRoles, standingOf } from "./roles.js";
import { LINK_COMMAND } from "./servers.js";
import { verifiedFromDiscord } from "./signature.js";
import { discordAppOf, linksOfUser, serversOf } from "./store.js";
import { discordWords } from "./words.js";

const JSON_TYPE = { "content-type": "application/json" } as const;
/** Discord's kinds of what it sends, and of what it is answered. */
const PING = 1;
const COMMAND = 2;
const PONG = 1;
const MESSAGE = 4;
/** A message its presser alone sees. */
const EPHEMERAL = 64;

const interaction = z.object({
  type: z.number().int(),
  guild_id: z.string().optional(),
  locale: z.string().max(20).optional(),
  member: z.object({ user: z.object({ id: snowflake }) }).nullish(),
  user: z.object({ id: snowflake }).nullish(),
  data: z.object({ name: z.string().max(100).optional() }).nullish(),
});
type Interaction = z.infer<typeof interaction>;

/** Says something to whoever typed, alone, and names nobody in it. */
function reply(content: string): EndpointResponse {
  return {
    status: 200,
    headers: JSON_TYPE,
    body: {
      type: MESSAGE,
      data: { content: content.slice(0, 2000), flags: EPHEMERAL, allowed_mentions: { parse: [] } },
    },
  };
}

/** `/link`: where to link, or the role of the server it was typed in, given now. */
async function onLink(ctx: PluginContext, pressed: Interaction): Promise<EndpointResponse> {
  const words = discordWords(languageOf(pressed.locale)).press;
  const userId = pressed.member?.user.id ?? pressed.user?.id;
  if (userId === undefined) {
    return reply(words.failed);
  }
  const origin = (await ctx.console.workspace().catch(() => null))?.url ?? null;
  const page = origin === null ? null : `${origin}/plugins/messenger/discord`;
  const link = (await linksOfUser(ctx, userId))[0];
  if (link === undefined) {
    return reply(words.notLinked(page));
  }
  const servers = await serversOf(ctx);
  const here = servers.find(
    (server) => server.data.guildId === pressed.guild_id && server.data.state === "connected",
  );
  if (here === undefined) {
    return reply(words.linked);
  }
  // This server's alone, read again: Discord waits three seconds for the answer, and whoever types
  // it may have left the server and come back since the role was given.
  const { link: after } = await bringRoles(ctx, link, servers, {
    afresh: true,
    guildId: here.data.guildId,
  });
  return reply(words.standing(standingOf(after, here)));
}

export const discordEndpoint = defineEndpoint({
  auth: "webhook",
  methods: ["POST"],
  headers: ["x-signature-ed25519", "x-signature-timestamp"],
  async run(ctx, request) {
    const app = await discordAppOf(ctx);
    if (
      app === null ||
      !(await verifiedFromDiscord(ctx, app.data.publicKey, request.headers, request.body))
    ) {
      return { status: 401, headers: JSON_TYPE, body: { error: "invalid_signature" } };
    }
    let json: unknown;
    try {
      json = JSON.parse(request.body);
    } catch {
      json = null;
    }
    const pressed = interaction.safeParse(json);
    if (!pressed.success) {
      return { status: 400, headers: JSON_TYPE, body: { error: "no_interaction" } };
    }
    if (pressed.data.type === PING) {
      return { status: 200, headers: JSON_TYPE, body: { type: PONG } };
    }
    const words = discordWords(languageOf(pressed.data.locale)).press;
    if (pressed.data.type !== COMMAND || pressed.data.data?.name !== LINK_COMMAND) {
      return reply(words.unknown);
    }
    try {
      return await onLink(ctx, pressed.data);
    } catch (error) {
      ctx.log.warn("a command from Discord was not answered", {
        code: error instanceof DiscordError ? error.word : codeOf(error),
      });
      return reply(words.failed);
    }
  },
});
