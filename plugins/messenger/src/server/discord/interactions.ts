// The endpoint Discord posts to: its check that the address answers, the server's one command,
// `/link`, and what is pressed in a message of the plugin's own: an option of a decision, the form
// of an answer in one's own words and what it is sent with, and the button that turns a kind of
// notification off. It answers the request and nothing else (ADR-0011): the signature is verified
// first, with the application's public key, and a request that fails it is answered 401 before
// anything of it is read, which is what Discord tries the address with when it is saved. `/link`
// tells whoever typed it, and nobody else, where to link their account on the console, where the
// state of a sign-in is theirs; or, linked already, gives them the server's role now, for someone
// who joined the server after they linked. A press is its presser's by the account they linked,
// and the console takes their answer where the decision is on their plate: the message is drawn
// again with it in the answer itself, and a refusal is said to them alone. Nothing is listened to
// besides: Discord sends a module without a socket what is pressed and typed at it, and no message.
import {
  defineEndpoint,
  type EndpointResponse,
  type PluginContext,
  z,
} from "@skillcdn/console/plugin";
import { type Language, languageOf } from "../../shared/contracts.js";
import {
  type Answered,
  answerOwn,
  answerWith,
  DECISION,
  NOTE_AT_MOST,
  OPTION_ID,
  OWN_AT_MOST,
  originOf,
  ownAnswer,
  readDecision,
  refusalSaid,
} from "../answers.js";
import { ANSWER_OWN, answeredMessage, DECIDE, NOTICE_OFF, turnOff } from "../notices.js";
import { languageOfPerson } from "../people.js";
import { clean, safe, link as slackLink } from "../slack/blocks.js";
import { serverWords } from "../words.js";
import { codeOf, DiscordError } from "./api.js";
import { askedAtDiscord } from "./direct.js";
import { componentsMessage, isOfComponents, messageOf, wordsOf } from "./message.js";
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
const PRESS = 3;
const FORM = 5;
const PONG = 1;
const MESSAGE = 4;
const REDRAWN = 7;
const OPEN_FORM = 9;
/** Discord's kinds of what a form holds: a text, a field's label, and the field. */
const TEXT = 10;
const LABEL = 18;
const TEXT_INPUT = 4;
const ONE_LINE = 1;
const LINES = 2;
/** A message its presser alone sees. */
const EPHEMERAL = 64;

const interaction = z.object({
  type: z.number().int(),
  guild_id: z.string().optional(),
  locale: z.string().max(20).optional(),
  member: z.object({ user: z.object({ id: snowflake }) }).nullish(),
  user: z.object({ id: snowflake }).nullish(),
  /** The message pressed in, and the one a form was opened from. */
  message: z.object({ id: snowflake, flags: z.number().int().optional() }).nullish(),
  data: z
    .object({
      name: z.string().max(100).optional(),
      custom_id: z.string().max(100).optional(),
      components: z.array(z.unknown()).max(10).optional(),
    })
    .nullish(),
});
type Interaction = z.infer<typeof interaction>;

/** A field of a form as it is sent, in its label. */
const field = z.object({
  component: z.object({ custom_id: z.string().max(100), value: z.string().max(4000) }),
});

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
  const origin = await originOf(ctx);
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

/** Whoever pressed: the member whose own account it is, and the language they read in. */
interface Presser {
  readonly personId: string;
  readonly language: Language;
}

async function presserOf(ctx: PluginContext, pressed: Interaction): Promise<Presser | null> {
  const userId = pressed.user?.id ?? pressed.member?.user.id;
  if (userId === undefined) {
    return null;
  }
  const own = (await linksOfUser(ctx, userId)).find((link) => link.data.kind === "person");
  return own === undefined
    ? null
    : {
        personId: own.data.personId,
        language: await languageOfPerson(ctx, own.data.personId, languageOf(pressed.locale)),
      };
}

/**
 * The message pressed in, drawn again with the decision's answer in place of its buttons, as the
 * answer to the press: the one just given, or the one it had, which says why the press did
 * nothing. `kept` is where the message is kept, for the pictures it shows; one sent as components
 * alone is drawn as that again.
 */
async function redrawn(
  ctx: PluginContext,
  decisionId: string,
  answered: Exclude<Answered, { readonly kind: "no_option" }>,
  presser: Presser,
  pressed: Interaction,
): Promise<EndpointResponse> {
  const kept = await keptOf(ctx, decisionId, presser, pressed);
  const drawn = await answeredMessage(
    ctx,
    decisionId,
    answered.decision,
    { ...presser, teamId: null },
    await originOf(ctx),
    kept,
    answered.kind === "given" ? { label: answered.label } : undefined,
  );
  if (drawn === null) {
    return reply(serverWords(presser.language).press.answered);
  }
  const data = isOfComponents(pressed.message?.flags)
    ? componentsMessage(drawn.blocks)
    : messageOf(drawn.blocks, serverWords(presser.language).notice.open);
  return { status: 200, headers: JSON_TYPE, body: { type: REDRAWN, data } };
}

/** The pictures the message pressed in shows, where it is one kept of the presser's. */
async function keptOf(
  ctx: PluginContext,
  decisionId: string,
  presser: Presser,
  pressed: Interaction,
) {
  const kept = (await askedAtDiscord(ctx, decisionId)).find(
    ({ data }) => data.personId === presser.personId && data.messageId === pressed.message?.id,
  );
  return kept?.data.shown ?? [];
}

/** The form of an answer in one's own words: the question, a line, and a note. */
function formOf(language: Language, decisionId: string, question: string): EndpointResponse {
  const { own } = serverWords(language).notice;
  const input = (id: string, label: string, hint: string | null, more: object) => ({
    type: LABEL,
    label: label.slice(0, 45),
    ...(hint === null ? {} : { description: hint.slice(0, 100) }),
    component: { type: TEXT_INPUT, custom_id: id, ...more },
  });
  return {
    status: 200,
    headers: JSON_TYPE,
    body: {
      type: OPEN_FORM,
      data: {
        custom_id: `${ANSWER_OWN} ${decisionId}`,
        title: own.title.slice(0, 45),
        components: [
          { type: TEXT, content: `**${wordsOf(safe(clean(question, 500)))}**` },
          input("own", own.answer, own.hint, {
            style: ONE_LINE,
            min_length: 1,
            max_length: OWN_AT_MOST,
            required: true,
          }),
          input("note", own.note, null, {
            style: LINES,
            max_length: NOTE_AT_MOST,
            required: false,
          }),
        ],
      },
    },
  };
}

/** A button pressed in a message of the plugin's: what it carries is its action and its value. */
async function onPress(
  ctx: PluginContext,
  pressed: Interaction,
  presser: Presser,
): Promise<EndpointResponse | null> {
  const [action = "", value = "", optionId = "", ...rest] = (pressed.data?.custom_id ?? "").split(
    " ",
  );
  if (action === NOTICE_OFF) {
    const said = await turnOff(ctx, presser.personId, value, presser.language);
    return said === null ? null : reply(wordsOf(said));
  }
  if (!DECISION.test(value) || rest.length > 0) {
    return null;
  }
  if (action === ANSWER_OWN) {
    const decision = await readDecision(ctx, value);
    return decision.answer === null
      ? formOf(presser.language, value, decision.question)
      : redrawn(ctx, value, { kind: "already", decision }, presser, pressed);
  }
  if (!action.startsWith(DECIDE) || !OPTION_ID.test(optionId)) {
    return null;
  }
  const answered = await answerWith(ctx, value, optionId, presser.personId);
  return answered.kind === "no_option"
    ? reply(serverWords(presser.language).press.failed)
    : redrawn(ctx, value, answered, presser, pressed);
}

/** The form of an answer in one's own words, sent: answered for the presser, or said why not. */
async function onForm(
  ctx: PluginContext,
  sent: Interaction,
  presser: Presser,
): Promise<EndpointResponse | null> {
  const [action = "", decisionId = "", ...rest] = (sent.data?.custom_id ?? "").split(" ");
  if (action !== ANSWER_OWN || !DECISION.test(decisionId) || rest.length > 0) {
    return null;
  }
  const values = new Map(
    (sent.data?.components ?? []).flatMap((component): [string, string][] => {
      const read = field.safeParse(component);
      return read.success ? [[read.data.component.custom_id, read.data.component.value]] : [];
    }),
  );
  const own = ownAnswer(values.get("own") ?? "", values.get("note") ?? "");
  if ("refused" in own) {
    return reply(serverWords(presser.language).notice.own[own.refused]);
  }
  const answered = await answerOwn(ctx, decisionId, own, presser.personId);
  return redrawn(ctx, decisionId, answered, presser, sent);
}

/** What is pressed or sent in a message: heard from whoever linked the account it came from. */
async function onMessage(ctx: PluginContext, pressed: Interaction): Promise<EndpointResponse> {
  const presser = await presserOf(ctx, pressed);
  if (presser === null) {
    const origin = await originOf(ctx);
    return reply(
      discordWords(languageOf(pressed.locale)).press.notLinked(
        origin === null ? null : `${origin}/plugins/messenger/discord`,
      ),
    );
  }
  try {
    const answer = await (pressed.type === FORM ? onForm : onPress)(ctx, pressed, presser);
    return answer ?? reply(discordWords(presser.language).press.unknown);
  } catch (error) {
    return reply(wordsOf(await refusalSaid(ctx, error, serverWords(presser.language), slackLink)));
  }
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
    if (pressed.data.type === PRESS || pressed.data.type === FORM) {
      return onMessage(ctx, pressed.data);
    }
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
