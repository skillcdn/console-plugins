// Leave from Discord, for whoever linked their account there: what the server's command answers
// them alone, what they have left, their upcoming leave with a button that cancels each, and a
// button for each kind they may request; the form a button opens, and what it is sent with, which
// is HR's `request` or `cancel` made for them, as from Slack (`integrations/hr/requests.ts`). A
// form at Discord holds five parts and no calendar, so a kind is chosen before the form is opened
// and a day is written, in any of the ways people write one with its year first. What HR refuses
// is said to them alone, with what they wrote, and a button that opens the form filled again. It
// all happens within the request, seen by nobody else (ADR-0011): whoever decides, the channels
// and the person are told of it by HR's events.
import { type EndpointResponse, type PluginContext, z } from "@skillcdn/console/plugin";
import {
  type LeaveKind,
  MY_LEAVE,
  nameIn,
  PARTS,
  type Part,
  partsOfUnit,
  type RequestView,
  requestView,
} from "../integrations/hr/contract.js";
import {
  cancellingOf,
  type FormData,
  kindName,
  leaveInputFrom,
  leaveLine,
  leftOf,
  nameOfPerson,
  UPCOMING_AT_MOST,
} from "../integrations/hr/form.js";
import {
  askHr,
  cancellationSaid,
  kindsFor,
  type LeaveHolder,
  readLeave,
  readOneLeave,
} from "../integrations/hr/requests.js";
import { spanOf } from "../integrations/hr/texts.js";
import { clean, safe } from "../slack/blocks.js";
import { serverWords } from "../words.js";
import { codeOf } from "./api.js";
import { wordsOf } from "./message.js";
import {
  type Answer,
  button,
  CUSTOM_ID_AT_MOST,
  choiceField,
  linkButton,
  openForm,
  redrawAs,
  reply,
  rowsOf,
  text,
  textField,
  valuesOf,
} from "./respond.js";
import { discordWords } from "./words.js";

/** What a button or a form of leave carries first: what it does, a word of its own each. */
const SEE = "leave-see";
const ASK = "leave-ask";
const SEND = "leave-send";
const CANCEL = "leave-cancel";
const DROP = "leave-drop";

/** Whether what was pressed or sent is leave's: a decision's carries another word. */
export const isLeave = (customId: string | undefined): boolean =>
  customId?.startsWith("leave-") === true;

const KIND = /^[a-z0-9][a-z0-9-]{0,63}$/;
const REQUEST_ID = /^[A-Za-z0-9-]{1,64}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** Three rows of five: with one for cancelling and one for the console, all a message holds. */
const KINDS_AT_MOST = 15;
/** What HR takes of a reason. */
const REASON_AT_MOST = 2000;
const NONE = "-";

const markup = (words: string): string => wordsOf(safe(words));

/** The way to one's own leave on the console, where the deployment names its address. */
const consoleButtons = (url: string | null, language: string): unknown[] =>
  url === null ? [] : [linkButton(`${url}${MY_LEAVE}`, discordWords(language).leave.seeOnConsole)];

/** What the command answers, and what the form's message is drawn as again: one's leave, whole. */
async function leaveOf(ctx: PluginContext, holder: LeaveHolder): Promise<Answer> {
  const read = await readLeave(ctx, holder, "Discord");
  if (!read.ok) {
    const { url } = await ctx.console.workspace();
    return {
      content: `**${markup(read.title)}**\n${markup(read.said)}`,
      components: rowsOf(consoleButtons(url, holder.language)),
    };
  }
  const { data } = read;
  return { content: linesOf(data).join("\n"), components: buttonsOf(data) };
}

const countIn = (language: string, count: number): string =>
  new Intl.NumberFormat(language).format(count);

function linesOf(data: FormData): string[] {
  const { form, cancel } = serverWords(data.language);
  const words = discordWords(data.language).leave;
  const left = leftOf(data);
  const lines = [`**${markup(form.title)}**`, ...(left === null ? [] : [wordsOf(left)])];
  if (data.upcoming.length > 0) {
    lines.push("", `**${markup(cancel.upcoming)}**`);
    for (const request of data.upcoming.slice(0, UPCOMING_AT_MOST)) {
      lines.push(`- ${wordsOf(leaveLine(request, data.kinds, data.language))}`);
    }
    const rest = data.upcoming.length - UPCOMING_AT_MOST;
    if (rest > 0) {
      lines.push(`-# ${markup(cancel.more(countIn(data.language, rest), null))}`);
    }
  }
  lines.push("", markup(words.choose));
  const others = data.kinds.length - KINDS_AT_MOST;
  if (others > 0) {
    lines.push(`-# ${markup(words.moreKinds(countIn(data.language, others)))}`);
  }
  return lines;
}

const spanIn = ({ request }: RequestView, language: string): string =>
  spanOf(request.from, request.to, request.part, language);

function buttonsOf(data: FormData): unknown[] {
  const words = discordWords(data.language).leave;
  return [
    ...rowsOf(
      data.kinds
        .slice(0, KINDS_AT_MOST)
        .map((kind) =>
          button(
            `${ASK} ${kind.key}`,
            clean(nameIn(kind.name, data.language, kind.key), 80),
            "primary",
          ),
        ),
    ),
    ...rowsOf(
      data.upcoming
        .slice(0, UPCOMING_AT_MOST)
        .map((request) =>
          button(
            `${CANCEL} ${request.id}`,
            words.cancelOf(
              `${clean(kindName(request, data.kinds, data.language), 30)} ${spanIn(request, data.language)}`,
            ),
          ),
        ),
    ),
    ...rowsOf(consoleButtons(data.consoleUrl, data.language)),
  ];
}

/** The command: one's own leave, to whoever typed it alone. */
export async function onLeaveCommand(
  ctx: PluginContext,
  holder: LeaveHolder,
): Promise<EndpointResponse> {
  return reply(await leaveOf(ctx, holder));
}

/** What was filled before HR refused it, for the form to be filled with again. */
interface Before {
  readonly from?: string;
  readonly to?: string;
  readonly part?: Part;
}

/** The form for one kind: its rules, the days, a part of a day and a reason as the kind takes them. */
function formOf(
  holder: LeaveHolder,
  kind: LeaveKind,
  today: string,
  before: Before,
): EndpointResponse {
  const { form, parts: partNames } = serverWords(holder.language);
  const words = discordWords(holder.language).leave;
  const summary = clean(kind.summary ?? "", 1000);
  const parts = partsOfUnit(kind.unit);
  const rule = kind.reason ?? "optional";
  return openForm(`${SEND} ${kind.key}`, clean(nameIn(kind.name, holder.language, kind.key), 45), [
    ...(summary.length === 0 ? [] : [text(markup(summary))]),
    textField("from", form.from, {
      lines: "one",
      atMost: 20,
      required: true,
      hint: words.dayHint(today),
      value: before.from ?? today,
    }),
    textField("to", form.to, {
      lines: "one",
      atMost: 20,
      required: false,
      hint: form.toHint,
      ...(before.to === undefined ? {} : { value: before.to }),
    }),
    ...(parts.length === 0
      ? []
      : [
          choiceField("part", kind.unit === "half" ? form.partHalf : form.partQuarter, {
            hint: form.partHint,
            none: words.wholeDay,
            options: parts.map((part) => ({ value: part, label: partNames[part] })),
            ...(before.part === undefined ? {} : { value: before.part }),
          }),
        ]),
    ...(rule === "hidden"
      ? []
      : [
          textField("reason", form.reason, {
            lines: "many",
            atMost: REASON_AT_MOST,
            required: rule === "required",
            ...(rule === "required" ? { hint: form.reasonRequired } : {}),
          }),
        ]),
  ]);
}

/** A day as HR takes it, read from the ways people write one, the year first; none for no day. */
export function dayOf(written: string): string | null {
  const parts =
    /^(\d{4})(\d{2})(\d{2})$/.exec(written.trim()) ??
    /^(\d{4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})\s*[.일]?$/.exec(written.trim());
  if (parts === null) {
    return null;
  }
  const [, year = "", month = "", day = ""] = parts;
  const read = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  // A day no calendar has is read as another: the thirtieth of February is no day.
  const at = new Date(`${read}T12:00:00Z`);
  return !Number.isNaN(at.getTime()) && at.toISOString().slice(0, 10) === read ? read : null;
}

/** A kind's button: its form, read of HR afresh, filled as before where HR refused what was sent. */
async function onAsk(
  ctx: PluginContext,
  holder: LeaveHolder,
  key: string,
  [from = NONE, to = NONE, part = NONE]: readonly string[],
): Promise<EndpointResponse> {
  const read = await readLeave(ctx, holder, "Discord");
  if (!read.ok) {
    return reply(markup(read.said));
  }
  const kind = read.data.kinds.find((one) => one.key === key);
  if (kind === undefined) {
    return reply(markup(discordWords(holder.language).leave.kindGone));
  }
  const known = PARTS.find((one) => one === part && partsOfUnit(kind.unit).includes(one));
  return formOf(holder, kind, read.data.today, {
    ...(DAY.test(from) ? { from } : {}),
    ...(DAY.test(to) ? { to } : {}),
    ...(known === undefined ? {} : { part: known }),
  });
}

/** What HR's `request` answers, read for what is said of it: how the leave stands, and who decides. */
const requested = z.object({ request: requestView });

/** The message the form was opened from, once HR took what was sent: what became of it. */
async function doneWith(
  ctx: PluginContext,
  holder: LeaveHolder,
  lines: readonly string[],
): Promise<EndpointResponse> {
  // HR took it already: an address the console does not say now is a button less, and no failure.
  const url = await ctx.console.workspace().then(
    (workspace) => workspace.url,
    () => null,
  );
  return redrawAs({
    content: lines.join("\n"),
    components: rowsOf([
      button(SEE, discordWords(holder.language).leave.again),
      ...consoleButtons(url, holder.language),
    ]),
  });
}

/** A form of a kind, sent: requested for them, or said why not, with what they wrote kept by it. */
async function onSend(
  ctx: PluginContext,
  holder: LeaveHolder,
  key: string,
  values: ReadonlyMap<string, string>,
): Promise<EndpointResponse> {
  const words = discordWords(holder.language).leave;
  const written = { from: values.get("from") ?? "", to: values.get("to")?.trim() ?? "" };
  const from = dayOf(written.from);
  const to = written.to.length === 0 ? null : dayOf(written.to);
  const part = values.get("part") ?? null;
  const reason = (values.get("reason") ?? "").trim();
  const refused = (said: string): EndpointResponse => {
    const again = [ASK, key, from ?? NONE, to ?? NONE, part ?? NONE].join(" ");
    return reply({
      content: [markup(said), ...(reason.length === 0 ? [] : [`-# ${markup(words.wrote)}`])].join(
        "\n",
      ),
      // A button carries no more than a few words back: a reason is theirs to copy.
      ...(reason.length === 0 ? {} : { card: reason.split("\n").map(markup).join("\n") }),
      components: rowsOf([
        button(again.length <= CUSTOM_ID_AT_MOST ? again : `${ASK} ${key}`, words.retry, "primary"),
      ]),
    });
  };
  const wrong = from === null ? written.from : to === null && written.to !== "" ? written.to : null;
  if (from === null || wrong !== null) {
    // A day to write one like, of any clock: HR's own today is with the form.
    const example = ctx.now().toISOString().slice(0, 10);
    const said = clean(wrong ?? "", 20);
    // Where nothing but space was written there is nothing to say is no day: how to write one.
    return refused(said.length === 0 ? words.dayHint(example) : words.noDay(said, example));
  }
  const read = leaveInputFrom({ kind: key, from, to, part, reason }, holder.language);
  if (!read.ok) {
    return refused(Object.values(read.errors)[0] ?? serverWords(holder.language).form.failed);
  }
  const asked = await askHr(ctx, holder, "request", { ...read.input }, "Discord");
  if (!asked.ok) {
    return refused(asked.said);
  }
  // HR took it, whatever is read of its answer: what is not read is not said, and nothing refused.
  const outcome = requested.safeParse(asked.answer);
  if (!outcome.success) {
    return doneWith(ctx, holder, [markup(words.requested(null))]);
  }
  const { request } = outcome.data;
  const kinds = await kindsFor(ctx, holder);
  const deciders = request.asked.map((person) => nameOfPerson(person, holder.language)).join(", ");
  return doneWith(ctx, holder, [
    markup(
      request.request.state === "approved"
        ? words.approved
        : words.requested(deciders.length === 0 ? null : deciders),
    ),
    wordsOf(leaveLine(request, kinds, holder.language)),
  ]);
}

/** A leave's cancel button: the form that cancels it, with what that comes to by HR's rules. */
async function onCancel(
  ctx: PluginContext,
  holder: LeaveHolder,
  requestId: string,
): Promise<EndpointResponse> {
  const read = await readOneLeave(ctx, holder, requestId, "Discord");
  if (!read.ok) {
    return reply(markup(read.said));
  }
  const line = wordsOf(leaveLine(read.request, read.kinds, holder.language));
  const cancelling = cancellingOf(read.request, holder.language);
  if (!cancelling.may) {
    return reply(`${line}\n${markup(cancelling.said)}`);
  }
  const { cancel, form } = serverWords(holder.language);
  return openForm(`${DROP} ${requestId}`, cancel.title, [
    text(cancelling.said.length === 0 ? line : `${line}\n${markup(cancelling.said)}`),
    textField("reason", form.reason, { lines: "many", atMost: REASON_AT_MOST, required: false }),
  ]);
}

/** The form of a cancellation, sent: cancelled for them at once or by a decision, or said why not. */
async function onDrop(
  ctx: PluginContext,
  holder: LeaveHolder,
  requestId: string,
  values: ReadonlyMap<string, string>,
): Promise<EndpointResponse> {
  const reason = (values.get("reason") ?? "").trim();
  const asked = await askHr(
    ctx,
    holder,
    "cancel",
    { id: requestId, ...(reason.length === 0 ? {} : { reason }) },
    "Discord",
  );
  return asked.ok
    ? doneWith(ctx, holder, [markup(cancellationSaid(ctx, asked.answer, holder.language))])
    : reply(markup(asked.said));
}

/** What is pressed or sent of leave: none where what it carries is nothing of leave's. */
export async function onLeave(
  ctx: PluginContext,
  holder: LeaveHolder,
  customId: string,
  sent: readonly unknown[] | undefined,
): Promise<EndpointResponse | null> {
  const [action = "", value = "", ...rest] = customId.split(" ");
  try {
    if (action === SEE && value === "") {
      return redrawAs(await leaveOf(ctx, holder));
    }
    if (action === ASK && KIND.test(value) && rest.length <= 3) {
      return await onAsk(ctx, holder, value, rest);
    }
    if (action === SEND && KIND.test(value) && rest.length === 0) {
      return await onSend(ctx, holder, value, valuesOf(sent));
    }
    if (action === CANCEL && REQUEST_ID.test(value) && rest.length === 0) {
      return await onCancel(ctx, holder, value);
    }
    if (action === DROP && REQUEST_ID.test(value) && rest.length === 0) {
      return await onDrop(ctx, holder, value, valuesOf(sent));
    }
    return null;
  } catch (error) {
    ctx.log.warn("leave asked for at Discord was not answered", { action, code: codeOf(error) });
    return reply(discordWords(holder.language).press.failed);
  }
}
