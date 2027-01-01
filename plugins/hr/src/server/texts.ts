// The characters of what HR takes and of what it writes on the board. The console holds a text of a
// command to the characters it takes, but not one hidden from the event (`secret`), which it takes
// as it is: a reason, a note, a draft. HR holds those to the same rule here, before anything is
// written, so that nobody reads words with something in them that does not show, and so that the
// decision a request raises is not refused later for what its reason held. A decision's question
// and a task's title are lines, which take less than the texts they are made of: a kind of leave
// or a person may be named with a tab or an emoji joined from several. What HR writes on the board
// is made to fit there, since whoever requests leave cannot mend a name.
import { type ArgDescription, arg, argsFault, PluginError } from "@skillcdn/console/plugin";
import { type HiddenField, serverWords } from "./words.js";

/** Any length: the console bounded the text before the call, and the bound is not asked again. */
const AT_MOST = Number.MAX_SAFE_INTEGER;

/** A text as the console checks an argument that is not hidden: with its lines, its tabs and its joined emoji. */
const AS_TEXT: ArgDescription = arg.markdown({ max: AT_MOST });

/** The first character of a text that the console takes in no text, and its place, or nothing. */
function refusedIn(field: string, value: string) {
  return argsFault({ [field]: AS_TEXT }, { [field]: value })?.character;
}

/**
 * Refuses a call one of whose hidden texts holds a character the console takes in no text, in the
 * caller's words, naming the text, the character and its place, and with them as `data.character`
 * in the shape the console refuses an argument with. A text left out is passed over.
 */
export function refuseHidden(
  language: string,
  texts: Readonly<Partial<Record<HiddenField, string | undefined>>>,
): void {
  for (const [field, value] of Object.entries(texts)) {
    if (value === undefined) {
      continue;
    }
    const character = refusedIn(field, value);
    if (character !== undefined) {
      const words = serverWords(language);
      throw new PluginError(
        "hidden_character",
        words.refused.hiddenCharacter(
          words.hiddenFields[field as HiddenField],
          character.codePoint,
          character.line,
          character.at,
          value.includes("\n"),
        ),
        { character: { ...character, field } },
      );
    }
  }
}

/** How many different characters are taken out of a text before it is left as it is. */
const ROUNDS = 32;

/**
 * A text as the board takes one, from words written before the console held them to its rule or
 * read from elsewhere: every character the console refuses is taken out, each kind of them
 * wherever it stands, and half a character is made the mark for one that cannot be shown. What is
 * refused still after that is left for the console to refuse, which says why.
 */
export function asText(value: string): string {
  let text = value.toWellFormed();
  for (let round = 0; round < ROUNDS; round += 1) {
    const character = refusedIn("text", text);
    if (character === undefined) {
      return text;
    }
    const codePoint = Number.parseInt(character.codePoint.slice(2), 16);
    const taken = text.replaceAll(String.fromCodePoint(codePoint), "");
    if (taken === text) {
      return text;
    }
    text = taken;
  }
  return text;
}

/** A joiner between two emoji, which a text takes and a line does not: the skin tones and the selector of a picture may stand before it. */
const EMOJI_JOINER =
  /(?<=\p{Extended_Pictographic}|\u{FE0F}|[\u{1F3FB}-\u{1F3FF}])\u200D(?=\p{Extended_Pictographic})/gu;

/**
 * A line as the board takes one, a decision's question or a task's title, from the names it is
 * made of: a tab or a line break is a space, an emoji joined from several stands as its parts, and
 * the rest is held as a text is. Taking a character out may bring a joiner between two emoji that
 * stood apart, so it is done again until nothing changes.
 */
export function asLine(value: string): string {
  let line = value.replace(/[\t\r\n]+/g, " ");
  for (let round = 0; round < ROUNDS; round += 1) {
    const taken = asText(line.replace(EMOJI_JOINER, ""));
    if (taken === line) {
      break;
    }
    line = taken;
  }
  return line;
}
