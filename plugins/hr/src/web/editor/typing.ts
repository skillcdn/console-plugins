// What typing does in the editor beyond the letters: the Markdown a writer already knows, at the
// start of a line, turns into what it says, and Backspace right after takes it back; and there is
// always a paragraph to type in after whatever is last.
import { inputRules, textblockTypeInputRule, wrappingInputRule } from "prosemirror-inputrules";
import { Plugin } from "prosemirror-state";
import { schema } from "./schema.js";

export const inputRulesOfText = inputRules({
  rules: [
    wrappingInputRule(/^\s*[-+*]\s$/, schema.nodes.bullet_list),
    wrappingInputRule(/^(\d+)\.\s$/, schema.nodes.ordered_list, (match) => ({
      start: Number(match[1]),
    })),
    wrappingInputRule(/^\s*>\s$/, schema.nodes.blockquote),
    textblockTypeInputRule(/^##\s$/, schema.nodes.heading, { level: 2 }),
    textblockTypeInputRule(/^###\s$/, schema.nodes.heading, { level: 3 }),
  ],
});

/**
 * Somewhere to type after whatever is last. Not in the step an input rule took, though: a change
 * added to that step ends what Backspace takes back (`undoInputRule`), so that on the last line
 * Backspace lifted a list just made out of itself where it should have given back the `- ` typed.
 * The next step adds the paragraph, whatever it is.
 */
export const trailingParagraph = new Plugin({
  appendTransaction(transactions, _before, state) {
    if (transactions.some((one) => one.getMeta(inputRulesOfText) !== undefined)) {
      return null;
    }
    return state.doc.lastChild?.type === schema.nodes.paragraph
      ? null
      : state.tr
          .insert(state.doc.content.size, schema.nodes.paragraph.create())
          .setMeta("addToHistory", false);
  },
});
