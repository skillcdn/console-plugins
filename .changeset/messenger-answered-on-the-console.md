---
"@skillcdn/console-plugin-messenger": patch
---

A decision about a task that is answered on the console, or by another of its deciders, now has its Slack message drawn again, as 0.14.0 meant it to. In 0.14.0 the messenger took the task named in the decision's event for the decision, found no message to draw, and left the buttons live; a decision answered in Slack was drawn again as it should be. Messages of decisions answered before this version stay as they are until someone presses a button there, which draws them then. Nothing to change on installing it.
