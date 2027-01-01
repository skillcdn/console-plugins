# Roadmap

What exists, what is being built and what comes next, at a glance.
This page says that a thing is there or is not yet; the document each line links says what it is.

## How this page is kept

- **An entry is one to three sentences**, in the terms of whoever uses the thing: a person in the console's tabs, an agent working a plugin for them, the administrator who enables one, the deployment that installs one, the author who writes one.
  How it works, why it was decided and what was tried belong to the document the entry links, a plugin's README, a page of the [guide](guide/README.md) or an [ADR](adr/README.md), and are not repeated here.
- **Three states.**
  *In progress* is being built or proven now.
  *Next* is agreed and not started, and says what it waits for where it waits.
  *Undecided* is an idea nobody has committed to.
  What is finished moves into the line of its area under [What exists](#what-exists); what is dropped is deleted.
- **No history.**
  No dates, no order of events, no figures.
  Git history is the record, each plugin's `CHANGELOG.md` says what a release changed, and the ADRs say why.
- **Updated with the change** that starts, finishes or drops an item.
  The organization's own tasks stay on its board, never here; this page stays coarse.

## What beta means

The plugins are in beta, as the console they run on is: from `hr` 0.12.1 and `messenger` 0.20.0 a release keeps what its users count on, which is the commands and queries with their answers, the contract between plugins, what an administrator set up, and what a plugin holds.
What has to go is announced a line of the console ahead, unless a security fault or a service forces it; the words and the look of the pages still change with any release.
[What a release of a plugin keeps](stability.md) is the whole of it, and [SUPPORT.md](../SUPPORT.md) says where to say that something is wrong.

## In progress

| Item | Where it stands |
|---|---|
| **The pages folded into the console's parts** | A plugin's look is the console's parts, and a class of the plugin's only places them ([ADR-0013](adr/plugins.md)). Left: what `hr` and `messenger` still draw, listed in each one's `src/web/drawn.json`, folded at each page's next design pass, with a part proposed to the console where it has none. |
| **The messenger at a real Discord server** | A member's sign-in, their role, their messages and their answers are seen at a real server. Left: what the messenger lists as [not seen yet](../plugins/messenger/docs/discord.md#not-seen-at-a-real-discord-yet), on a console Discord reaches. |
| **The messenger on a real Slack workspace** | What can only be seen by pressing in Slack is measured on the first console Slack reaches that runs the plugin. Left: what the messenger lists as [not measured yet](../plugins/messenger/docs/deployment.md#not-measured-yet), from an edited message keeping its name and picture to a second workspace installing the app. |

## Next

| Item | What it is |
|---|---|
| **Attendance in `hr`** | Working days, absences, check-in and check-out, then the people's records, in the same plugin: a day as one record or a schema of its own is decided at its design checkpoint, by its volume against the records' quota ([hr's README](../plugins/hr/README.md#not-yet)). |
| **`hr` past one page of people** | The console gives a plugin its people as one page, two hundred, so in a larger workspace whoever the list leaves out is missing from HR's people, its approval line and what its daily job looks for ([people](../plugins/hr/docs/people.md#remove-who-an-erased-member-was)). Waits for a list a plugin can read to its end, proposed to the console. |
| **An erased member named in a leave thread** | Where HR answers someone erased, `messenger` writes the console's stand-in for a login, `removed member`, whatever the thread's language; it will say it in the reader's words, as HR's pages do. |
| **`crm`** | CRM (고객 관리), under Customers: customers, contacts and deals as records with search, the follow-ups as tasks on an optional board project, a pipeline page and a widget of what is due. Designed with the person before any code. |
| **`finance`** | Finance (재무), under Money: expenses, invoices and budgets as records, approvals as decisions, a monthly close as a job that writes a page, the figures from the records, and a schema of its own (`storage:sql`) only where the design shows the figures need one. |

## Undecided

- **For `hr`:** leave by the hour, which Korea allows from 2027-06-10, and hours for part-time schedules; the attendance rate that decides Korea's fifteen days, and sick leave accrued by hours worked, both once attendance is there;
  a span nobody takes leave in; a file on a request, such as a medical certificate; a year-end page for payroll; a leaver's settlement shown on both bases, hire date and fiscal year;
  how long the leave of a member the console erased is kept, which stays under their id today with the reasons written on it ([people](../plugins/hr/docs/people.md#remove-who-an-erased-member-was)), and whether HR rewrites what it wrote of them on the board.
- **For `messenger`:** a slash command beside the shortcut, only if a real workspace refuses the shortcut's name; a route that takes the request at submission as well as the thread; what a member is told on the app's Home tab; an Enterprise Grid organization installing once for all its workspaces; a route narrowed to a team of the console's; a form for a manager's acts;
  asking again for the role it needs of `hr`; a messenger that signs with RS256 or wants a webhook per channel, which asks the console for more ([ADR-0014](adr/messenger.md), [ADR-0015](adr/messenger.md)).
- **A shared package** under `packages/`, when two plugins need the same code ([repository.md](repository.md)).

## What exists

Built, tested in this repository, and published where it says so.
Each plugin is built for console 0.9 ([ADR-0006](adr/repository.md)).

| Area | What works | Where it is said |
|---|---|---|
| **`hr`: leave** | A person, or their agent, requests leave and cancels it; their manager approves it, with whatever steps an organization adds; balances come from a policy over a ledger of every change, and HR keeps the kinds, the holidays and the people on its own page. Published, with its contract for other plugins. | [hr's README](../plugins/hr/README.md) |
| **`hr`: announcements** | HR, or HR's agent, drafts, publishes, pins and takes down what it tells everyone, in Markdown with pictures, on a page and a widget. | [hr's README](../plugins/hr/README.md#the-design) |
| **`messenger`** | Every message a plugin has for people leaves the console through it, Slack first: what the console tells each member sent on as they choose, a decision answered from its message with its pictures, routes for each plugin's events; for `hr`, a shortcut that requests and cancels leave, and the approval threaded with whoever decides. Published. | [messenger's README](../plugins/messenger/README.md), [the decisions](adr/messenger.md) |
| **`messenger`: Discord** | The organization's own application there: each account linked by proof and given its server's role; what the console tells a member, a decision answered, leave requested and cancelled and what became of it, and routes to a server's channels. | [discord](../plugins/messenger/docs/discord.md), and its pages on [accounts](../plugins/messenger/docs/discord-accounts.md) and [messages](../plugins/messenger/docs/discord-messages.md) |
| **`hello`** | The plugin `console-plugin init` writes, adapted to the conventions here: the worked example a new plugin starts from, and the smoke test of the toolchain. Never published. | [hello's README](../plugins/hello/README.md) |
| **Two languages** | Every plugin speaks English and Korean from its first commit, each text in the language of whoever reads it, and its Korean writes a particle in the form its word takes. | [conventions](guide/conventions.md#languages), [ADR-0004](adr/repository.md) |
| **The shape** | One directory and one npm package per plugin, one toolchain, one check and one release workflow; nothing shared at runtime, and nothing of the console's contract copied. | [repository.md](repository.md), [ADR-0001](adr/repository.md) to [ADR-0003](adr/repository.md) |
| **The checks** | `pnpm check` holds every plugin to what a console would refuse and to what this repository asks: its shape, its two languages, its pages built from the console's parts, the licenses of what it bundles, its version and the consoles it declares, the pack as SkillCDN serves it, and the documents: a sentence to a line, a decision an entry, what an agent is handed within its size. | [repository.md](repository.md#what-the-checks-hold), [conventions](guide/conventions.md) |
| **What a release keeps** | From beta a release of a plugin keeps what its users count on, and what goes is announced a line of the console ahead: every name a plugin declares is written down beside it, and a change that takes one of the last release's away is refused unless its changeset says so. | [stability.md](stability.md), [ADR-0038](adr/releases.md), [ADR-0039](adr/releases.md) |
| **Releasing** | Each plugin versioned on its own from its changesets and published by the release workflow through trusted publishing, with provenance; a new plugin's first publish is run by an agent, the maintainer giving only what proves who they are. | [releasing](guide/releasing.md), [ADR-0007](adr/repository.md), [ADR-0012](adr/repository.md) |
| **A console on this machine** | A plugin's pages and commands tried on the console's preview, with an invented organization's work and nobody's identity provider, and a deployment's own pages looked at through `console serve`. | [a console on this machine](guide/local-console.md) |
| **The pack** | The plugins' skills and these documents served by SkillCDN, with a page that says which skill a request leads to. | [start.md](start.md), [`SKILLCDN.md`](../SKILLCDN.md) |

## Not planned

- A plugin that keeps state outside the console: records, or a schema of its own by consent, as the contract has it.
- Installing a plugin otherwise than as a release of a deployment: no store here, nothing installed at runtime.
