# People

A page of HR's design, whose map is the [README](../README.md#the-design): the people whose leave is kept here, from the day they are enrolled to the day they leave, who is shown whom of them, and the language each is told in.
Read it before you change `enroll`, `offboard`, `people` or `calendar`, the hooks on a person leaving the console, coming back or erased, which people a caller is shown, or the language a text is written in.

## Enroll a person

Hire day, policy, working days; turn their leave on or off.

The command `enroll`, writing a record of `people` and the days the policy owes so far, and answering what it wrote, what is available, and where first-year monthly days came from.

Tests: `enroll` writes the record and the credits, and says what it wrote; needs the hire day for leave on and a policy that exists; leave turned on after someone's last day takes that day away; is HR's alone, for anyone but themselves, whose own are another HR's or an administrator's (`own_record`).

## Write the day a person leaves

The command `offboard`.

Tests: nothing accrues after it; a request past it is refused; HR's own is another HR's or an administrator's.

## Hear that someone left the console

The hooks on `console:person.deactivated` and `console:person.reactivated`: leave off from the day they left, with a task for HR to settle; a task for HR to say whether a returner's leave is on again.
A task the board refuses is written by [the daily job](balances.md#write-what-time-brings) once the board takes it.

Tests: turns off and asks once though delivered twice; takes the day from the directory, else from the event; ignores a login never enrolled; asks about a returner once a day and leaves their leave off.

## Remove who an erased member was

The hook on `console:person.erased`, which says their id alone: the marks and the waiting tasks of their leaving are removed, since those say their name, and then their record here with its versions, archived or not.
The console tries the hook five times and never again, so the job `daily` looks again ([ADR-0040](../../../docs/adr/plugins.md)): whoever has a record here and is not in the console's list is asked of the console by themselves, fifty a day, and forgotten only on its answer that no such member is there.
A list that was not read, or an answer that did not come, forgets nobody.

What stays:

- their requests and the lines of their ledger, under the id: the days, the kinds, the states, who decided, and what was written on them, a request's reason and a line's note.
  How long HR keeps the leave of someone erased is not decided ([roadmap](../../../docs/roadmap.md#undecided));
- what HR wrote on the board before, which the console keeps as it was written: a decision on their leave and the task of their leaving say their name still.

Whatever still names the id names nobody.
An answer says `{ id, login: "removed member", name: null, erased: true }`, as the console itself answers someone erased, for a request's person, whoever decided, recorded or cancelled it, a step's deciders and an announcement's writer;
the pages write "A removed member" there, in their reader's language, and a decision or a task written afterwards says the same in the language of whoever reads it.
Someone is erased when the directory holds everyone and they are not in it.
The console answers a plugin one page of its people, two hundred, so a directory of a whole page may have left someone out: there, and where the console does not answer the directory, nobody is called erased, and the id stands as before.
What a command says back does the same: the approval line read back after a setting is saved, and a ledger line reversed.
The year's file for payroll keeps the id, where a row must stay one person's.

Tests: `people.test.ts`, removes who an erased member was, and leaves the others.
`src/server/erased.test.ts`: the record gone, archived or not, once though the event comes twice, nothing for an id that is none; the requests and the ledger kept as they were; the person, a decider and an announcement's writer named as the console names one, whoever is still here as before;
nobody called erased where the directory does not answer or is a whole page, nor an answer the console gave itself; a decision that goes on after them names them in its reader's language, and so do the line read back and a line reversed; what waits is still counted, approved and cancelled;
the day's job forgets one whose event never came on the console's own answer, nobody where the list or that answer did not come or the list alone left them out, and a day's share where more are left out.
`src/web/ui.test.ts`: a page says the frame's word for one.

## See the people

Every member with their record and manager, with `--balances` their annual balance, or a manager's people, each with a page of their own.

The query `people`.

Tests: HR sees everyone, enrolled or not; a manager those below them; anyone else nobody; the balances only when asked, and as the configuration allows.

## See who is out when

Who starts it: a member, within `calendarVisibility`, where `everyone` is everyone the console shows them and `team` is the people of their teams in the console, or for someone in no team those who share their manager, with that manager and the people below them; a manager, with a view of their people; HR.

The query `calendar`: a day per person per working day of leave, the kind where allowed, never the reason; leave whose cancellation waits is drawn as the leave it still is.

Tests: shown by scope, a team's by the console's teams; the kind to the manager; the reason to nobody; leave being cancelled still shown; a span too long refused.

## Show a member nobody the console keeps from them

The console's read of the people the caller may see (`seenByCaller`, the console's ADR-0168), asked in a person's call that is not HR's, since the plugin holds the whole directory for its hooks and its job and would read everyone in that call too.

- What the configuration opens to everyone, the calendar and the balances with their history, is everyone the console shows the caller; a team is those of it the console shows them; a person named through the `api` is one it shows them, as a login given to a command is.
- What the plugin itself decides is read from the whole directory: HR's view, the people below a manager, and who decides a request, named to whoever the request is for whether the console shows them that person or not.
- Whoever reads a request only because the balances were opened reads, of its line, the people the console shows them.
- A hook and the job ask for no caller's view, which the console refuses them.

Tests: on a console that keeps its people apart: who is out, on the calendar and the overview, by whom the console shows; a team narrowed to those shown; a manager's people and HR's view whole; a balance, a ledger and the requests of someone not shown refused, and one request answered as if it were not there;
a line's people left out for a colleague and named to the requester and to whoever is asked; a person named through the `api` unknown where not shown, and a plugin as itself asked for no view; none asked by the hook or the job.

## Say it in the language of whoever reads it

A decision in the language of whoever is to answer it, a task in HR's, a refusal, a command's answer and a policy's sentence in the caller's, the ledger's own notes in the reader's;
a person the pages have not seen reads the workspace's language where an administrator set one, else the caller's, and a job the workspace's, English where none is set (the console's ADR-0065 and the console's ADR-0081).

Tests: each of them, in Korean and in English.
