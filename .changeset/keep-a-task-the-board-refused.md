---
"@skillcdn/console-plugin-hr": patch
---

A task for HR that the board refuses is no longer lost.

- Before, when someone left the console while HR's board project was archived, or while the console did not answer, their leave was turned off and the task that asks HR to settle their unused days was only logged: nothing asked again, that day or after it. The task that asks HR to mend a line whose approver the console refused, written as a later step's decision is raised, was lost the same way.
- Now such a task waits, and the daily job writes it at the start of its next run, once, asking the board again each day until the board takes it. A reminder of days about to expire and a period to grant by hand wait the same way. A task waits thirty days at most: one the board refused for that long is given up.

Nothing to change on installing it. It reaches nobody who left before this version: where a leaver's leave was turned off while the board refused, nothing recorded that a task was owed, and none is written now. `console plugin hr people` lists everyone with their status; for someone who left and whose task HR never had, read `console plugin hr balance --person <login>` and settle the days left with `console plugin hr adjust`, as the task would have asked.
