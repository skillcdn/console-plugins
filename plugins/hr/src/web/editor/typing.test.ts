// Typing the Markdown a writer knows, and taking it back: Backspace right after `- ` gives the
// `- ` back wherever the line is, the last one included, and a paragraph still follows a list.
import { undoInputRule } from "prosemirror-inputrules";
import type { Node as EditorNode } from "prosemirror-model";
import { EditorState, TextSelection, type Transaction } from "prosemirror-state";
import type { EditorView } from "prosemirror-view";
import { describe, expect, it } from "vitest";
import { schema } from "./schema.js";
import { inputRulesOfText, trailingParagraph } from "./typing.js";

const paragraph = (text: string) =>
  schema.nodes.paragraph.create(null, text ? schema.text(text) : null);

/** A document of these paragraphs, the cursor at the end of the one named. */
function stateOf(texts: readonly string[], at: number): EditorState {
  const doc = schema.nodes.doc.create(null, texts.map(paragraph));
  let end = 0;
  doc.forEach((node, offset, index) => {
    if (index === at) {
      end = offset + node.nodeSize - 1;
    }
  });
  const state = EditorState.create({ doc, plugins: [inputRulesOfText, trailingParagraph] });
  return state.apply(state.tr.setSelection(TextSelection.create(state.doc, end)));
}

/** The state after typing `text` where the cursor is, as the editor's view hands it over. */
function typed(state: EditorState, text: string): EditorState {
  let current = state;
  const view = {
    get state() {
      return current;
    },
    composing: false,
    dispatch(tr: Transaction) {
      current = current.apply(tr);
    },
  } as unknown as EditorView;
  const { from, to } = current.selection;
  const handled = inputRulesOfText.props.handleTextInput?.call(
    inputRulesOfText,
    view,
    from,
    to,
    text,
    () => current.tr.insertText(text, from, to),
  );
  return handled === true ? current : current.apply(current.tr.insertText(text, from, to));
}

function backspace(state: EditorState): EditorState {
  let next = state;
  const taken = undoInputRule(state, (tr) => {
    next = state.apply(tr);
  });
  expect(taken, "Backspace takes the rule back").toBe(true);
  return next;
}

const blocks = (doc: EditorNode) => {
  const out: string[] = [];
  doc.forEach((node) => {
    out.push(`${node.type.name}:${node.textContent}`);
  });
  return out;
};

describe("typing the Markdown a writer knows", () => {
  it("makes a list of `- ` and gives it back on Backspace, on a line with one below", () => {
    const listed = typed(stateOf(["Hello", "-", "after"], 1), " ");
    expect(blocks(listed.doc)).toEqual(["paragraph:Hello", "bullet_list:", "paragraph:after"]);
    expect(blocks(backspace(listed).doc)).toEqual([
      "paragraph:Hello",
      "paragraph:- ",
      "paragraph:after",
    ]);
  });

  it("gives the `- ` back on the last line too", () => {
    const listed = typed(stateOf(["Hello", "-"], 1), " ");
    expect(blocks(listed.doc)).toEqual(["paragraph:Hello", "bullet_list:"]);
    expect(blocks(backspace(listed).doc)).toEqual(["paragraph:Hello", "paragraph:- "]);
  });

  it("gives a heading's `## ` back on the last line", () => {
    const headed = typed(stateOf(["##"], 0), " ");
    expect(blocks(headed.doc)).toEqual(["heading:"]);
    expect(blocks(backspace(headed).doc)).toEqual(["paragraph:## "]);
  });

  it("keeps a paragraph after a list once anything else is typed", () => {
    const listed = typed(stateOf(["-"], 0), " ");
    const written = typed(listed, "a");
    expect(blocks(written.doc)).toEqual(["bullet_list:a", "paragraph:"]);
  });
});
