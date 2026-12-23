---
"@skillcdn/console-plugin-messenger": patch
---

A decision's message in Slack is drawn again with its answer at the console's next try, where Slack asked to wait or the console ended the call the first time. Before, the messenger forgot the message after any failure, so one rate limit or timeout left it with its buttons for good, and only a press on one drew it. A message Slack refuses to change, deleted say, is still left as it is and forgotten. Such a try now shows as failed on the Activity page, with the wait or the console's code, until the next one. Nothing to change on installing it.
