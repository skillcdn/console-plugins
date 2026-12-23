---
"@skillcdn/console-plugin-hr": patch
---

Leave approved by a decision takes its days even where the write of them failed once.

- Before, the answer to the last decision of a line wrote the request as approved and then the days into the ledger. Where that second write failed, the store not answering for a moment, the console delivered the answer again and the plugin, finding the request approved, did nothing: the leave stood approved, the balance whole, and `leave-approved` was never said. `recount` did not mend it.
- Now a delivery that finds the request approved by that decision takes the days where they are not taken, and says `leave-approved` as it does. However often the answer is delivered, and where two deliveries run at once, the days are taken once and the event said once.
- One gap stays as it was: a delivery that fails after the days are taken and before the event is said leaves `leave-approved` unsaid. No later delivery says it, since it could not tell that from an event already said and would say it twice. The events of `hr` are the same, with the same content.

Nothing to change on installing it. Leave that an earlier version left approved without its days stays as it is, since the console no longer delivers that answer, and so does leave whose every delivery failed, which the console gives up after five more tries: the request reads approved and `console plugin hr ledger --person <login>` has no line for it. HR mends one by cancelling it and recording it again, which takes the days: `console plugin hr cancel <id>`, then `console plugin hr request <from> [<to>] --person <login> --approved`.
