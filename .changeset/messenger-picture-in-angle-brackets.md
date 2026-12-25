---
"@skillcdn/console-plugin-messenger": patch
---

A picture whose file's name holds a space is read as a picture in a message, where its line was said as the text written.

- The console's page places a pasted picture after what is written as `![](name)`, and in angle brackets where the name holds a space, a parenthesis, `&`, `<`, `>` or a backslash: `![](<my shot.png>)`. A message read only the first form, and said the second as it was written.
- Now both read alike, in a decision's body and in the words of a comment, a verdict or a run: the picture is shown in place of its line where pictures are shown, and said by its name otherwise. A name that holds `#` or `?` is matched to its file too.

Nothing to change on installing it.
