---
"@skillcdn/console-plugin-hr": patch
---

A request no longer waits for good on a decision that was answered where the plugin did not hear it.

- Before, an answer given while HR was disabled was never told to it: a console tells a plugin of what happens from the moment it is enabled. An answer whose delivery failed six times was passed over the same way. The request went on waiting, for its approval or its cancellation, on a decision nobody could answer again, until its person cancelled it and asked anew.
- Now the daily job reads the decision of every request that waits, and settles an answer given an hour ago or more as the answer itself would have: the next step of the line, the leave approved with its days taken, rejected or returned, the cancellation allowed or the leave kept, each with its event. An answer younger than an hour is left to its delivery and to the next run.
- Approved leave that took no days, where the store stopped answering between the request and the ledger and nothing tried again, has its days taken by the same job, which says `leave-approved` then. The job looks at leave approved an hour ago or more that is still to come or was over six days ago at most; leave approved longer after its last day is not looked at.

Nothing to change on installing it: the first run of the daily job after it, at 03:00 in the workspace's time zone, settles what waits, and a plugin that reads HR's events hears them then, up to a day after the answer. The events and their content are the same.
