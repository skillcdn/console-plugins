# Records

A page of HR's design, whose map is the [README](../README.md#the-design): the collections the plugin keeps, field by field, with their indexes, owner and readers, what goes through each door its data leaves by, and what an upgrade does to the records.
Read it before you change a collection or who reads it, an argument the event of a command hides or keeps, which characters a text may hold, what an event or an answer carries of a person, or `dataVersion`.

## The collections

| Collection | Fields | Indexes | Owner, readers |
|---|---|---|---|
| `people` | `personId`, `login`, `name`, `leave`, `hiredOn`, `leftOn`, `policy`, `workDays`, `title`, `employment`, `note` | personId, leave, policy, leftOn, hiredOn; searched by login, name, title | owned by `personId`; read by `hr` alone, since `note` is HR's: a person reads what is theirs through the queries |
| `policies` | `key`, `name` (one text, or null for the preset's), `description`, `preset`, `basis`, `startMonth`, `startDay`, `earning`, `firstPeriod`, `firstYearMonthly`, `monthlyUntil`, `monthlyMax`, `tiers`, `tenureAt`, `accrual`, `cap`, `carryOver`, `carryOverDays`, `carryOverMonths`, `advanceDays`, `countDays`, `rounding`, `reminderDays`, `payoutUnused`, `isDefault`, `enabled` | key, isDefault, enabled | read by `hr` |
| `types` | `key`, `name` (by language), `paid`, `balance` (`annual`, `own`, `none`), `allowance`, `reason`, `unit`, `notice`, `late`, `autoApprove`, `cancel` (`deadline`, a notice's shape; `within`, `now`, `upTo`, `decision` or `hr`, with `days` for `upTo`; `after`, `decision` or `hr`), `color`, `order`, `enabled` | key, enabled, order | read by `hr`, since a kind turned off is HR's: everyone reads the kinds offered through the query `types` |
| `config` | `line`, `rules` (each with its kinds, days, lateness and the keys of its teams), `backdatingDays`, `balanceVisibility`, `calendarVisibility`, `calendarShowsType`, `workDays`, `holidayCalendar` | none; one record | read by `hr` |
| `requests` | `personId`, `type`, `from`, `to`, `part`, `days`, `reason`, `state`, `late`, `rule`, `steps`, `step`, `decisionId`, `cancelDecisionId`, `asked`, `decidedBy`, `decidedAt`, `note`, `requestedBy`, `requestedAt`, `requestedVia`, `cancelledAt`, `period` | personId, state, from, to, type, decisionId, cancelDecisionId, period; searched by reason | owned by `personId`; read by `hr`, own by `member` |
| `ledger` | `personId`, `type`, `kind` (`grant`, `accrual`, `carry`, `adjust`, `use`, `reverse`, `expire`, `payout`), `days`, `on`, `period`, `expiresOn`, `ref`, `requestId`, `bucket` (the credit an expiry or a payout closes, or the line a `reverse` undoes), `note`, `by` | personId, type, kind, period, ref, requestId, on | owned by `personId`; read by `hr`, own by `member`; no history, since a line is never edited |
| `holidays` | `on`, `name` (by language), `year`, `source` (`kr`, `us`, `manual`), `kind` | on, year, source | read by `member` |
| `announcements` | `title`, `body`, `category` (`general`, `policy`, `benefits`, `event`, `appointment`), `state` (`draft`, `published`), `pinned`, `pinnedUntil`, `picturesId`, `authorId`, `publishedBy`, `publishedAt`, `editedAt`, `writtenAt`, `audience` (the keys of the teams it is for, everyone when empty) | state, pinned, category, publishedAt, writtenAt, authorId; searched by title, body | owner `authorId`, read by its `hr` owner |
| `announcement-pictures` | none: it holds an announcement's files | none | read by `member`, `hr`, since a file is read under its record's rule; a file's id is only ever in a text and no route lists them, so a draft's pictures stay out of reach until the text that names them is published |
| `marks` | `key`, `at`, `summary` | key | read by `hr`; what the job did, so that it does nothing twice |
| `chores` | `key`, `title`, `body`, `at` | key | read by `hr`; a task for HR that a call for a person left, since the console writes a task in the board project only for someone who may see it, or that the board refused the plugin: the daily job writes it as the plugin, once, and archives the chore; kept 30 days |

- `requests`: `steps` (each who it asks, its mode and who approved); `asked` (whom the decision it waits for, or waited for last, was addressed to, where the console sent it on up); `requestedVia` (the plugin it came through, for its person).
- `announcements`: a draft is nobody else's, and the queries hand out what is published.
  An administrator reads every record, as the console has it.

How a balance is counted from the `ledger`, and a policy field by field, are with [the balances](balances.md#how-a-balance-is-counted).

## What goes through each door, and why

The doors, and whom each is open to, are the table of the README ([Who reads what](../README.md#who-reads-what)), which `src/server/readers.test.ts` reads there.
What goes through each, and why, in the table's order:

- Records of `people`: a person's whole record, HR's note in it; a person and their managers read what they may of it through the queries, which leave the note out.
- Records of `policies`: how HR set leave up; a person reads their own policy in a sentence, through `balance`.
- Records of `types`: the kinds, those turned off too; everyone reads the kinds offered through `types`.
- Records of `config`: who approves and who sees what; a request's view answers two fields of it, for whoever tells colleagues of the leave: `typeShown`, whether colleagues may read the kind, and `shownToAll`, whether the calendar shows the leave to everyone.
- Records of `requests`: a request whole, its reason in it; a manager and whoever is asked read what they may through `requests` and `request-view` alone.
- Records of `ledger`: the lines of a balance, with HR's note; whoever may see the balance reads them through `ledger`.
- Records of `holidays`: nothing of anyone.
- Records of `announcements`: a draft is its writer's alone, and what is published is read through the queries, by those it is for.
- Records of `announcement-pictures`: nothing in the record; a picture is read by its id, which only a text names.
- Records of `marks`: what the daily job did.
- Records of `chores`: a task for HR not written yet.
- Words given to `request`: why, which the record, the decision and those it is for have; the event of a command keeps its arguments in the board project's feed, for whoever sees the project, and for good.
- Words given to `cancel`: why.
- Words given to `adjust`: HR's word, which the ledger has.
- Words given to `reverse`: HR's word, which the ledger has.
- Words given to `enroll`: HR's word on a person, which HR alone reads.
- Words given to `announcement`: a draft, which is its writer's alone.
- Words given to `announcement-picture`: a draft's.
- Words given to `policy`: how HR set leave up, kept in the feed as its history.
- Words given to `configure`: how HR set leave up, kept in the feed as its history.
- The events: the id of one record or nothing, as [the contract](contract.md#events) has it, and never a person; nothing of a draft.
- The decisions and the tasks: the person, the days and the reason; HR's tasks name people and days.
- The people the queries name: who is out and whose balance and requests, read with the console's `seenByCaller`.
  Named whether the console shows the reader that person or not, since the plugin decided them: who decides a request, to whoever the request is for, and an announcement's writer, to whoever reads it.
- A person named by login: whom a command or a query is about, which the console resolves (`arg.person({ anyone: true })`, the console's ADR-0185): to whoever holds `hr` by a grant of their own, a team's or a private project's, or as an administrator, among everyone, as the page `people` shows them;
  to anyone else, `hr` granted to everyone among them, in their own view, refused in the same words whether nobody has the login or they may not see who has.
- The calls of the `api`: what the command or the query of the same name answers, [the contract](contract.md#calls).

## Take no character that does not show

The console holds a text given to a command to the characters it takes in a text, and takes one that is hidden from the event as it is.
Every text HR hides is one somebody reads: the reason in a decision and on the request, a note in the ledger, a draft once it is published.
So each command that takes one (the table of the README, [Who reads what](../README.md#who-reads-what)) holds it to the same rule before anything is written, by the console's own check, and refuses it as `hidden_character` in the caller's language:
the text by its name, the character as Unicode writes it, and its place, with them as `data.character` in the shape the console refuses an argument with.
A call of the `api` is refused alike, since each is its command.

What HR writes on the board is the board's to take.
A decision's question and a task's title are lines, which take neither a tab nor an emoji joined from several, though the name of a kind of leave or of a person may hold either: a line is made of them with a space for a tab and the parts of the emoji.
A question, a title and a body are written without whatever the console takes in no text, since a reason or a name kept from before the console held texts to its rule may hold it, and a request that waits must still reach its next step.
What is kept stays as it was written.

Tests (`src/server/texts.test.ts`): every command that takes a hidden text refuses a character that does not show, and writes nothing; the refusal in English and in Korean, with the line where the text has several; the same to another plugin asking for a person; a tab, a line break and a joined emoji taken;
leave of a kind named with a tab or a joined emoji requested; the next step raised of a request whose reason was written before; the task for someone who left written though their name is no line; a line and a text made of what a name holds, each as the console takes it, and what a language is spelled with kept.
The stand-in of the tests refuses a decision and a task as console 0.9 does, by the console's own rule.

## Upgrades

A deployment that took 0.3 has its kinds' rules of cancelling written by the upgrade to data version 3 when it moves.
