---
"@skillcdn/console-plugin-messenger": minor
---

A decision's message in Slack stays whole once it is answered: the answer goes above the question in place of the buttons, and the body, the pictures and the files stay as they were. Before, an answer given in Slack left two lines, the answer and the question.

The message is drawn again wherever the decision is answered: on the console, by another of its deciders, or in Slack. The answer is said as whose it is, "내 답" or "Your answer" for the reader's own, else the name of whoever gave it. A press on a decision answered already draws its message so, where before it said "이미 답한 결정입니다" to the presser alone.

To do this, the messenger keeps each decision message it sends, until the decision is answered, in a new collection, `asked`: the decision, whom it asks and where the message is in Slack. Only an administrator reads it, and it is forgotten after 90 days. Nothing to change on installing it: no new capability, scope or setting, and no reinstall of the app in Slack.
