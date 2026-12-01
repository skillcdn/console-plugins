---
"@skillcdn/console-plugin-hr": patch
---

The announcement editor: Backspace right after `- `, `1. `, `> ` or `## ` has turned a line into a list, a quote or a heading gives back what was typed on the last line too, where it emptied the line. A new announcement's title takes the focus only while the press that opened the editor still counts, so that the frame's policy no longer leaves a refusal in the browser's console when the editor loads slowly.
