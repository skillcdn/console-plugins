// A decision answered from a messenger, whichever it was pressed in: read again for what the press
// names, and answered for the presser as themselves, which the console takes only where the
// decision is on their plate. What came of it is said to the caller, who says it the way the
// messenger does: the decision with the answer given, one answered already, one that has no such
// option any more, or the console's refusal, thrown.
import { type PluginContext, PluginRefusal } from "@skillcdn/console/plugin";
import { refusalCode } from "./integrations/hr/contract.js";
import { clean, paragraph } from "./slack/blocks.js";
import type { serverWords } from "./words.js";

/** A decision's id, as the console gives one. */
export const DECISION = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** An option of a decision, by the id the console numbers it with. */
export const OPTION_ID = /^[A-Za-z0-9_-]{1,40}$/;
/**
 * An answer in one's own words as the console holds one, a line of an option's length (its
 * `MAX_OPTION_LABEL_LENGTH`), and a note of an answer (its `MAX_NOTE_LENGTH`).
 */
export const OWN_AT_MOST = 120;
export const NOTE_AT_MOST = 2000;

type Decision = NonNullable<Awaited<ReturnType<PluginContext["console"]["decisions"]["get"]>>>;

/** What came of a press: the decision as it was read before the answer, and what was answered. */
export type Answered =
  | { readonly kind: "given"; readonly decision: Decision; readonly label: string }
  | { readonly kind: "already"; readonly decision: Decision }
  | { readonly kind: "no_option" };

/** A decision that waits, or the answer it has already; refused where it is gone. */
export async function readDecision(ctx: PluginContext, decisionId: string): Promise<Decision> {
  const decision = await ctx.console.decisions.get(decisionId);
  if (decision === null) {
    throw new PluginRefusal("plugin.not_found", "the decision is gone");
  }
  return decision;
}

/** Answers with an option, by the key its raiser gave it and by its label otherwise. */
export async function answerWith(
  ctx: PluginContext,
  decisionId: string,
  optionId: string,
  personId: string,
): Promise<Answered> {
  const decision = await readDecision(ctx, decisionId);
  if (decision.answer !== null) {
    return { kind: "already", decision };
  }
  const option = decision.options.find(
    (candidate) => candidate.id === optionId && candidate.own !== true,
  );
  if (option === undefined) {
    return { kind: "no_option" };
  }
  await ctx.console.decisions.answer(
    decisionId,
    option.key === undefined ? { option: option.label } : { optionKey: option.key },
    { for: personId },
  );
  return { kind: "given", decision, label: option.label };
}

/** An answer in one's own words as a form gave it: a line, and a note; or why it is none. */
export function ownAnswer(
  answer: string,
  note: string,
): { readonly own: string; readonly note: string } | { readonly refused: "empty" | "tooLong" } {
  const own = clean(answer, OWN_AT_MOST + 1);
  if (own.length === 0) {
    return { refused: "empty" };
  }
  return own.length > OWN_AT_MOST
    ? { refused: "tooLong" }
    : { own, note: paragraph(note, NOTE_AT_MOST) };
}

/** Answers in the presser's own words. */
export async function answerOwn(
  ctx: PluginContext,
  decisionId: string,
  { own, note }: { readonly own: string; readonly note: string },
  personId: string,
): Promise<Exclude<Answered, { readonly kind: "no_option" }>> {
  const decision = await readDecision(ctx, decisionId);
  if (decision.answer !== null) {
    return { kind: "already", decision };
  }
  await ctx.console.decisions.answer(
    decisionId,
    { own, ...(note.length === 0 ? {} : { note }) },
    { for: personId },
  );
  return { kind: "given", decision, label: own };
}

/** The console's address, or none where it has none to give. */
export async function originOf(ctx: PluginContext): Promise<string | null> {
  return (await ctx.console.workspace().catch(() => null))?.url ?? null;
}

/**
 * What the presser is told of an answer the console refused: answered already, not theirs to
 * answer from there with their decisions on the console, or that it did not go through.
 * `linked` writes the console's page as the messenger writes a link.
 */
export async function refusalSaid(
  ctx: PluginContext,
  error: unknown,
  words: ReturnType<typeof serverWords>,
  linked: (url: string, words: string) => string,
): Promise<string> {
  const code = refusalCode(error);
  const message = error instanceof Error ? error.message : "";
  if (code === "plugin.invalid_args" && message.includes("decision.answered")) {
    return words.press.answered;
  }
  if (code === "plugin.forbidden" || code === "plugin.not_found") {
    const origin = await originOf(ctx);
    return words.press.notYours(
      origin === null ? words.decisions : linked(`${origin}/decisions`, words.decisions),
    );
  }
  ctx.log.warn("an answer from a messenger did not go through", { code });
  return words.press.failed;
}
