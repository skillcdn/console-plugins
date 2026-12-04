---
"@skillcdn/console-plugin-hr": patch
---

The announcement editor is built with prosemirror-view 1.44.0, whose fixes are of where the mouse puts the cursor: on Safari, a click in the editor before it has the focus, where its cursor already stands, no longer sends the cursor to the start of the text; a click by the point where a line wraps puts the cursor on the line that was clicked. What is written, saved and read back is the same.
