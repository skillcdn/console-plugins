---
"@skillcdn/console-plugin-messenger": patch
---

The diff of a description that changed keeps the end of its block of code in Slack however many `&`, `<` and `>` its lines hold. Before, a diff full of them ran past what a block holds once escaped, and was cut in the middle: the block had no end, and an escaped character could be cut in two. Such a diff now shows the whole lines that fit, and counts the others under it as it does past eight lines. Nothing to change on installing it.
