---
"@skillcdn/console-plugin-messenger": minor
---

Breaking: built for console 0.6.6 or later. The console tells a member of a task up for their verdict, and of one they work on or own back from review, under a kind of its own, `review` (its ADR-0215), and the messenger sends it on as it sends the others: "Up for your review", "Passed review", "Sent back from review" or "Out of review" with the state it went to, the task's name the link to it, and the verdict's words quoted where it was given some. `review` is chosen on My Slack notifications and with `notify` as every kind is, and a message's button turns it off; a member who never chose here is sent it, as everything the console tells them.

From console 0.6.6 a person who chose nothing in the console is told of the tasks up for their verdict and of the decisions addressed to them, beside their agent accounts, so the messenger sends those on to them too unless they keep them out of Slack. The words of the pages and the skills say so.

Reads HR 0.9, which runs on console 0.6.6 and changes nothing the messenger reads. With HR 0.9 and a messenger before this version, the Connection page says HR is in another version and the shortcut is taken away, so the two are installed together. Install it on a console of 0.6.6 or later.
