---
"@skillcdn/console-plugin-messenger": patch
---

A leave request's step asked of someone in a direct message, outside the request's conversation, now closes in that person's language, with the request (whose leave, its kind, its days and its reason) kept above how it ended. Before, it closed as a bare line in the requester's language. Where HR names nobody who decided, a step says "승인됨" or "Approved" alone, no longer "누군가 님이 승인" or "Approved by someone". A cancellation rejected says "취소 반려됨", and a channel's line of leave cancelled says "Cancelled" in English.

The records go to data version 5: each direct message kept on a leave thread is given the thread's language, which it closed in before. The console runs the upgrade when it installs the version. Nothing to change on installing it: no new capability, scope or setting, and no reinstall of the app in Slack.
