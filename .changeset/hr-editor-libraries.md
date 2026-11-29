---
"@skillcdn/console-plugin-hr": patch
---

The announcement editor is built with newer versions of its libraries (prosemirror-view 1.43.1, prosemirror-history 1.5.2, prosemirror-inputrules 1.7.0, prosemirror-schema-list 1.6.1). Selecting with the mouse is now the library's own work and not the browser's: seen in Chromium, a double-click selects the word without the space after it, so a link put on it ends at the word. After an undo or a redo the cursor stands by what changed, where an earlier selection came back before. What is written, saved and read back is the same.
