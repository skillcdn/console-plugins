// The endpoint Discord posts to: its check that the address answers, the server's commands, `/link`
// and the one that opens one's leave (`leave.ts`), and what is pressed in a message of the plugin's
// own: an option of a decision, the form of an answer in one's own words and what it is sent with,
// and the button that turns a kind of notification off. It answers the request and nothing else
// (ADR-0011): the signature is verified first, with the application's public key, and a request
// that fails it is answered 401 before anything of it is read, which is what Discord tries the
// address with when it is saved. `/link` tells whoever typed it, and nobody else, where to link
// their account on the console, where the state of a sign-in is theirs; or, linked already, gives
// them the server's role now, for someone who joined the server after they linked. A press is its
// presser's by the account they linked, and the console takes their answer where the decision is on
// their plate: the message is drawn again with it in the answer itself, and a refusal is said to
// them alone. Nothing is listened to besides: Discord sends a module without a socket what is
// pressed and typed at it, and no message.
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
import { isLeave, onLeave, onLeaveCommand } from "./leave.js";
import { componentsMessage, isOfComponents, messageOf, wordsOf } from "./message.js";
import { snowflake } from "./records.js";
import { JSON_TYPE, openForm, redraw, reply, text, textField, valuesOf } from "./respond.js";
import { bringRoles, standingOf } from "./roles.js";
import { LEAVE_COMMAND, LINK_COMMAND } from "./servers.js";
import { verifiedFromDiscord } from "./signature.js";
import { discordAppOf, linksOfUser, serversOf } from "./store.js";
import { discordWords } from "./words.js";

/** Discord's kinds of what it sends, and its answer to a check of the address. */
const PING = 1;
const COMMAND = 2;
const PRESS = 3;
const FORM = 5;
const PONG = 1;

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
  // What else they may type here, for a person: an agent account's bot types no command.
  const also = here.data.leaveCommand === true && link.data.kind === "person";
  // This server's alone, read again: Discord waits three seconds for the answer, and whoever types
  // it may have left the server and come back since the role was given.
  const { link: after } = await bringRoles(ctx, link, servers, {
    afresh: true,
    guildId: here.data.guildId,
  });
  const standing = words.standing(standingOf(after, here));
  return reply(also ? `${standing}\n${words.leaveHere}` : standing);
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
  return redraw(
    isOfComponents(pressed.message?.flags)
      ? componentsMessage(drawn.blocks)
      : messageOf(drawn.blocks, serverWords(presser.language).notice.open),
  );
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
  return openForm(`${ANSWER_OWN} ${decisionId}`, own.title, [
    text(`**${wordsOf(safe(clean(question, 500)))}**`),
    textField("own", own.answer, {
      lines: "one",
      atMost: OWN_AT_MOST,
      required: true,
      hint: own.hint,
    }),
    textField("note", own.note, { lines: "many", atMost: NOTE_AT_MOST, required: false }),
  ]);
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
  const values = valuesOf(sent.data?.components);
  const own = ownAnswer(values.get("own") ?? "", values.get("note") ?? "");
  if ("refused" in own) {
    return reply(serverWords(presser.language).notice.own[own.refused]);
  }
  const answered = await answerOwn(ctx, decisionId, own, presser.personId);
  return redrawn(ctx, decisionId, answered, presser, sent);
}

/** What an account linked to nobody is told, alone: where to link it. */
async function unlinked(ctx: PluginContext, pressed: Interaction): Promise<EndpointResponse> {
  const origin = await originOf(ctx);
  return reply(
    discordWords(languageOf(pressed.locale)).press.notLinked(
      origin === null ? null : `${origin}/plugins/messenger/discord`,
    ),
  );
}

/** What is pressed or sent in a message: heard from whoever linked the account it came from. */
async function onMessage(ctx: PluginContext, pressed: Interaction): Promise<EndpointResponse> {
  const presser = await presserOf(ctx, pressed);
  if (presser === null) {
    return unlinked(ctx, pressed);
  }
  const customId = pressed.data?.custom_id ?? "";
  try {
    const answer = isLeave(customId)
      ? await onLeave(ctx, presser, customId, pressed.data?.components)
      : await (pressed.type === FORM ? onForm : onPress)(ctx, pressed, presser);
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
    const typed = pressed.data.type === COMMAND ? pressed.data.data?.name : undefined;
    if (typed !== LINK_COMMAND && typed !== LEAVE_COMMAND) {
      return reply(words.unknown);
    }
    try {
      if (typed === LINK_COMMAND) {
        return await onLink(ctx, pressed.data);
      }
      const presser = await presserOf(ctx, pressed.data);
      return await (presser === null ? unlinked(ctx, pressed.data) : onLeaveCommand(ctx, presser));
    } catch (error) {
      ctx.log.warn("a command from Discord was not answered", {
        code: error instanceof DiscordError ? error.word : codeOf(error),
      });
      return reply(words.failed);
    }
  },
});
