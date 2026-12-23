# Roles, capabilities and the board

A page of HR's design, whose map is the [README](../README.md#the-design): what the plugin asks of a console and of its administrator, the roles and who holds each, the capabilities with the sentence consented to, the board project and what is written there, the settings, and the consoles it runs on.
Read it before you change a role, a capability, what goes to the board project, or the manifest's `console` range.

## Roles

| Role | Who | What |
|---|---|---|
| `member` (everyone, the default) | every member of the workspace | requests and cancels their own leave; reads their own balance, requests and ledger; reads the calendar, the holidays and the announcements |
| `manager` (follows the reporting line) | whoever someone active reports to in the console, held as the directory stands and granted by nobody | the pages `approvals` and `people` and the widget `approvals`; what they may see and do of the people below them, at any depth, the directory decides on each call |
| `hr` | granted to HR | everything: the people, the policies, the kinds, the holidays, every balance, every request, the adjustments, the export, and writing the announcements |

An administrator holds every role.
Who manages whom is the console's, on its People page: the role `manager` follows it (`follows: "reports"`), so that the pages `approvals` and `people` and the widget `approvals` show to managers and HR alone, and whoever stands above a person holds what their nearest manager holds, at any depth, as an administrator does over everyone.
A decision reaches whoever it is addressed to, and the managers above them, wherever they are, so nobody need be a member of the board project to approve (the console's ADR-0068).
Someone a line names outright who manages nobody finds the decision among their own on the console.
Teams are the console's to keep too: the calendar's `team`, an exception and an announcement read them on each call.
The words are 매니저 for the manager, as the console has it, 결재선 for the line, and 결재 for the act; 승인 and 반려 stay the answers.

## Capabilities

| Capability | The sentence the administrator consents to | The row that needs it |
|---|---|---|
| `people:read` | the people the caller may see, as the person, and who was granted a role of the plugin, and their pictures; the teams | the people's names and faces on every page and in every answer; HR enrolling from the directory; the holders of `hr` in a line; the teams of the calendar, of an exception and of an announcement |
| `people:read:all` | everyone, for console callers too, and in a person's call unless the read asks for the caller's own view; and the workspace's people events, with their content | who stands above whom, for the line and the reach; who the administrators are; the language of whoever a decision is for; the hooks hear who was deactivated in the console or came back and act at once; the daily job reads the directory to catch up; the tasks name people |
| `board:read` | the tasks, decisions, runs, documents and events of its board project and the projects it is placed on, for a person those among them the person may see | the hook reads who answered the decision it raised, and their note, which the event alone does not carry; the queries offer a decision's address only where the console shows the caller the decision |
| `board:decisions` | decisions raised in its projects; the answers to its own read | a request's approval, step by step; a cancellation's, where the kind's rule asks for one |
| `board:tasks` | tasks created in its projects; its own changed, closed, commented | the daily job's tasks for HR: days about to expire, a period to grant by hand, a leaver to settle; a line the console refused, written by the hook or, for a request, by the job |
| `events:console` | hooks on the console's events of its board projects | the hooks on `console:decision.answered`, `console:person.deactivated` and `console:person.reactivated` |
| `jobs` | runs on a schedule | the daily job |
| `files` | files on its records, within the deployment's bound | the pictures of the announcements |

- `people:read:all`: what a member is shown of the people at large is read as their own view (the row [Show a member nobody the console keeps from them](people.md#show-a-member-nobody-the-console-keeps-from-them)).

## The board project

The board project is required: the decisions and the tasks go there; the defaults make a project `hr` (HR / 인사), private as the console makes one, its mark the pack's `people` on green, which the enabling form shows and an administrator may change (a project chosen keeps its own).

A decision reaches whoever it is addressed to and the managers above them wherever they are, and whoever may use the plugin is a requester in the project (the console's ADR-0080): a request raises its first decision there in the requester's own call, whether they may see the project or not, and they read that decision at its own address and nothing else of the project.
So nobody is added to the project to request leave or to approve it.
A later step's decision is raised by the plugin's hook, and the requester follows it on the page `leave`, which offers a decision's address only where it opens for them.
A task is the plugin's own: a call for a person writes none, so the task to mend a line that a request found broken waits as a chore for the daily job.

While the board project is archived (the console's ADR-0193), nothing is written there:
a request or a cancellation is refused with `board_archived` until an administrator restores the project, a step after an answer is not raised and its hook fails, said as `plugin.failed`, and a task the daily job could not write is logged, while one a call for a person left waits as a chore until the project is back.

Whoever is a member of the project reads every decision there, reasons included, and may answer them, each answer recorded under its name, and reads the event of every command, with its arguments but the words hidden in it, so its members are those who keep leave, if anyone.

## Settings

The manifest asks an administrator nothing else: what an organization decides about leave is HR's, not an administrator's, and the console's settings page is an administrator's alone, so it is the record `config`, on the Setup page and with `configure`:
nothing secret and no capability is in it, every write is a command of the role `hr`, a `plugin.command` event on the board and a version of the record.
What the record holds is said where it is kept ([Keep the configuration](kinds-and-holidays.md#keep-the-configuration)).
