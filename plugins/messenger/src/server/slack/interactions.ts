// The endpoint Slack posts to when someone presses: the shortcut, a choice or a cancel button
// within the form, a form submitted or closed, a decision's button, HR's in its thread or an
// option of one told at once, or the form of an answer in one's own words. It answers the request and nothing else (ADR-0011): the signature
// verified first, the presser matched to a person by their account, the form opened, drawn again,
// pushed or checked for them, the decision answered for them where it is on their plate and its
// message drawn again with the answer, the presser's own message, as is one whose decision was
// answered already; a message of one's own work turned off by its kind. A refusal reaches the
// presser alone, through the address the press carried. What others read follows from the
// producer's events.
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
import { refusalCode } from "../integrations/hr/contract.js";
import { CANCEL_FORM } from "../integrations/hr/form.js";
import {
  onFormPress,
  openLeaveForm,
  type Presser,
  redrawAfterCancel,
  submitCancel,
  submitLeave,
} from "../integrations/hr/requests.js";
import {
  ANSWER_OWN,
  answeredMessage,
  DECIDE,
  NOTICE_OFF,
  type ShownKept,
  shownKept,
  turnOff,
} from "../notices.js";
import { languageOfPerson, workspaceLanguage } from "../people.js";
import { appOf, connectedTeam, linkOfMember } from "../store.js";
import { serverWords } from "../words.js";
import { bot, outbound, slack } from "./api.js";
import { clean, link, plain, safe, section } from "./blocks.js";
import { LEAVE_SHORTCUT } from "./manifest.js";
import {
  type ActionsPayload,
  actionsPayload,
  closedPayload,
  isResponseUrl,
  payloadKind,
  type SubmissionPayload,
  shortcutPayload,
  submissionPayload,
  teamOf,
  teamOfPayload,
} from "./payloads.js";
import { verifiedFromSlack } from "./signature.js";

const OK: EndpointResponse = { status: 200 };
const JSON_TYPE = { "content-type": "application/json" } as const;
/** The form of an answer in one's own words, as its submission names it. */
export const OWN_FORM = "decision-own";
/** Where the message asked from is, kept in its form: the decision, the conversation, the moment. */
const ownMetadata = z.object({
  d: z.string().regex(DECISION),
  c: z.string().regex(/^[CDG][A-Z0-9]{2,39}$/),
  t: z.string().regex(/^\d{1,12}\.\d{1,8}$/),
});

/**
 * The person who pressed, by their account in the workspace they pressed in, with the language
 * they read in; none where unmatched.
 */
async function presserOf(
  ctx: PluginContext,
  teamId: string,
  memberId: string,
  fallback: Language,
): Promise<Presser | null> {
  const found = await linkOfMember(ctx, teamId, memberId);
  if (found === null) {
    return null;
  }
  return {
    personId: found.data.personId,
    language: await languageOfPerson(ctx, found.data.personId, fallback),
    teamId,
  };
}

/** Says something to the presser alone, through the address their press carried. */
async function tellPresser(
  ctx: PluginContext,
  url: string | undefined,
  text: string,
): Promise<void> {
  if (url === undefined || !isResponseUrl(url)) {
    return;
  }
  try {
    await outbound(ctx, url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ response_type: "ephemeral", replace_original: false, text }),
    });
  } catch (error) {
    ctx.log.warn("a refusal could not reach the presser", {
      code: refusalCode(error),
    });
  }
}

/** A decision's button in HR's thread: the answer given for the presser, on their own plate alone. */
async function onActions(
  ctx: PluginContext,
  payload: ActionsPayload,
  presser: Presser | null,
  language: Language,
): Promise<void> {
  const action = payload.actions.find(
    (candidate) => candidate.action_id === "approve" || candidate.action_id === "reject",
  );
  if (action === undefined || action.value === undefined || !DECISION.test(action.value)) {
    return;
  }
  const words = serverWords(presser?.language ?? language);
  if (presser === null) {
    await tellPresser(ctx, payload.response_url, words.form.notLinked);
    return;
  }
  try {
    await ctx.console.decisions.answer(
      action.value,
      { optionKey: action.action_id },
      { for: presser.personId },
    );
  } catch (error) {
    await tellPresser(ctx, payload.response_url, await refusalSaid(ctx, error, words, link));
  }
}

/** Draws a message pressed in again in its place, through the address the press carried. */
async function replacePressed(
  ctx: PluginContext,
  url: string | undefined,
  message: { readonly text: string; readonly blocks: readonly unknown[] },
): Promise<void> {
  if (url === undefined || !isResponseUrl(url)) {
    return;
  }
  try {
    await outbound(ctx, url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ replace_original: true, ...message }),
    });
  } catch (error) {
    ctx.log.warn("an answered decision's message was not drawn again", {
      code: refusalCode(error),
    });
  }
}

/** Who pressed, as a decision's message is drawn again for them: in their workspace and language. */
interface Reader {
  readonly personId: string;
  readonly teamId: string;
  readonly language: Language;
}

/** The pictures a pressed message shows, by where the press says it is. */
function picturesAt(
  ctx: PluginContext,
  payload: ActionsPayload,
  decisionId: string,
  reader: Reader,
): Promise<ShownKept[]> {
  const at = { channel: payload.container?.channel_id, ts: payload.container?.message_ts };
  return shownKept(ctx, decisionId, reader, at);
}

/**
 * The pressed message drawn again with the decision's answer in place of its buttons (ADR-0030):
 * the one just given, or the one it had, given on the console or by someone else, which says why
 * the press did nothing and is said to the presser alone where it cannot be drawn.
 */
async function drawPressed(
  ctx: PluginContext,
  payload: ActionsPayload,
  decisionId: string,
  answered: Exclude<Answered, { readonly kind: "no_option" }>,
  reader: Reader,
  kept: readonly ShownKept[],
): Promise<void> {
  const drawn = await answeredMessage(
    ctx,
    decisionId,
    answered.decision,
    reader,
    await originOf(ctx),
    kept,
    answered.kind === "given" ? { label: answered.label } : undefined,
  );
  if (drawn !== null) {
    await replacePressed(ctx, payload.response_url, drawn);
  } else if (answered.kind === "already") {
    await tellPresser(ctx, payload.response_url, serverWords(reader.language).press.answered);
  }
}

/**
 * An option of a decision told at once, pressed in its message: the decision read again for the
 * option the press names, the answer given for the presser by its key where the raiser gave one
 * and by its label otherwise, which the console takes only where the decision is on their plate,
 * and the message drawn again with their answer in place of its buttons, all else as it was
 * (ADR-0030). Answers whether the press was one.
 */
async function onOption(
  ctx: PluginContext,
  payload: ActionsPayload,
  presser: Presser | null,
  language: Language,
  teamId: string,
): Promise<boolean> {
  const action = payload.actions.find((candidate) => candidate.action_id.startsWith(DECIDE));
  if (action === undefined) {
    return false;
  }
  const [decisionId = "", optionId = "", ...rest] = (action.value ?? "").split(" ");
  if (!DECISION.test(decisionId) || !OPTION_ID.test(optionId) || rest.length > 0) {
    return true;
  }
  const words = serverWords(presser?.language ?? language);
  if (presser === null) {
    await tellPresser(ctx, payload.response_url, words.form.notLinked);
    return true;
  }
  const reader = { personId: presser.personId, teamId, language: languageOf(presser.language) };
  try {
    // Read before the answer: once it is given, the event it makes puts the record away.
    const kept = await picturesAt(ctx, payload, decisionId, reader);
    const answered = await answerWith(ctx, decisionId, optionId, presser.personId);
    if (answered.kind === "no_option") {
      await tellPresser(ctx, payload.response_url, words.press.failed);
    } else {
      await drawPressed(ctx, payload, decisionId, answered, reader, kept);
    }
  } catch (error) {
    await tellPresser(ctx, payload.response_url, await refusalSaid(ctx, error, words, link));
  }
  return true;
}

/**
 * The button after a decision's options: a form that asks the question, an answer of one line and
 * a note, opened for the presser with the press's trigger, where they are matched and the
 * decision still waits; the message's conversation and moment kept in it, since its submission
 * carries no address to answer through. What it cannot open for is said to the presser alone.
 * Answers whether the press was one.
 */
async function onOwnPress(
  ctx: PluginContext,
  payload: ActionsPayload,
  presser: Presser | null,
  language: Language,
  teamId: string,
): Promise<boolean> {
  const action = payload.actions.find((candidate) => candidate.action_id === ANSWER_OWN);
  if (action === undefined) {
    return false;
  }
  const decisionId = action.value ?? "";
  const channel = payload.container?.channel_id;
  const ts = payload.container?.message_ts;
  const metadata = ownMetadata.safeParse({ d: decisionId, c: channel, t: ts });
  if (!metadata.success || payload.trigger_id === undefined) {
    return true;
  }
  const words = serverWords(presser?.language ?? language);
  if (presser === null) {
    await tellPresser(ctx, payload.response_url, words.form.notLinked);
    return true;
  }
  try {
    const decision = await readDecision(ctx, decisionId);
    if (decision.answer !== null) {
      const reader = { personId: presser.personId, teamId, language: languageOf(presser.language) };
      const kept = await picturesAt(ctx, payload, decisionId, reader);
      await drawPressed(ctx, payload, decisionId, { kind: "already", decision }, reader, kept);
      return true;
    }
    const own = words.notice.own;
    await slack(
      ctx,
      "views.open",
      {
        trigger_id: payload.trigger_id,
        view: {
          type: "modal",
          callback_id: OWN_FORM,
          private_metadata: JSON.stringify(metadata.data),
          title: plain(own.title, 24),
          submit: plain(own.submit, 24),
          close: plain(own.close, 24),
          blocks: [
            section(`*${safe(clean(decision.question, 500))}*`),
            {
              type: "input",
              block_id: "own",
              label: plain(own.answer, 2000),
              hint: plain(own.hint, 2000),
              element: {
                type: "plain_text_input",
                action_id: "own",
                max_length: OWN_AT_MOST,
              },
            },
            {
              type: "input",
              block_id: "note",
              optional: true,
              label: plain(own.note, 2000),
              element: {
                type: "plain_text_input",
                action_id: "note",
                multiline: true,
                max_length: NOTE_AT_MOST,
              },
            },
          ],
        },
      },
      bot(teamId),
    );
  } catch (error) {
    await tellPresser(ctx, payload.response_url, await refusalSaid(ctx, error, words, link));
  }
  return true;
}

/** What a form answers its submission with: nothing, which closes it, or what to say in it. */
type OwnAnswered =
  | { readonly response_action: "clear" }
  | { readonly response_action: "errors"; readonly errors: Readonly<Record<string, string>> };

/**
 * The form of an answer in one's own words, submitted: the answer read as a line of an option's
 * length, the note as the console holds one, the decision read again, and the answer given for
 * the presser in their words, on their plate alone, which the console holds; then the message
 * asked from drawn again with their answer, in the conversation and at the moment the form kept.
 * What it cannot take is said in the form, and nothing is answered.
 */
async function submitOwn(
  ctx: PluginContext,
  payload: SubmissionPayload,
  presser: Presser | null,
  language: Language,
  teamId: string,
): Promise<OwnAnswered> {
  const words = serverWords(presser?.language ?? language);
  const said = (text: string): OwnAnswered => ({
    response_action: "errors",
    errors: { own: text },
  });
  let kept: unknown;
  try {
    kept = JSON.parse(payload.view.private_metadata ?? "");
  } catch {
    kept = null;
  }
  const metadata = ownMetadata.safeParse(kept);
  if (!metadata.success) {
    return said(words.press.failed);
  }
  if (presser === null) {
    return said(words.form.notLinked);
  }
  const values = payload.view.state.values;
  const own = ownAnswer(values.own?.own?.value ?? "", values.note?.note?.value ?? "");
  if ("refused" in own) {
    return said(words.notice.own[own.refused]);
  }
  const { d: decisionId, c: channel, t: ts } = metadata.data;
  const reader = { personId: presser.personId, teamId, language: languageOf(presser.language) };
  try {
    const kept = await shownKept(ctx, decisionId, reader, { channel, ts });
    const given = await answerOwn(ctx, decisionId, own, presser.personId);
    if (given.kind === "already") {
      return said(words.press.answered);
    }
    const answered = await answeredMessage(
      ctx,
      decisionId,
      given.decision,
      reader,
      await originOf(ctx),
      kept,
      { label: given.label },
    );
    try {
      if (answered !== null) {
        await slack(ctx, "chat.update", { channel, ts, ...answered }, bot(teamId));
      }
    } catch (error) {
      ctx.log.warn("an answered decision's message was not drawn again", {
        code: refusalCode(error),
      });
    }
  } catch (error) {
    // A form's error is plain words: the page is said by its address.
    return said(await refusalSaid(ctx, error, words, (url) => url));
  }
  return { response_action: "clear" };
}

export const slackEndpoint = defineEndpoint({
  auth: "webhook",
  methods: ["POST"],
  headers: ["x-slack-signature", "x-slack-request-timestamp"],
  async run(ctx, request) {
    if (!(await verifiedFromSlack(ctx, request.headers, request.body))) {
      return { status: 401, headers: JSON_TYPE, body: { error: "invalid_signature" } };
    }
    const raw = new URLSearchParams(request.body).get("payload");
    let json: unknown;
    try {
      json = raw === null ? null : JSON.parse(raw);
    } catch {
      json = null;
    }
    const kind = payloadKind.safeParse(json);
    if (!kind.success) {
      return { status: 400, headers: JSON_TYPE, body: { error: "no_payload" } };
    }
    // A press is answered in the workspace it came from, where the app is installed (ADR-0014).
    const team = teamOfPayload(json);
    const connection = await connectedTeam(ctx, team);
    if (connection === null) {
      return OK;
    }
    const teamId = connection.data.teamId;
    // Whoever the console knows no language of reads the workspace's, else the app's.
    const language = (await workspaceLanguage(ctx)) ?? (await appOf(ctx))?.data.language ?? "en";
    switch (kind.data.type) {
      case "shortcut": {
        const payload = shortcutPayload.safeParse(json);
        if (
          !payload.success ||
          payload.data.callback_id !== LEAVE_SHORTCUT ||
          teamOf(payload.data) !== teamId
        ) {
          return OK;
        }
        const presser = await presserOf(ctx, teamId, payload.data.user.id, language);
        try {
          await openLeaveForm(ctx, teamId, payload.data, presser, language);
        } catch (error) {
          ctx.log.warn("the leave form did not open", { code: refusalCode(error) });
        }
        return OK;
      }
      case "view_submission": {
        const payload = submissionPayload.safeParse(json);
        const form = payload.success ? payload.data.view.callback_id : null;
        if (
          !payload.success ||
          (form !== LEAVE_SHORTCUT && form !== CANCEL_FORM && form !== OWN_FORM) ||
          teamOf(payload.data) !== teamId
        ) {
          return OK;
        }
        const presser = await presserOf(ctx, teamId, payload.data.user.id, language);
        const answer =
          form === OWN_FORM
            ? await submitOwn(ctx, payload.data, presser, language, teamId)
            : form === CANCEL_FORM
              ? await submitCancel(ctx, payload.data, presser, language)
              : await submitLeave(ctx, payload.data, presser, language);
        return answer.response_action === "clear"
          ? OK
          : { status: 200, headers: JSON_TYPE, body: answer };
      }
      case "view_closed": {
        const payload = closedPayload.safeParse(json);
        if (
          !payload.success ||
          payload.data.view.callback_id !== CANCEL_FORM ||
          teamOf(payload.data) !== teamId
        ) {
          return OK;
        }
        const presser = await presserOf(ctx, teamId, payload.data.user.id, language);
        try {
          await redrawAfterCancel(ctx, payload.data, presser);
        } catch (error) {
          ctx.log.warn("the leave form was not drawn again", { code: refusalCode(error) });
        }
        return OK;
      }
      case "block_actions": {
        const payload = actionsPayload.safeParse(json);
        if (!payload.success || teamOf(payload.data) !== teamId) {
          return OK;
        }
        const presser = await presserOf(ctx, teamId, payload.data.user.id, language);
        if (payload.data.view?.callback_id === LEAVE_SHORTCUT) {
          try {
            await onFormPress(ctx, payload.data, presser);
          } catch (error) {
            ctx.log.warn("the leave form did not follow the press", { code: refusalCode(error) });
          }
          return OK;
        }
        const off = payload.data.actions.find((action) => action.action_id === NOTICE_OFF);
        if (off !== undefined) {
          // A message of one's own work: its kind turned off for whoever pressed, as theirs.
          const said =
            presser === null
              ? serverWords(language).form.notLinked
              : await turnOff(ctx, presser.personId, off.value ?? "", languageOf(presser.language));
          if (said !== null) {
            await tellPresser(ctx, payload.data.response_url, said);
          }
          return OK;
        }
        if (
          !(await onOwnPress(ctx, payload.data, presser, language, teamId)) &&
          !(await onOption(ctx, payload.data, presser, language, teamId))
        ) {
          await onActions(ctx, payload.data, presser, language);
        }
        return OK;
      }
      default:
        return OK;
    }
  },
});
