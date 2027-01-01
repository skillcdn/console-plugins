---
"@skillcdn/console-plugin-hr": patch
---

Leave can be requested again where a name or a reason holds what the console's board does not take, and a member the console erased is named as one. 0.12.0 ran on console 0.9 without either.

- On console 0.9 a request was refused with "The decision could not be raised" where the kind of leave, or a person, is named with a tab or with an emoji joined from several (a family, a flag), and where the reason held a character that does not show. The decision's title is now written with a space for the tab and with the emoji's parts, and a request that waited with such a reason reaches its next step.
- A reason, a note, and an announcement's title, text or picture description that holds a character that does not show is refused, in the caller's language, saying which text, which character and where: `plugin.hr.hidden_character`, with the character as `data.character`. The console checks every other text of a command this way and takes these as they are, since HR hides them from the board's feed; until now such a character was kept, and read by people and agents who could not see it. What was written before stays as it is.
- A member erased in the console was shown by their id, in requests, on the calendar, in approvals and as an announcement's writer. An answer now names them as the console does, `{ login: "removed member", name: null, erased: true }`, and the pages say "A removed member" ("삭제된 구성원"); a decision or a task written afterwards says the same.
- An erasure HR did not hear is not left for good: every day HR asks the console of whoever it keeps a record of and the console's list leaves out, and removes the record on its answer that no such member is there.
- In a workspace of two hundred people or more, where the console lists a plugin one page of them, nobody is called removed by the list alone: the id stands there, as before.
- What 0.12.0 said of erasing, more exactly. HR removes the person's record, and the marks and the waiting tasks of their leaving. Their requests and ledger lines stay under the id, with the reason and the note written on them, and a decision or a task already on the board keeps the name it was written with. How long that leave is kept is not decided yet.
