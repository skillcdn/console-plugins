---
"@skillcdn/console-plugin-hr": patch
---

Leave cancelled at once gives its days back even where the write of them failed once.

- Before, `cancel` wrote the request as cancelled and then the line that gives the days back. Where that second write failed, the store not answering for a moment, the leave read cancelled while its days stayed taken, and asking again was refused: "The request is closed."
- Now `console plugin hr cancel <id>` asked again, by the person or by HR, writes the line that was missing, says `leave-cancelled` and answers as a cancellation does. Where the days are back already it is refused as before. However often it is asked, and where two ask at once, the days come back once and the event is said once.
- One gap stays as it was: a call that fails after the days are back and before the event is said leaves `leave-cancelled` unsaid, and asking again says nothing, since it could say it twice. The events of `hr` are the same, with the same content.

Nothing to change on installing it. Leave that an earlier version left cancelled with its days still taken is mended the same way: `console plugin hr cancel <id>` once more, by its person or by HR, gives the days back. Such a request reads cancelled while `console plugin hr ledger --person <login>` shows the days it took and no line that gives them back.
