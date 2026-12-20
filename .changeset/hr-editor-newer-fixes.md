---
"@skillcdn/console-plugin-hr": patch
---

The announcement editor takes the editor's newer fixes (prosemirror-view 1.44.4, prosemirror-transform 1.13.0): the selection is no longer set again at the edge of a run of text, which could break off Korean or other composed input and a selection made by touch; a double or a triple click is told by the browser's own count; a click in the margin beside a picture, or on a block wider than the one it is in, puts the cursor where it was made; a selection being dragged no longer jumps when the text changes under it; and pasting HTML whose first element has an unusual name no longer stops the editor. Nothing to do on install.
