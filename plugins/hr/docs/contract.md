# The contract

A page of HR's design, whose map is the [README](../README.md#the-contract): what other plugins hear of `hr` and may call, and what they may count on ([ADR-0010](../../../docs/adr/plugins.md)).
Read it before you change an event, an entry of the `api` or the option keys of a decision, and before you write a plugin that reads this one.

`src/server/contract.test.ts` holds these tables to the code.
A row added is a `patch`.
Within a line of the console the tables only grow: a row is changed or taken away only by the release that adopts the console's next line, behind `Breaking:`, after a release for the line before announced it behind `Deprecated:` ([what a release of a plugin keeps](../../../docs/stability.md#between-plugins)).
So a plugin that reads this one names the first version of `hr` it reads, a floor and nothing after it.

## Let other plugins hear of leave and act for people

Who starts it: another plugin, with `plugins:hr` and `events:plugins`.

The events and the `api` below, each call the command or the query it names, under the caller's roles: a plugin calling for a person is that person as a member, in their language, never anyone's manager, and a request says what it came through (`requestedVia`); leave is never recorded as approved outright through a plugin.

Tests: `src/server/contract.test.ts` holds the tables to the code; each call does and refuses what its command or query does; a call for a person requests and cancels as them and is refused as they are, in their language; approval outright refused through a plugin; a plugin as itself reads with the roles granted to it and does nothing only a person does.

## Events

Each reaches a hook with `events:plugins` as `plugin:hr:<kind>`, and the console answers it, for ninety days, to whoever holds any role of the plugin, as everyone does.
So its data is the id of one record, which says nothing to whoever may not read that record, or nothing at all, and never a person ([ADR-0019](../../../docs/adr/plugins.md)): a reader asks for the rest through the calls below, under its own roles, so that whose it is and why reach only those they are for.

| Kind | Data | When |
|---|---|---|
| `leave-requested` | `requestId` | a request waits for the first decision of its line |
| `leave-recorded` | `requestId` | someone recorded leave for another person |
| `leave-advanced` | `requestId` | a step was approved, and the next step's decision raised |
| `leave-approved` | `requestId` | the end of its line approved it, or it was approved as it was written |
| `leave-rejected` | `requestId` | a step rejected it |
| `leave-returned` | `requestId` | sent back: an answer in someone's own words, or the person's answer to their own request |
| `leave-cancelling` | `requestId` | the cancellation of approved leave waits for a decision |
| `leave-cancelled` | `requestId` | cancelled, at once or by the cancellation's decision |
| `leave-kept` | `requestId` | the cancellation was rejected, and the leave stands |
| `balance-adjusted` | `entryId` | HR wrote a line of the ledger by hand, or reversed one |
| `person-changed` | none | a person's record was written: enrolled, changed, offboarded, recounted |
| `policy-changed` | none | a policy was written |
| `type-changed` | none | a kind of leave was written |
| `holidays-changed` | `year` | the holidays of a year changed |
| `config-changed` | none | HR's configuration changed |
| `announcement-published` | `id` | an announcement was published |
| `announcement-changed` | `id` | what was published changed, was taken down or was removed; a draft's changes are told to nobody |

A request's events come in this order: `leave-requested`, `leave-advanced` for each step after the first, then one of `leave-approved`, `leave-rejected` and `leave-returned`.
A request approved as it is written is `leave-approved` alone, with no `leave-requested` before it.
Leave recorded for someone is `leave-recorded`, then `leave-approved` or `leave-requested`.
Approved leave cancelled is `leave-cancelled`, or `leave-cancelling` and then `leave-cancelled` or `leave-kept`; a request still waiting is cancelled with `leave-cancelled` alone.
Delivery is at least once, so a reader keeps the ids it acted on.
An event may come a day after what it tells of: an answer the plugin did not hear as it was given, disabled as it was, is settled by its daily job, which says the event then.
The plugin says each of a request's events once at most: a delivery of the console's, or a command, repeated after a failure finishes what was left half done and says nothing a second time, and one that failed after its last write leaves its event unsaid, so a reader that must miss no leave reads `requests` beside them.

## Calls

`ctx.plugins.get("hr").api.<name>(input)`, with `plugins:hr`.
A call for a person, through `for`, is that person's: their roles, in their language, within what the calling plugin holds too.
A person's call through a plugin is the person's as a member: the console's `manager` follows the reporting line and is never a plugin's, so that it reaches nobody below them.
A plugin calling as itself holds the roles granted to it here, and the default `member`, and is no person: what only a person does (a request, a cancellation, the list of requests, one's own balance) it is refused with `person_only`, and `preview` answers that refusal as its `refusal`.

| Name | Input | Answers | As |
|---|---|---|---|
| `request-view` | `{ id }` | one request, each field in the list under the table | the query `request-view`, which answers one the caller may not read as if there were none |
| `requests` | `{ scope?, personId?, state?, from?, to?, type?, limit? }` | requests as `request-view` answers each, by first day, latest first: the caller's own unless `scope` (`mine`, `waiting`, `team`, `all`) or `personId` says whose; those ending on or after `from` and starting on or before `to`; 20 unless `limit` says, 200 at most | the query `requests` |
| `types` | `{}` | the kinds of leave, the disabled ones too for a caller with `hr`: names by language, unit, `reason` (`optional`, `required` or `hidden`, not kept), notice, late requests, approval as written, `cancel`, the rule of cancelling, and `summary`, all of it in a sentence of the caller's language | the query `types` |
| `balance` | `{ personId?, on?, buckets? }` | the balance by kind for the period, with the credits where `buckets` asks | the query `balance` |
| `preview` | `{ from, to?, type?, part?, reason?, personId? }` | the days, whether it is late, what is available, the line, and the refusal the request would meet, in the caller's language | the query `preview` |
| `request` | as `preview` | `{ text, request, waiting }`: the line the command prints, the request as `request-view` answers it, and the decision it waits for, or `null` | the command `request`, never recorded as approved outright |
| `cancel` | `{ id, reason? }` | `{ text, request, waiting }` | the command `cancel` |

- `request-view`: one request:
  - `person`;
  - `typeShown`, whether the person's colleagues may read the kind, as HR set it for the calendar, so that whoever tells them of the leave says it only where they may;
  - `shownToAll`, whether HR's calendar shows the leave to everyone (`calendarVisibility` `everyone`), so that whoever tells it where anyone may read it, a channel, tells it only then;
  - `request`, its kind, days, part, reason where the caller may read it, state, `late`, `rule`, `note`, the ids of its decisions, `requestedAt`, `requestedVia`, `decidedAt`;
  - `recordedBy`;
  - `decidedBy`;
  - `cancelledBy`, who cancelled it at once, its person or HR, so that whoever tells of it tells nobody what they did themselves; `null` where a decision cancelled it, or nothing did;
  - `line`, each step's deciders, mode, approvals and state;
  - `asked`, whom the decision it waits for is addressed to;
  - `mine`;
  - the decisions' addresses, `null` where the console does not show the caller the decision;
  - `cancellable`;
  - `cancellation`, what cancelling it now comes to for the caller, `now`, `decision`, or `null` where they may not;
  - `cancelDeciders`, whom that decision would ask first.

A person an answer names is `{ id, login, name }`; one the console erased is `{ id, login: "removed member", name: null, erased: true }`, the console's own stand-in for a login, in no language, and whoever shows them says so in words of its own.
A day is `YYYY-MM-DD`, a day the calendar has; `personId` is the console's id of a person, and in a call made for a person one the console shows that person, as a login given to a command is: any other is `unknown_person`.
Whoever reads a request only because HR opened the balances to everyone reads, of its `line`, `asked`, `recordedBy`, `decidedBy` and `cancelledBy`, the people the console shows them, a step standing with nobody named where it shows none; whoever the request is for, its person, those above them, whoever its line asks and HR, reads every name.
A refusal is the command's or the query's, `plugin.hr.<code>`, in the caller's language.

## Decisions

Every decision the plugin raises carries the option keys `approve` and `reject`, whatever their labels say: the console answers them back as `optionKey`, and a plugin that answers a decision for the person who pressed a button names the key.
An answer in someone's own words has no key, and sends the request back to its person.
