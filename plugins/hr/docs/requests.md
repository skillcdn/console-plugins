# Requests and approval

A page of HR's design, whose map is the [README](../README.md#the-design): a request of leave from its preview to its cancellation, the line it travels, and what an answer to one of its decisions does.
Read it before you change `request`, `preview` or `cancel`, the line or who stands in it, the hook on a decision's answer and what the daily job finishes of it, or what `requests` and `request-view` answer.
Its tests are in `src/server/leave/`: `request.test.ts` (asking for leave, how a kind is taken, recording it for someone else, the preview), `decisions.test.ts` (who stands above a person, whom a decision goes to, the decision answered) and `cancel.test.ts` (cancelling, by the rule of a kind).
Beside them, `queries.test.ts` holds the requests, the calendar and one request in full, and `approval.test.ts` the line of a request.

## Request leave

A span, a kind, a part of a day, a reason.

The command `request`:

- the span counted in working days against the holidays, checked against the kind's notice and the balance of the day it starts, written to `requests`, and checked again once written against the requests written before it, so that two made at once never take the same days: the later steps back and is refused;
- a start at most two years (730 days) ahead, and one person's leave asked for at most thirty times within a day, by them or for them, cancelled requests counted, so that a loop of asking and cancelling fills neither the records nor the deciders' plates (HR exempt from both);
- a decision raised for the first step of its line in the board project, in the requester's own call, whether they may see the project or not (the console's ADR-0080), the request `waiting`;
- else recorded as approved with a `use` line of the `ledger`.

Tests: raises a decision and waits, for a requester outside the board project too; records at once where the line asks nobody;
refuses a person not enrolled, a kind unknown, a span with no working day, a part of two days, a part the kind does not take, more days than are available (counting what waits), an overlap, of two requests made at once the later where they overlap or the balance holds only one, a missing reason, a day too far back or more than two years ahead (not for HR),
a thirty-first request of one person's leave within a day (not for HR), of several made at once those past the thirtieth, a day the calendar does not have; refuses at once, in its own words, while the board project is archived, where the console refuses every decider alike; checks a period to come against that period's days; a schema it does not fit.

## See what a request would be

The query `preview`: the rules of `request`, nothing written: its days, whether it is in time, the balance where the configuration shows it to the caller, the line, and the refusal the command would answer, in the caller's language.

Tests: the days, the balance and the line, and nothing written; the balance kept from a manager the configuration does not show it to, and the figures from the refusal too; the refusal in the caller's language; what a kind asks; where nobody is asked.

## Record leave for someone else

Who starts it: a manager, at any level above the person, or whoever a line asks, an exception's for the leave it holds for alone, of its kinds, length and lateness and the people of its teams; HR, for anyone.

`request --person <login>`:

- asked first, before anything of the person is read, whether the writer stands above them or in the default line or an exception of the kind for their teams;
- then, once the request is counted, whether they stand in the line that holds for it, so that an exception's approver learns nothing of the person, their last day among it, through leave the exception does not hold for;
- the writer's approval fills the steps that ask them or anyone below them, the others are still asked;
- `--approved` lets HR write it outright for someone else, and is refused to anyone else and for HR's own leave.

Past the notice they write what the kind's `late` leaves them: `manager` and `mark` a late request, `refuse` none, which HR alone writes.
A plugin calling for a person records their own leave alone, since the console's `manager` is never a plugin's.
The record keeps who wrote it, the person reads it on their page, and the plugin emits `leave-recorded`.

Tests: a manager for their people, their own approval given as they write it; a manager's manager for the step below them; the steps they do not stand in still asked; refused for anyone else and for a member;
an exception's approver for the leave it holds for alone, refused another kind, a shorter or a timely request with nothing of the person said, by the request or its preview; a late request refused to a manager under `refuse`; nobody else's leave through a plugin; `--approved` refused but to HR, and for HR's own leave; HR through the line, or outright;
leave written as approved taken back where the ledger refuses its days, and written once when asked again.

## Keep the line

The default one, step by step, and the exceptions to it.

Who starts it: HR, on the Setup page or with `configure`.

The fields `line` and `rules` of the configuration, the person's manager unless HR says otherwise.

- A step asks by source (`manager`, the nearest manager nobody has asked yet, an administrator for someone with no manager; `admin`, the console's administrators; `hr`, the holders of the role) or outright, and decides `any` (one answer closes it) or `all` (one after another).
- A second step of `manager` goes one higher.
- An exception holds for kinds, a number of days, late requests and the teams of the console, the first that holds winning.
- Nobody approves their own leave, a person approves once in a line, and a step left with nobody is passed over.

Tests: the first rule that holds, a team's too; each source; one higher with a second step; a step of any and of all; a step passed over; to the administrators where nobody is left, then HR, then where the console sends a decision; a line of no steps asks nobody; a line that does not fit or names what does not exist refused; the line read back in words, its exceptions too; HR's alone.

## Hold authority over the people below

Who starts it: whoever stands above a person in the console, at any depth, with the role `manager`, which the console gives whoever someone reports to.

The `managerId` of the directory, read on each call: anyone above a person sees what their nearest manager sees and records leave as they do.
A decision is addressed to the nearest alone, so that those above are not asked for every request; they find it on the page `approvals` and answer it at its own address, in the board project or not (the console's ADR-0068).

Tests: every level below reached; the nearest alone asked; an answer from above settles the step; someone who left passed through; a directory that goes round or names someone unknown ends.

## Approve or reject

Who starts it: those the step asks, or anyone above them, at the decision's own address or through their agent with `console answer`, wherever they are; another plugin for the person who answered there.

The hook on `console:decision.answered`, reading the answer by the key the plugin gave the option: the next step's decision, or at the end of the line the request approved (a `use` line written, once), rejected at any step, or returned with the words.

- A decision goes to those the step asks, as `deciderIds`, in the language of the first of them; the console refusing them, it goes on up the person's managers, to the administrators and to HR, with a task to mend it, written by the hook where the hook raised the decision and by the daily job where a request did, since a call for a person writes no task on the board.
  A task the board refuses the hook is the daily job's to write too, at [its next run](balances.md#write-what-time-brings).
- An answer by the person themselves sends the request back, and allowing the cancellation of their own leave keeps the leave, whether given on the page or through their agent, unless nobody else was asked.
- What a decider said is kept as the request's note, within its 2,000 characters whatever the console let them write: their own words with the note under them, on a request and on its cancellation alike, or the note alone, cut at its end and marked `…` where it is longer.
  A text the record refused would leave the request waiting on a decision that cannot be answered again.
- At the end of the line the request is written first, under its version, and the `use` line after it.
  A delivery that fails between the two leaves the request approved with no days taken, and the console delivers again: finding the request approved by that decision, the hook takes the days, and says `leave-approved` as it writes the line.
  Of two lines written at once the later steps back, so that one stands; a delivery that fails after the line and before the event leaves `leave-approved` unsaid, since a later one that said it could say it twice.
- An answer the hook does not hear is settled by [the daily job](balances.md#write-what-time-brings), as the hook would have settled it: the next step's decision, the request approved, rejected or returned, the cancellation allowed or the leave kept.
  The console tells an enabled plugin of what happens from then on, so an answer given while the plugin was disabled is never delivered, and an answer whose delivery failed six times is passed over: the request would wait on a decision nobody can answer again.
  The job reads the decision of every request that waits, for its approval or its cancellation, and settles an answer given an hour ago or more.
  A younger one is left to the hook and to the next run: a job and a hook of one plugin may run at once, and two that go on to a next step at once would each raise its decision.
- Approved leave that took no days has them taken by the daily job, which says `leave-approved` as it writes the line: where the store did not answer after the request was written, until the console stopped delivering the answer, or as `request` wrote leave that asks nobody and could not take it back.
  The job looks at the leave approved an hour ago or more that is still to come or was over six days ago at most; leave approved longer after its last day is not looked at.
  A request the console or the store refuses the job is said in the log and tried again at the next run, and the run goes on.

Tests: approves once though delivered twice, and in full where the request's write or the ledger's failed and the answer is delivered again; takes the days once where two deliveries run at once;
an answer through an agent counts as its person's, and from the event alone where the decision cannot be read; goes on to the next step once though delivered twice; asks all of a step in turn, the days taken at the end alone;
rejects at any step; returns, with the decider's words and a note that are together more than a request keeps; settles whatever the length of the note, by the hook and by the job where no delivery could;
ignores a decision it knows nothing of; a person's answer to their own decision sent back, and to their own cancellation the leave kept; a refused decision goes on up, and a task asks once a day, at once from the hook, and from the job for a request and where the board refused the hook's.
What the daily job finishes is tried with the job, in `jobs.test.ts`.

## Cancel a request

The command `cancel`:

- a request waiting or sent back closes at once;
- one approved as its kind's rule says:
  - by the kind's deadline, which has a notice's shape, at once, at once up to some days, by a decision or by HR alone;
  - after the deadline, through the first day, by a decision or by HR;
  - once the first day has gone by, by HR alone, since days were used;
- a decision is the request's second (`cancelling`), whether the leave was approved by someone or as it was written;
  allowed with a note, the request keeps the note, and allowed with none, the reason it was asked with, as one that closes at once does;
- a `reverse` line gives the days back, once, after the request is closed;
  a call that fails between the two leaves the request cancelled with its days still taken, and `cancel` asked again, by its person or by HR, writes the line, says `leave-cancelled` and answers as a cancellation does;
  with the days back already, or none taken, it is refused `closed`, and a call that fails after the line and before the event leaves `leave-cancelled` unsaid, since asking again could say it twice;
- a request's view says beforehand what cancelling it would come to for the caller (`cancellation`) and whom a decision would ask.

Tests: each path, by the deadline, after it and from the day after the first; `upTo` by the leave's days; another's request refused; the decision reaches those the leave's first step asked; leave nobody had to approve goes to the manager;
the person's own answer allowing it keeps the leave; HR cancels anyone's at once, and their own by its kind's rule as anyone does, what the rule leaves to HR being another HR's or an administrator's (`own_record`); an administrator cancels their own at once;
cancels in full where the request's write or the ledger's failed and it is asked again, finished by nobody who may not cancel it; gives the days back once, said once, where two ask at once or one asks again while the first is still writing; says a waiting request's cancellation, which gives nothing back;
writes what its cancellation was answered with, a decider's own words over their note, and keeps its reason where it is allowed with nothing said;
cancels in full by a decision where the ledger's write or the request's failed and the answer is delivered again.

## Read the requests

One's own, those waiting for the caller, their people's, everyone's.

The query `requests`:

- by first day, latest first, twenty unless told otherwise, `team` being the people below the caller, HR's too, and `all` everyone's, for HR, with where each stands on its line, in names, and each decision's id, and its address where the console shows the caller the decision;
- the reason and the note for the person, those above them, whoever the line asks and HR alone.

Tests: each scope; the others refused; a decision's address offered only where it opens for the caller; what is read of a request, and no more; a reason kept from whoever only the balances were opened to.

## Read one request in full

Who starts it: the person; those above them; whoever its line asked; HR; whoever the configuration opens the person's requests to, among those the console shows that person.

The query `request-view`: where it stands on its line, whom the decision it waits for is addressed to and its address where it opens for the caller, the reason for those it is for.

Tests: each who may read it; anyone else answered as if it were not there; the reason and the note kept from whoever only the balances were opened to, who read the kind and the line as the history those settings open.
