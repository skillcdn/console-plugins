// Leave from Slack, answered within the request alone (ADR-0011): the shortcut opens the form with
// what HR says for the person who pressed, read as that person, and choosing another kind draws it
// again for that kind; the submission is HR's `request`, made for them, which HR records as theirs
// through the messenger. A leave's cancel button pushes a form over it, whose submission is HR's
// `cancel` for them, at once or by a decision as HR's rules say, the form below drawn again when
// the person closes the pushed one and Slack says so (`view_closed`). What is asked of HR for a
// person, and how its refusals are read, is the same from Discord (`discord/leave.ts`). Nothing anyone else reads is
// written here: HR's events bring the thread and the channels' strike-through to the hooks.
import { type PluginContext, PluginError, satisfiesRange } from "@skillcdn/console/plugin";
import { languageOf } from "../../../shared/contracts.js";
import { threads } from "../../collections.js";
import { bot, SlackError, slack } from "../../slack/api.js";
import type {
  ActionsPayload,
  ClosedPayload,
  ShortcutPayload,
  StateValues,
  SubmissionPayload,
} from "../../slack/payloads.js";
import { serverWords } from "../../words.js";
import {
  balanceReport,
  cancelOutcome,
  HR,
  HR_VERSIONS,
  hrOf,
  isAbsent,
  type LeaveKind,
  leaveKinds,
  type RequestView,
  refusalCode,
  requestOutcome,
  requestView,
  requestViews,
} from "./contract.js";
import {
  CANCEL_PRESS,
  cancellableOf,
  cancelledView,
  cancelMetadataOf,
  cancelView,
  type FormData,
  firstKind,
  leaveFormView,
  leaveInputOf,
  nameOfPerson,
  noticeView,
  offeredKinds,
  partBlockOf,
  type View,
} from "./form.js";
import { todayIn } from "./texts.js";

/** Whose leave it is, and the language they read in. */
export interface LeaveHolder {
  readonly personId: string;
  readonly language: string;
}

export interface Presser extends LeaveHolder {
  /** The workspace they pressed in, which every call about their press is made in. */
  readonly teamId: string;
}

/** Where a leave is asked for from, by the name its words say. */
export type From = "Slack" | "Discord";

export type LeaveRead =
  | { readonly ok: true; readonly data: FormData }
  | { readonly ok: false; readonly title: string; readonly said: string };

/** What the form is drawn from in Slack, or the notice that stands in its place. */
async function readForm(
  ctx: PluginContext,
  presser: Presser,
): Promise<
  { readonly ok: true; readonly data: FormData } | { readonly ok: false; readonly view: View }
> {
  const read = await readLeave(ctx, presser, "Slack");
  return read.ok ? read : { ok: false, view: noticeView(presser.language, read.title, read.said) };
}

/**
 * What a form is drawn from, read of HR for whoever pressed, as them; or what is said in its
 * place: HR out of reach, the person not enrolled for leave, no kind they may request.
 */
export async function readLeave(
  ctx: PluginContext,
  presser: LeaveHolder,
  from: From,
): Promise<LeaveRead> {
  const words = serverWords(presser.language).form;
  const unavailable: LeaveRead = {
    ok: false,
    title: words.unavailableTitle,
    said: words.unavailable(from),
  };
  const hr = await hrOf(ctx);
  if (hr === null || !satisfiesRange(hr.version, HR_VERSIONS)) {
    return unavailable;
  }
  const forPerson = hr.for(presser.personId);
  const workspace = await ctx.console.workspace();
  const today = todayIn(ctx.now(), workspace.timeZone);
  let data: FormData;
  try {
    const [types, left, mine] = await Promise.all([
      forPerson.api.types?.({}),
      forPerson.api.balance?.({}).catch(() => null),
      // One's own, ending today or later; where HR does not answer them, no list is shown.
      forPerson.api.requests?.({ from: today, limit: 200 }).catch(() => null),
    ]);
    const parsed = balanceReport.safeParse(left);
    const requests = requestViews.safeParse(mine ?? []);
    data = {
      language: presser.language,
      kinds: offeredKinds(leaveKinds.parse(types ?? [])),
      balance: parsed.success ? parsed.data : null,
      today,
      upcoming: requests.success ? cancellableOf(requests.data) : [],
      consoleUrl: workspace.url,
    };
  } catch (error) {
    ctx.log.warn("the leave form could not read HR", {
      code: error instanceof Error ? error.name : "unknown",
      absent: isAbsent(error),
    });
    return unavailable;
  }
  // HR refuses every request of someone it does not keep leave for, whatever the kind.
  if (data.balance?.leave === false) {
    return { ok: false, title: words.notEnrolledTitle, said: words.notEnrolled };
  }
  if (data.kinds.length === 0) {
    return { ok: false, title: words.unavailableTitle, said: words.noKinds };
  }
  return { ok: true, data };
}

/** Opens the form for whoever pressed, or a notice where they or HR cannot take a request. */
export async function openLeaveForm(
  ctx: PluginContext,
  teamId: string,
  payload: ShortcutPayload,
  presser: Presser | null,
  language: string,
): Promise<void> {
  const open = (view: View) =>
    slack(ctx, "views.open", { trigger_id: payload.trigger_id, view }, bot(teamId));
  if (presser === null) {
    const words = serverWords(language).form;
    await open(noticeView(language, words.notLinkedTitle, words.notLinked));
    return;
  }
  const read = await readForm(ctx, presser);
  await open(read.ok ? leaveFormView(read.data, firstKind(read.data.kinds)) : read.view);
}

/** Slack's codes for a form that changed again since, or closed: the later press draws it. */
const STALE = new Set(["hash_conflict", "not_found", "view_not_found"]);

/**
 * A press within the form: another kind chosen, which draws the form again for it, read of HR
 * afresh, Slack keeping what was filled in the fields that stay; or a leave's cancel button, which
 * pushes the form that cancels it.
 */
export async function onFormPress(
  ctx: PluginContext,
  payload: ActionsPayload,
  presser: Presser | null,
): Promise<void> {
  if (presser === null) {
    return;
  }
  const cancel = payload.actions.find((action) => action.action_id === CANCEL_PRESS);
  if (cancel?.value !== undefined) {
    await openCancel(ctx, payload, presser, cancel.value);
    return;
  }
  const view = payload.view;
  const chosen = payload.actions.find((action) => action.block_id === "kind")?.selected_option
    ?.value;
  if (view?.id === undefined || chosen === undefined) {
    return;
  }
  const read = await readForm(ctx, presser);
  try {
    await slack(
      ctx,
      "views.update",
      {
        view_id: view.id,
        ...(view.hash === undefined ? {} : { hash: view.hash }),
        view: read.ok ? leaveFormView(read.data, chosen) : read.view,
      },
      bot(presser.teamId),
    );
  } catch (error) {
    if (error instanceof SlackError && STALE.has(error.code)) {
      return;
    }
    throw error;
  }
}

const KIND = /^[a-z0-9][a-z0-9-]{0,63}$/;
const REQUEST_ID = /^[A-Za-z0-9-]{1,64}$/;

/** The kind the leave form was on when it was pressed, to draw it again the same. */
function kindOf(values: StateValues | undefined): string | undefined {
  const kind = values?.kind?.value?.selected_option?.value;
  return kind !== undefined && KIND.test(kind) ? kind : undefined;
}

/**
 * Pushes the form that cancels one leave over the leave form, within the three seconds the
 * press's trigger lasts: the leave as HR answers it to its person, what cancelling it comes to.
 */
async function openCancel(
  ctx: PluginContext,
  payload: ActionsPayload,
  presser: Presser,
  requestId: string,
): Promise<void> {
  const trigger = payload.trigger_id;
  if (trigger === undefined || !REQUEST_ID.test(requestId)) {
    return;
  }
  const push = (view: View) =>
    slack(ctx, "views.push", { trigger_id: trigger, view }, bot(presser.teamId));
  const read = await readOneLeave(ctx, presser, requestId, "Slack");
  if (!read.ok) {
    await push(noticeView(presser.language, read.title, read.said));
    return;
  }
  const { request, kinds } = read;
  const kind = kindOf(payload.view?.state.values);
  await push(
    cancelView({
      language: presser.language,
      request,
      kinds,
      metadata: { id: request.id, ...(kind === undefined ? {} : { kind }) },
    }),
  );
}

/** The kinds as HR answers them to a person, to name a leave's by; none where it does not now. */
export async function kindsFor(ctx: PluginContext, presser: LeaveHolder): Promise<LeaveKind[]> {
  const types = (await hrOf(ctx))?.for(presser.personId).api.types;
  const answer = await types?.({}).catch(() => []);
  return leaveKinds.safeParse(answer ?? []).data ?? [];
}

/** One leave as HR answers it to its person, with the kinds that name it; or why it is not there. */
export async function readOneLeave(
  ctx: PluginContext,
  presser: LeaveHolder,
  requestId: string,
  from: From,
): Promise<
  | { readonly ok: true; readonly request: RequestView; readonly kinds: readonly LeaveKind[] }
  | { readonly ok: false; readonly title: string; readonly said: string }
> {
  const words = serverWords(presser.language);
  const hr = await hrOf(ctx);
  const read = hr?.for(presser.personId).api["request-view"];
  if (hr === null || read === undefined || !satisfiesRange(hr.version, HR_VERSIONS)) {
    return { ok: false, title: words.form.unavailableTitle, said: words.form.unavailable(from) };
  }
  try {
    const [view, kinds] = await Promise.all([read({ id: requestId }), kindsFor(ctx, presser)]);
    return { ok: true, request: requestView.parse(view), kinds };
  } catch (error) {
    ctx.log.warn("a leave to cancel could not be read", { code: refusalCode(error) });
    return { ok: false, title: words.cancel.title, said: words.cancel.gone };
  }
}

/** What HR answered a call made for a person, or its refusal in words for them, with its code. */
export type HrAnswer =
  | { readonly ok: true; readonly answer: unknown }
  | { readonly ok: false; readonly code: string | null; readonly said: string };

/** Asks HR for leave, or for a cancellation, for the person: what it refuses is said as it says it. */
export async function askHr(
  ctx: PluginContext,
  presser: LeaveHolder,
  call: "request" | "cancel",
  input: Readonly<Record<string, unknown>>,
  from: From,
): Promise<HrAnswer> {
  const words = serverWords(presser.language);
  const hr = await hrOf(ctx);
  const asked = hr?.for(presser.personId).api[call];
  if (hr === null || asked === undefined || !satisfiesRange(hr.version, HR_VERSIONS)) {
    return { ok: false, code: null, said: words.form.unavailable(from) };
  }
  try {
    return { ok: true, answer: await asked(input) };
  } catch (error) {
    if (error instanceof PluginError || isOwnRefusal(error)) {
      return {
        ok: false,
        code: refusalCode(error),
        said: (error as Error).message.slice(0, 1000),
      };
    }
    ctx.log.warn("HR did not take what was asked from a messenger", {
      call,
      from,
      code: refusalCode(error),
    });
    return {
      ok: false,
      code: null,
      said: isAbsent(error)
        ? words.form.unavailable(from)
        : call === "request"
          ? words.form.failed
          : words.cancel.failed,
    };
  }
}

/**
 * What became of a cancellation HR took. An answer read otherwise than expected must not say it
 * was not cancelled.
 */
export function cancellationSaid(ctx: PluginContext, answer: unknown, language: string): string {
  const words = serverWords(language).cancel;
  const read = cancelOutcome.safeParse(answer);
  if (!read.success) {
    ctx.log.warn("HR's answer to a cancellation from a messenger was not read");
    return words.sent;
  }
  const { request, asked } = read.data.request;
  if (request.state !== "cancelling") {
    return words.done;
  }
  return asked.length === 0
    ? words.askedNobody
    : words.asked(asked.map((person) => nameOfPerson(person, language)).join(", "));
}

export type CancelAnswer =
  | { readonly response_action: "update"; readonly view: View }
  | { readonly response_action: "errors"; readonly errors: Readonly<Record<string, string>> };

/**
 * Cancels the leave for whoever submitted, as HR's `cancel` does for them: at once, or by the
 * decision HR raises, which the hooks then thread. The form says what became of it at once; the
 * leave form below is drawn again when the person closes it (`redrawAfterCancel`), since reading
 * HR again and drawing would spend the three seconds Slack gives the answer. What HR refuses is
 * said beside the reason.
 */
export async function submitCancel(
  ctx: PluginContext,
  payload: SubmissionPayload,
  presser: Presser | null,
  language: string,
): Promise<CancelAnswer> {
  if (presser === null) {
    return {
      response_action: "errors",
      errors: { reason: serverWords(language).form.notLinked },
    };
  }
  const words = serverWords(presser.language);
  const metadata = cancelMetadataOf(payload.view.private_metadata);
  const reason = (payload.view.state.values.reason?.value?.value ?? "").trim();
  if (metadata === null || [...reason].length > 2000) {
    return { response_action: "errors", errors: { reason: words.cancel.failed } };
  }
  const asked = await askHr(
    ctx,
    presser,
    "cancel",
    { id: metadata.id, ...(reason.length === 0 ? {} : { reason }) },
    "Slack",
  );
  if (!asked.ok) {
    return { response_action: "errors", errors: { reason: asked.said } };
  }
  const said = cancellationSaid(ctx, asked.answer, presser.language);
  return { response_action: "update", view: cancelledView(presser.language, said, metadata) };
}

/**
 * The leave form drawn again once the person closes what became of a cancellation and returns to
 * it: its list read afresh, on the kind it was on. Nothing where the whole stack was closed.
 */
export async function redrawAfterCancel(
  ctx: PluginContext,
  payload: ClosedPayload,
  presser: Presser | null,
): Promise<void> {
  const metadata = cancelMetadataOf(payload.view.private_metadata);
  if (presser === null || payload.is_cleared === true || metadata === null) {
    return;
  }
  await drawAgain(ctx, payload.view.root_view_id, presser, metadata.kind);
}

/** The leave form under a cancellation drawn again, its list read afresh; what fails is let be. */
async function drawAgain(
  ctx: PluginContext,
  viewId: string | null | undefined,
  presser: Presser,
  kind: string | undefined,
): Promise<void> {
  if (viewId === null || viewId === undefined) {
    return;
  }
  try {
    const read = await readForm(ctx, presser);
    if (read.ok) {
      await slack(
        ctx,
        "views.update",
        { view_id: viewId, view: leaveFormView(read.data, kind ?? firstKind(read.data.kinds)) },
        bot(presser.teamId),
      );
    }
  } catch (error) {
    ctx.log.warn("the leave form was not drawn again after a cancellation", {
      code: refusalCode(error),
    });
  }
}

export type FormAnswer =
  | { readonly response_action: "clear" }
  | { readonly response_action: "errors"; readonly errors: Readonly<Record<string, string>> };

/** Requests the leave for whoever submitted, or says on the form what stands in the way. */
export async function submitLeave(
  ctx: PluginContext,
  payload: SubmissionPayload,
  presser: Presser | null,
  language: string,
): Promise<FormAnswer> {
  if (presser === null) {
    return {
      response_action: "errors",
      errors: { kind: serverWords(language).form.notLinked },
    };
  }
  const values = payload.view.state.values;
  const read = leaveInputOf(values, presser.language);
  if (!read.ok) {
    return { response_action: "errors", errors: read.errors };
  }
  const asked = await askHr(ctx, presser, "request", { ...read.input }, "Slack");
  if (!asked.ok) {
    return {
      response_action: "errors",
      errors: { [fieldOf(asked.code, values)]: asked.said },
    };
  }
  const outcome = requestOutcome.safeParse(asked.answer);
  if (!outcome.success) {
    ctx.log.warn("HR's answer to a leave request from Slack was not read");
    return {
      response_action: "errors",
      errors: { from: serverWords(presser.language).form.failed },
    };
  }
  await rememberWorkspace(ctx, outcome.data.request.id, presser);
  return { response_action: "clear" };
}

/**
 * Keeps the workspace a request was made in, so that its thread is begun there (ADR-0014): a
 * thread with no conversation yet, which the hook on HR's event takes up. What fails here is let
 * be, the hook choosing a workspace itself; the request went through either way.
 */
async function rememberWorkspace(
  ctx: PluginContext,
  requestId: string,
  presser: Presser,
): Promise<void> {
  try {
    const found = await ctx.records(threads).list({ where: { thing: requestId }, limit: 1 });
    if (found.items.length > 0) {
      return;
    }
    await ctx.records(threads).create({
      plugin: HR,
      thing: requestId,
      personId: presser.personId,
      teamId: presser.teamId,
      channelId: null,
      members: [],
      rootTs: null,
      rootAs: "app",
      language: languageOf(presser.language),
      steps: [],
      posts: [],
      state: "open",
    });
  } catch (error) {
    ctx.log.warn("the workspace of a request was not kept", { code: refusalCode(error) });
  }
}

/** A refusal in HR's own words, `plugin.hr.<code>`, as the console carries one back. */
function isOwnRefusal(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && code.startsWith("plugin.hr.");
}

/** The field each of HR's refusals is about; any other is said beside the first day. */
const FIELD_OF: Readonly<Record<string, string>> = {
  reason_required: "reason",
  span: "to",
  unknown_type: "kind",
};

/** The field a refusal is said beside, by HR's code, where the form holds that field. */
function fieldOf(code: string | null, values: StateValues): string {
  const own = code?.startsWith("plugin.hr.") ? code.slice("plugin.hr.".length) : "";
  const field = own === "part" ? partBlockOf(values) : FIELD_OF[own];
  return field !== undefined && field in values ? field : "from";
}
