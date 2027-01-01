# HR

The people's area of work, as a plugin of the SkillCDN Console.
Its first feature is **leave**: a person, or their agent, requests days off; their manager in the console decides on the board project, with whatever steps an organization adds;
the balance comes from a policy HR chose, written for Korea's statutory rules by hire date or by fiscal year, for two common shapes of a US policy, for a flat number of days, or kept by hand;
every change of a balance is a line of a ledger that is never edited;
HR enrolls the people whose leave is managed here, one by one or all, and decides who sees whose balance and who is out.
**Announcements** stand beside it: what HR tells everyone, written with a toolbar, with pictures, on a page of their own and on the front page.
Attendance and the people's records come next, in the same plugin, under the same roles.

The contract is `docs/specs/plugins.md` of the console's repository, shipped in `node_modules/@skillcdn/console/docs/specs/plugins.md`; what this repository asks on top is [docs/guide/conventions.md](../../docs/guide/conventions.md).

## What the plugin is not

A plugin is no labour lawyer.
The presets say what the law said when they were written (the Korean ones, Labor Standards Act articles 60 and 61 as of 2026, with the amendment of 2026 that takes effect in 2027 noted [beside them](docs/balances.md#what-the-law-said-as-the-presets-have-it)), and every figure they produce is HR's to check against the law of the day;
where the two differ, HR corrects the balance with `adjust` and a note.
The plugin counts as it was told to, shows every count with the line that produced it, and leaves every decision to a person.

## The design

The table a plugin is read against: a row per thing the feature does, who starts it and what it became ([building-a-plugin](https://github.com/skillcdn/console/blob/main/skills/building-a-plugin/SKILL.md), phase 1).
Each row's last cell names the page and the section that says the rest, down to its tests.
The commands, the queries, the hooks and the job are tried against the console's test context in the files of `src/server/leave/` named for what they try (`request`, `decisions`, `cancel`, `ledger`, `people`, `jobs`, `settings`, `queries` and `api`, each a `.test.ts`), and a page names the tests of its rows.
`src/server/index.test.ts` holds what is true across the module: what every member hears, the language of what the plugin writes, what is HR's alone, and what bounds every argument and every collection.

| Row | Who starts it | What it is | Where it is said |
|---|---|---|---|
| Set leave up for a country | HR, once | the command `setup` | [kinds](docs/kinds-and-holidays.md#set-leave-up-for-a-country) |
| Enroll a person | HR | the command `enroll` | [people](docs/people.md#enroll-a-person) |
| Write the day a person leaves | HR | the command `offboard` | [people](docs/people.md#write-the-day-a-person-leaves) |
| Request leave | an agent for the person, or the person on the page | the command `request` | [requests](docs/requests.md#request-leave) |
| Keep the line | HR | the configuration's `line` and `rules` | [requests](docs/requests.md#keep-the-line) |
| Hold authority over the people below | whoever stands above a person, at any depth | the `managerId` of the directory | [requests](docs/requests.md#hold-authority-over-the-people-below) |
| Approve or reject, in the decider's own words if they choose | those the step asks, or anyone above them | the hook on `console:decision.answered`; the job `daily` for an answer the hook did not hear | [requests](docs/requests.md#approve-or-reject) |
| Record leave for someone else | a manager; whoever a line asks; HR | `request --person <login>` | [requests](docs/requests.md#record-leave-for-someone-else) |
| How a kind of leave is taken | HR, per kind | a kind's `notice`, `late`, `autoApprove` and `unit` | [kinds](docs/kinds-and-holidays.md#how-a-kind-of-leave-is-taken) |
| See what a request would be, before it is made | the person; their manager; HR | the query `preview` | [requests](docs/requests.md#see-what-a-request-would-be) |
| Cancel a request | the person; HR for anyone | the command `cancel` | [requests](docs/requests.md#cancel-a-request) |
| Give or take days by hand, with a note and an expiry | HR | the command `adjust` | [balances](docs/balances.md#give-or-take-days-by-hand) |
| Bring a person's lines to the policy after it changed | HR | the command `recount` | [balances](docs/balances.md#bring-a-persons-lines-to-the-policy) |
| Undo a line written by hand | HR | the command `reverse` | [balances](docs/balances.md#undo-a-line-written-by-hand) |
| Read a balance | the person; their manager; HR; whoever it is opened to | the query `balance` | [balances](docs/balances.md#read-a-balance) |
| Read the requests | the person; a manager; HR | the query `requests` | [requests](docs/requests.md#read-the-requests) |
| Read one request in full | the person; those above them; whoever its line asked; HR; whoever it is opened to | the query `request-view` | [requests](docs/requests.md#read-one-request-in-full) |
| See who is out when, and the holidays | a member, within `calendarVisibility`; a manager; HR | the query `calendar` | [people](docs/people.md#see-who-is-out-when) |
| Show a member nobody the console keeps from them | every query a member reads other people through | what the console shows the caller (`seenByCaller`) | [people](docs/people.md#show-a-member-nobody-the-console-keeps-from-them) |
| See the people | HR; a manager | the query `people` | [people](docs/people.md#see-the-people) |
| Keep the policies | HR | the command `policy`, the queries `policies` and `presets` | [balances](docs/balances.md#keep-the-policies) |
| Keep the kinds of leave | HR; everyone reads them | the command `type`, the query `types` | [kinds](docs/kinds-and-holidays.md#keep-the-kinds-of-leave) |
| Keep the holidays | HR; the daily job for the year ahead | the commands `generate-holidays` and `holiday`, the query `holidays` | [kinds](docs/kinds-and-holidays.md#keep-the-holidays) |
| Remove who an erased member was | the console, as an administrator erases them | the hook `console:person.erased`, and the job `daily` for an erasure the hook did not hear; `erased` on whoever an answer still names by the id | [people](docs/people.md#remove-who-an-erased-member-was) |
| Hear that someone left the console, or came back | the console, as it happens | the hooks on `console:person.deactivated` and `console:person.reactivated` | [people](docs/people.md#hear-that-someone-left-the-console) |
| Write what time brings | the console, daily; HR by hand | the job `daily` and the command `accrue` | [balances](docs/balances.md#write-what-time-brings) |
| Read one's own ledger | the person; their manager; HR | the query `ledger` | [balances](docs/balances.md#read-ones-own-ledger) |
| The year as a file, for payroll | HR | the query `export` | [balances](docs/balances.md#the-year-as-a-file) |
| Write an announcement | HR on the page, or their agent | the commands `announcement` and `announcement-picture` | [announcements](docs/announcements.md#write-an-announcement) |
| Publish, change what is published, take it down, remove it | HR on the page, or their agent | `announcement --publish`, `--withdraw` and `--remove` | [announcements](docs/announcements.md#publish-change-what-is-published-take-it-down-remove-it) |
| Read the announcements | everyone, or the teams it is for; HR every one | the queries `announcements` and `announcement-view`, the page and the widget | [announcements](docs/announcements.md#read-the-announcements) |
| Keep the configuration | HR | the record and the query `config` | [kinds](docs/kinds-and-holidays.md#keep-the-configuration) |
| Let other plugins hear of leave and act for people | another plugin | the events and the `api` | [contract](docs/contract.md#let-other-plugins-hear-of-leave-and-act-for-people) |
| Say it in the language of whoever reads it | every command, query and hook | each text in its reader's language | [people](docs/people.md#say-it-in-the-language-of-whoever-reads-it) |
| Take no character that does not show | every command that takes a text it hides from the event; whatever HR writes on the board | the refusal `hidden_character`; a question and a title made a line of the board's | [records](docs/records.md#take-no-character-that-does-not-show) |
| See it all | a member, a manager, HR | the seven pages and the four widgets | [pages](docs/pages.md#see-it-all) |
| Know how to work it | an agent for a person; HR's agent | the three skills, and the commands' `about` | [pages](docs/pages.md#know-how-to-work-it) |

### Who reads what

Every door the plugin's data leaves by, beside the pages, the commands and the queries above, whose rows say who reads what of them ([conventions](../../docs/guide/conventions.md#who-reads-what)).
`src/server/readers.test.ts` holds the records and the words to the code, and `src/server/contract.test.ts` the events.
An administrator reads every record, as the console has it.
What goes through each door, and why, is with [the records](docs/records.md#what-goes-through-each-door-and-why).

| Door | Open to |
|---|---|
| Records of `people` | `hr` |
| Records of `policies` | `hr` |
| Records of `types` | `hr` |
| Records of `config` | `hr` |
| Records of `requests` | `hr`; one's own: `member` |
| Records of `ledger` | `hr`; one's own: `member` |
| Records of `holidays` | `member` |
| Records of `announcements` | one's own: `hr` |
| Records of `announcement-pictures` | `member`, `hr` |
| Records of `marks` | `hr` |
| Records of `chores` | `hr` |
| Words given to `request` | hidden: `reason` |
| Words given to `cancel` | hidden: `reason` |
| Words given to `adjust` | hidden: `note` |
| Words given to `reverse` | hidden: `note` |
| Words given to `enroll` | hidden: `note` |
| Words given to `announcement` | hidden: `title`, `body` |
| Words given to `announcement-picture` | hidden: `alt` |
| Words given to `policy` | kept: `description`, `tiers` |
| Words given to `configure` | kept: `line`, `rules` |
| The events | whoever holds any role, as everyone does, for ninety days |
| The decisions and the tasks | whom a decision is for, those above them, and the members of the board project |
| The people the queries name | a member: those the console shows them; a manager: the people below them besides; `hr`: everyone |
| A person named by login | a member: those the console shows them; a manager: the people below them besides; `hr`: anyone of the workspace, in `request`, `preview`, `balance`, `ledger`, `requests`, `adjust`, `accrue`, `enroll`, `offboard` and `recount` |
| The calls of the `api` | a plugin with `plugins:hr`, under the roles the console gives its call |

## The contract

What other plugins hear of `hr` and may call is [the contract](docs/contract.md): its events, the calls of its `api` and the option keys of its decisions, held to the code by `src/server/contract.test.ts`.
Read it before you write a plugin that reads this one.

## Where things are

| Path | What |
|---|---|
| `console-plugin.json` | The manifest: what the plugin is and asks, as data, in English and Korean |
| `src/shared/contracts.ts`, `days.ts`, `rich-text.ts` | The shapes every query answers and the pages read, the arithmetic of days, and the text of an announcement; built into both bundles |
| `src/server/index.ts` | The server module: `definePlugin` as its default export; everything exported by name for the tests |
| `src/server/collections.ts`, `config.ts`, `access.ts`, `store.ts`, `words.ts` | The records and their schemas; HR's configuration with its defaults; who may see and do what; the reads of records, of the clock and of whom to write to in which language; the words the module puts in front of people, in English and Korean, refusals included |
| `src/server/leave/rules.ts`, `approval.ts`, `balance.ts`, `presets.ts`, `holidays.ts`, `types.ts` | The pure rules: periods, tiers, credits due, what is in time and what cancelling comes to; the line of a request; the settlement of a ledger; the presets; the holiday calendars; the kinds of leave a workspace starts with |
| `src/server/leave/engine.ts`, `decisions.ts`, `commands.ts`, `queries.ts`, `hooks.ts`, `jobs.ts` | The rules meeting the records: balances and the sync; raising a decision in its reader's words; the commands; the queries; the hooks; the daily job |
| `src/server/announcements.ts` | Announcements: their commands and queries |
| `src/server/test-fakes.ts` | For the tests alone: the one stand-in of the console, its board and its people, that every test begins from |
| `src/web/rich-text.ts`, `src/web/editor/schema.ts`, `src/web/editor/typing.ts`, `src/web/pages/announcement-editor.ts` | An announcement read, what the editor can hold, what typing Markdown at the start of a line does, and the editor with its toolbar, loaded when it is opened |
| `src/web/index.ts`, `words.ts`, `ui.ts`, `pages/`, `index.css` | The web bundle: the seven pages and the four widgets, in the person's language, speaking to the console through the bridge alone |
| `skills/hr/`, `skills/hr-administration/`, `skills/hr-announcements/`, `SKILLCDN.md` | The skills an agent reads: leave and announcements for the person it works for; keeping leave, for HR; writing announcements, for HR |
| `build.mjs` | The build: the server module, the web bundle with the editor split off, and its stylesheet into `dist/`, and beside them whose code they hold, with its licenses (`THIRD-PARTY-NOTICES.txt`) |
| `docs/` | The pages of the design, a page a subject: `requests.md`, `balances.md`, `people.md`, `kinds-and-holidays.md`, `announcements.md`, `records.md`, `roles-and-capabilities.md`, `contract.md`, `pages.md` |

## Make it yours

Where an organization's own rule goes, a field HR sets, a rule of the code or a fork, is said with [what HR sets up](docs/kinds-and-holidays.md#make-it-yours).

## Enabling it

What the administrator does, which the hand-over task quotes:

1. Consent to the capabilities, each read as its sentence ([capabilities](docs/roles-and-capabilities.md#capabilities)).
2. The board project: make `hr` from the defaults, or choose one.
   Add nobody to it for leave: a request raises its decision there whether the requester may see the project or not, and a decision reaches whoever it is for and the managers above them wherever they are (the console's ADR-0068 and the console's ADR-0080).
   Whoever is a member reads and may answer every decision there, reasons included, and reads what every command was given, the reasons, HR's notes and an announcement's text apart: make the project private, or choose one that HR alone sees.
   A decision the console refuses, to someone who left it, goes on up the person's managers, to the administrators and to HR, with a task to mend the line, written by the hook or by the next daily job, and to the administrator who enabled the plugin where there is nobody else.
3. The roles: `hr` to the people who administer leave (`console plugin hr grant hr --person <member>`, or `--team <key>`); `member` is everyone's; `manager` is nobody's to grant: the console gives it to whoever someone reports to, as each person's manager is set on its People page.
4. HR opens the Setup page: three questions (the country, who approves, who sees what) set leave up, and every answer can be changed afterwards.
   `console plugin hr setup kr` and `configure` do the same.
   On a console that keeps its people apart (its people visibility is `shared_projects`), `everyone`, on the calendar and for the balances, is everyone the console shows each member, so the defaults stand there as they are, and the Setup page, `setup` and `configure` say so.
   An announcement for everyone still reaches every member there, customers and outside participants among them, which the editor and the answer of a publication say: name teams to reach fewer.
5. HR enrolls the people on the People page, or as the skill `hr-administration` says: `console plugin hr enroll <login> --leave on --hired-on <day>` for each person whose leave is managed here.
   Only enrolled people with leave on are counted; the rest see the pages and no balance.
6. The skills: `console plugin hr skills` once it runs; the rules an agent reads name the plugin.

## What the deployment must provide

Nothing beyond the console: no `storage:sql`, no outbound host; the pictures of announcements are the console's files, kept where it keeps every file.
The manifest's `console` says the consoles it runs on, `>=0.9.0 <0.10.0` ([ADR-0006](../../docs/adr/repository.md)): 0.9.0 is the first of the console's 0.9 line, which refuses a plugin built for the 0.8 line.
What a move does to the records is with [their upgrades](docs/records.md#upgrades).

## Not yet

- Attendance (working time, absences, check-in and check-out) and the people's records, the plugin's next features, under the same roles and records; sick leave accrued by hours worked, as US state laws have it, waits for attendance.
- Leave by the hour (Korea's 2027 rule) and hours for part-time schedules, blackout spans, a file attached to a request (a medical certificate), a document on the board at year end: under Undecided on the roadmap, decided with the person.
