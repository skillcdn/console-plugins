// What Discord is answered when something is typed, pressed or sent at it, within the request
// alone (ADR-0011): a message its presser alone sees, the message pressed in drawn anew, or a form
// opened; and the fields of a form as they come back. The shapes are Discord's, their numbers
// named here once for `/link` and a decision's buttons (`interactions.ts`) and for leave
// (`leave.ts`).
import { type EndpointResponse, z } from "@skillcdn/console/plugin";

export const JSON_TYPE = { "content-type": "application/json" } as const;

/** Discord's kinds of answer. */
const MESSAGE = 4;
const REDRAWN = 7;
const OPEN_FORM = 9;
/** A message its presser alone sees. */
const EPHEMERAL = 64;
/** What Discord takes of a message's own text, and of a card's. */
const TEXT_AT_MOST = 2000;
const CARD_AT_MOST = 4096;

/** Discord's kinds of what a message or a form holds. */
const ROW = 1;
const BUTTON = 2;
const SELECT = 3;
const TEXT_INPUT = 4;
const TEXT = 10;
const LABEL = 18;
/** Discord's looks of a button; the last opens an address. */
const LOOKS = { primary: 1, secondary: 2 } as const;
const LINK = 5;
/** A field of one line, or of several. */
const LINES = { one: 1, many: 2 } as const;

/** What a message is answered with: its words, a card under them, and its buttons in rows. */
export interface Answer {
  readonly content: string;
  /** What someone wrote, said back: a card holds twice what a message's own words do. */
  readonly card?: string;
  readonly components?: readonly unknown[];
}

const answered = (type: number, data: unknown): EndpointResponse => ({
  status: 200,
  headers: JSON_TYPE,
  body: { type, data },
});

/**
 * Words within Discord's bound, cut at the end of a line, so that no mark is left half written,
 * unless that would leave out most of them.
 */
function within(content: string): string {
  if (content.length <= TEXT_AT_MOST) {
    return content;
  }
  const cut = content.slice(0, TEXT_AT_MOST - 2);
  const line = cut.lastIndexOf("\n");
  return `${line > TEXT_AT_MOST / 2 ? cut.slice(0, line) : cut}\n…`;
}

/** Says something to whoever typed or pressed, alone, and rings nobody named in it. */
export const reply = (answer: string | Answer): EndpointResponse => {
  const { content, card, components }: Answer =
    typeof answer === "string" ? { content: answer } : answer;
  return answered(MESSAGE, {
    content: within(content),
    flags: EPHEMERAL,
    allowed_mentions: { parse: [] },
    ...(card === undefined ? {} : { embeds: [{ description: card.slice(0, CARD_AT_MOST) }] }),
    ...(components === undefined ? {} : { components }),
  });
};

/** Draws the message pressed in anew, as a message's whole body has it. */
export const redraw = (data: unknown): EndpointResponse => answered(REDRAWN, data);

/** Draws a message of the plugin's own words anew, with no card, its buttons these or none. */
export const redrawAs = (answer: Answer): EndpointResponse =>
  redraw({
    content: within(answer.content),
    embeds: [],
    components: answer.components ?? [],
    allowed_mentions: { parse: [] },
  });

/** Opens a form: five of its parts at the most, a text among them. */
export const openForm = (
  customId: string,
  title: string,
  components: readonly unknown[],
): EndpointResponse =>
  answered(OPEN_FORM, { custom_id: customId, title: title.slice(0, 45), components });

/** What a button carries back is a hundred characters at the most. */
export const CUSTOM_ID_AT_MOST = 100;

export const button = (
  customId: string,
  label: string,
  look: keyof typeof LOOKS = "secondary",
): unknown => ({
  type: BUTTON,
  style: LOOKS[look],
  custom_id: customId,
  label: label.slice(0, 80),
});

export const linkButton = (url: string, label: string): unknown => ({
  type: BUTTON,
  style: LINK,
  url,
  label: label.slice(0, 80),
});

/** Buttons in rows of five, as Discord takes them. */
export function rowsOf(buttons: readonly unknown[]): unknown[] {
  const rows: unknown[] = [];
  for (let from = 0; from < buttons.length; from += 5) {
    rows.push({ type: ROW, components: buttons.slice(from, from + 5) });
  }
  return rows;
}

/** Words in a form, in the marks Discord reads. */
export const text = (content: string): unknown => ({ type: TEXT, content });

const labelled = (label: string, hint: string | null, component: unknown): unknown => ({
  type: LABEL,
  label: label.slice(0, 45),
  ...(hint === null ? {} : { description: hint.slice(0, 100) }),
  component,
});

/** A field one writes in. */
export const textField = (
  id: string,
  label: string,
  more: {
    readonly lines: keyof typeof LINES;
    readonly atMost: number;
    readonly required: boolean;
    readonly hint?: string;
    readonly value?: string;
  },
): unknown =>
  labelled(label, more.hint ?? null, {
    type: TEXT_INPUT,
    custom_id: id,
    style: LINES[more.lines],
    ...(more.required ? { min_length: 1 } : {}),
    max_length: more.atMost,
    required: more.required,
    ...(more.value === undefined ? {} : { value: more.value }),
  });

/** A field one chooses one of a few in, or none. */
export const choiceField = (
  id: string,
  label: string,
  more: {
    readonly hint: string;
    readonly none: string;
    readonly options: readonly { readonly value: string; readonly label: string }[];
    readonly value?: string;
  },
): unknown =>
  labelled(label, more.hint, {
    type: SELECT,
    custom_id: id,
    placeholder: more.none.slice(0, 150),
    required: false,
    min_values: 0,
    max_values: 1,
    options: more.options.map((option) => ({
      value: option.value,
      label: option.label.slice(0, 100),
      ...(option.value === more.value ? { default: true } : {}),
    })),
  });

/** A field of a form as it is sent, in its label: what was written, or what was chosen. */
const sentField = z.object({
  component: z.object({
    custom_id: z.string().max(CUSTOM_ID_AT_MOST),
    value: z.string().max(4000).optional(),
    values: z.array(z.string().max(100)).max(25).optional(),
  }),
});

/** What a form was sent with, by its fields' ids; a field left empty is none. */
export function valuesOf(components: readonly unknown[] | undefined): Map<string, string> {
  return new Map(
    (components ?? []).flatMap((one): [string, string][] => {
      const read = sentField.safeParse(one);
      const value = read.success
        ? (read.data.component.value ?? read.data.component.values?.[0] ?? "")
        : "";
      return read.success && value.length > 0 ? [[read.data.component.custom_id, value]] : [];
    }),
  );
}
