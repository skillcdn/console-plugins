// What the messenger knows of HR, and nothing more: the versions of HR it was written against,
// the role it asks there, and the shapes of what HR's api answers, as HR's README ("The
// contract") writes them, read with a schema at the edge since they come from another plugin.
// The thread reads a request as the plugin itself, with the role granted to it; the form reads
// and requests for the person who pressed, as that person.
import {
  isPluginRefusal,
  type OtherPlugin,
  type PluginContext,
  satisfiesRange,
  z,
} from "@skillcdn/console/plugin";
import type { HrState } from "../../../shared/contracts.js";

export const HR = "hr";
/**
 * The versions of HR whose contract this module reads (ADR-0010): 0.12.0, the first built for
 * console 0.9 as this plugin is, and every one after it. A floor alone: HR's contract only grows
 * while HR is built for the same line of the console, so a later HR answers all this module reads,
 * and what it adds is left unread. A console of the 0.9 line refuses a plugin built for the line
 * before it, so no HR before 0.12.0 runs beside this module.
 */
export const HR_VERSIONS = ">=0.12.0";
/** The role the messenger asks of HR, to read a request whole for its thread. */
export const HR_ROLE = "hr";
export const HR_CAPABILITY = `plugins:${HR}`;
/** HR's page of one's own leave on the console, where every request is. */
export const MY_LEAVE = "/plugins/hr/leave";

/** What can become of a leave one asked for, as whoever asked is told of it. */
export const LEAVE_OUTCOMES = [
  "advanced",
  "approved",
  "rejected",
  "returned",
  "cancelled",
  "kept",
] as const;
export type LeaveOutcome = (typeof LEAVE_OUTCOMES)[number];

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const personBrief = z.object({
  id: z.string().min(1).max(64),
  login: z.string().max(320),
  name: z.string().max(200).nullable(),
  /** Said of a member the console erased, whose `login` is then a stand-in in no language. */
  erased: z.boolean().optional(),
});
export type HrPerson = z.infer<typeof personBrief>;

export const PARTS = ["none", "am", "pm", "q1", "q2", "q3", "q4"] as const;
export type Part = (typeof PARTS)[number];
export type Unit = "day" | "half" | "quarter";

/** The parts of a day a kind offers beside the whole day, as HR's `partsOf` has them. */
export function partsOfUnit(unit: Unit): readonly Part[] {
  if (unit === "day") {
    return [];
  }
  return unit === "half" ? ["am", "pm"] : ["am", "pm", "q1", "q2", "q3", "q4"];
}

export const requestView = z.object({
  id: z.string().min(1).max(64),
  person: personBrief,
  request: z.object({
    type: z.string().max(64),
    from: day,
    to: day,
    part: z.enum(PARTS),
    days: z.number(),
    reason: z.string().max(8000),
    state: z.enum(["requested", "approved", "rejected", "returned", "cancelling", "cancelled"]),
    late: z.boolean(),
    note: z.string().max(8000).nullable(),
    decisionId: z.string().max(64).nullable(),
    cancelDecisionId: z.string().max(64).nullable(),
  }),
  /** Whether the person's colleagues may read the kind; where HR does not say, no. */
  typeShown: z.boolean().optional(),
  /**
   * Whether HR's calendar shows the leave to everyone; where HR does not say, no: a channel is
   * told only where it does (ADR-0026).
   */
  shownToAll: z.boolean().optional(),
  recordedBy: personBrief.nullable(),
  decidedBy: personBrief.nullable(),
  /** Who cancelled it at once; nobody where a decision did, or where HR does not say. */
  cancelledBy: personBrief.nullable().optional(),
  line: z
    .array(
      z.object({
        deciders: z.array(personBrief).max(500),
        approvedBy: z.array(personBrief).max(500),
        state: z.enum(["done", "waiting", "ahead"]),
      }),
    )
    .max(50),
  asked: z.array(personBrief).max(500),
  /** Whether the reader may cancel it now, with what that comes to and whom it asks. */
  cancellable: z.boolean().optional(),
  cancellation: z.enum(["now", "decision"]).nullable().optional(),
  cancelDeciders: z.array(personBrief).max(500).optional(),
});
export type RequestView = z.infer<typeof requestView>;

/** What `requests` answers: requests as `request-view` answers each. */
export const requestViews = z.array(requestView).max(200);

/** What `cancel` answers: the request as it stands after, and the decision it waits for. */
export const cancelOutcome = z.object({
  request: requestView,
  waiting: z.string().max(64).nullable().optional(),
});

/** Whether a request of a kind asks for a reason: `hidden` keeps none. */
export const REASON_RULES = ["optional", "required", "hidden"] as const;
export type ReasonRule = (typeof REASON_RULES)[number];

const leaveKind = z.object({
  key: z.string().min(1).max(64),
  name: z.record(z.string(), z.string().max(200)),
  unit: z.enum(["day", "half", "quarter"]),
  order: z.number().optional(),
  reason: z.enum(REASON_RULES).optional(),
  /** Whether it may be requested; HR answers a person the enabled kinds alone. */
  enabled: z.boolean().optional(),
  /** Its rules in a sentence of the caller's language. */
  summary: z.string().max(4000).optional(),
});
export const leaveKinds = z.array(leaveKind).max(200);
export type LeaveKind = z.infer<typeof leaveKind>;

export const balanceReport = z.object({
  leave: z.boolean(),
  types: z
    .array(
      z.object({
        type: z.string().max(64),
        name: z.record(z.string(), z.string().max(200)),
        balance: z.enum(["annual", "own", "none"]),
        available: z.number(),
      }),
    )
    .max(200),
});
export type BalanceReport = z.infer<typeof balanceReport>;

/** What `request` answers: the request as `request-view` answers it, and what waits. */
export const requestOutcome = z.object({ request: z.object({ id: z.string().min(1).max(64) }) });

/** HR as this plugin reaches it, or none where its api is not turned on or HR is not there. */
export async function hrOf(ctx: PluginContext): Promise<OtherPlugin | null> {
  if (!ctx.plugin.capabilities.includes(HR_CAPABILITY)) {
    return null;
  }
  try {
    return await ctx.plugins.get(HR);
  } catch {
    return null;
  }
}

/** The console's code of a refusal, or none for anything else. */
export function refusalCode(error: unknown): string | null {
  if (isPluginRefusal(error)) {
    return error.code;
  }
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = (error as { code: unknown }).code;
    return typeof code === "string" ? code : null;
  }
  return null;
}

/**
 * The refusals that say the plugin called is not there to answer: off, waiting for consent to its
 * new version, gone or failing.
 */
const ABSENT = new Set([
  "plugin.disabled",
  "plugin.needs_consent",
  "plugin.not_found",
  "plugin.unavailable",
]);

export function isAbsent(error: unknown): boolean {
  const code = refusalCode(error);
  return code !== null && ABSENT.has(code);
}

/**
 * How HR stands: reachable in a version this module reads, off, or out of reach. `offers` is
 * whether it has a kind of leave to ask for: yes while it is on, unless it answers the plugin that
 * it has none, or none enabled.
 */
export async function hrState(ctx: PluginContext): Promise<{
  readonly state: HrState;
  readonly version: string | null;
  readonly offers: boolean;
}> {
  if (!ctx.plugin.capabilities.includes(HR_CAPABILITY)) {
    return { state: "no_capability", version: null, offers: false };
  }
  const hr = await hrOf(ctx);
  if (hr === null) {
    return { state: "off", version: null, offers: false };
  }
  if (!satisfiesRange(hr.version, HR_VERSIONS)) {
    return { state: "outside", version: hr.version, offers: false };
  }
  try {
    // Read as the plugin itself, which HR answers the disabled kinds too where it holds HR's role.
    const kinds = leaveKinds.safeParse(await hr.api.types?.({}));
    const offers = !kinds.success || kinds.data.some((kind) => kind.enabled !== false);
    return { state: "on", version: hr.version, offers };
  } catch (error) {
    if (isAbsent(error)) {
      return { state: "off", version: hr.version, offers: false };
    }
    // HR is there and does not answer the plugin: whoever asks is answered for themselves.
    return { state: "on", version: hr.version, offers: true };
  }
}

/** Whether the role the messenger asks of HR was granted to it. */
export function hrGranted(ctx: PluginContext): boolean {
  return ctx.plugin.grants.some((grant) => grant.plugin === HR && grant.role === HR_ROLE);
}

/** One request whole, read by the plugin as itself with the role granted to it. */
export async function readRequest(hr: OtherPlugin, id: string): Promise<RequestView> {
  const call = hr.api["request-view"];
  if (call === undefined) {
    throw new Error("hr answers no request-view");
  }
  return requestView.parse(await call({ id }));
}

/** The kinds of leave, for names: read as whoever the plugin is called for. */
export async function readKinds(hr: OtherPlugin): Promise<LeaveKind[]> {
  const call = hr.api.types;
  if (call === undefined) {
    return [];
  }
  return leaveKinds.parse(await call({}));
}

/** A name for people by language, English where the language has none, the key at the last. */
export function nameIn(
  names: Readonly<Record<string, string>>,
  language: string,
  key: string,
): string {
  return names[language] ?? names[language.split("-")[0] ?? language] ?? names.en ?? key;
}
