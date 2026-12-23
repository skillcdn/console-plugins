---
"@skillcdn/console-plugin-messenger": patch
---

A step of a leave request is asked once in the request's thread where asking one of its deciders directly was put off. Before, where Slack asked to wait on a direct message to a decider outside the conversation, or the console ended the call, the next try asked the step in the thread again, with a second set of buttons, and asked again directly those the first try had reached. The step is now kept once it is asked in the thread, and each direct message as it is sent, so the next try asks only those the first did not reach. Nothing to change on installing it.
