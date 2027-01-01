# Documentation: what changes with what

Part of the working agreement ([`AGENTS.md`](../../AGENTS.md)): read it before you change behaviour, a skill, the shape of records or of the repository.
What each document is for is in [`docs/README.md`](../README.md).

Documentation is part of the change, not a follow-up.
A future session starts with no memory of this one; the repository must be enough to continue.

| When you change... | Update in the same change |
|---|---|
| What a plugin does: its commands, queries, records, decisions, hooks, jobs, pages, settings, roles or capabilities | its row in the design table of the plugin's `README.md` and the section that says the rest, on the page of the plugin's `docs/` the row names; "Enabling it" where the administrator's part changes; its skills; a changeset |
| Who reads anything of a plugin: a collection's `read`, what an event carries, an argument hidden or kept, a field of an answer | the plugin's "Who reads what", its tests, a changeset |
| What a plugin offers other plugins: an event, an entry of its `api`, an option key of a decision | the contract's page of the plugin, the test that holds it, a changeset that says what a reader must change |
| A skill added, renamed or its description's first sentence changed | the README's table of skills, written again by `pnpm exec skillcdn catalog --write README.md`; its row in `docs/start.md`, the page `SKILLCDN.md` names as the first an agent reads |
| The shape of a plugin's records | `dataVersion` and an `upgrades` entry; the changeset is a `minor` and says so first |
| A name a published plugin declares: a command, a query, an argument, a role, a setting, a capability, a page, an event or its field, a refusal's code | its `surface/plugin.txt`, written again by `pnpm surface:write`; to rename or remove one, first [stability.md](../stability.md#changing-something-covered), then the changeset with its mark |
| What a release keeps, or how it is held | [stability.md](../stability.md), its decision's entry, `scripts/surface.mjs` with its test |
| A plugin added, started, finished or dropped | `docs/roadmap.md`, kept as its "How this page is kept" says; the table in the root `README.md`; `SKILLCDN.md` where what is served changes, and `plugins/SKILLCDN.md`, which says the work the plugins' skills do |
| A convention every plugin follows | `docs/guide/conventions.md`; `scripts/check-plugins.mjs`, or `scripts/check-styles.mjs` for the pages, where the rule is mechanical; `plugins/hello` where the example should show it |
| How a plugin is worked on, what was learned working on it | the `AGENTS.md` of its folder |
| How a plugin is added, run on a local console or released | the page of `docs/guide/` that says so |
| Who the pages are for, or what a frame allows them | `PRODUCT.md` |
| What an agent is handed every session: an `AGENTS.md`, `CLAUDE.md`, a rule under `.claude/rules/` | keep it within the bound `pnpm check:agents` holds; what does not fit moves to a page of this folder, named in the last section of `AGENTS.md` with when it is read |
| The shape of the repository: workspaces, what is shared, the checks | `docs/repository.md`; the repository map ([project.md](project.md#repository-map)); a decision's entry where the change is one |
| A decision future contributors might reasonably undo | its entry on the page of its area in `docs/adr/`: a new one under the number `node scripts/check-decisions.mjs --next` prints, or the entry that stands, edited where it stands ([`docs/adr/README.md`](../adr/README.md) says what gets one and how it is written) |
| Build, CI or the release workflow | `docs/guide/releasing.md`; the workflow's own comments |
| A document is added or retired | its row in `docs/README.md`, the map of the documents; for a page of a plugin's design, its row in the plugin's `README.md` |
| You learned a durable gotcha the hard way | [gotchas.md](gotchas.md), or the `AGENTS.md` of the plugin's folder where it is the plugin's own |

One of these needs more than its row:

- A plugin's skills are read again by hand: `console-plugin check` catches a skill the indexer refuses and `skills.test.ts` a command line that is gone, never a meaning that changed.

## One fact, one place

A fact is written once, in the document of its row above, and every other place links it ([ADR-0031](../adr/repository.md)).
What a plugin does is said in its design: its README's table names each thing it does, and the page the row names says the rest.
The contract of a plugin is the console's and is linked, never quoted at length.
A README says what a plugin is for and how it is enabled, the guide how a plugin is written here, a decision why something expensive to undo was chosen; none of them says again what a command answers or what a limit is.
A constant, a helper or a type is described where it is declared, in its doc comment.
When you find a fact written twice, delete the copy in the change at hand and leave a link.
The overview in the root `README.md` is the one deliberate summary.

Before you add a document to a change, ask who would be wrong without it.
A change of behaviour needs its place in the plugin's design and, for a published plugin, a changeset.
It needs a decision only when it is one ([`docs/adr/README.md`](../adr/README.md) says what is), and a page of the guide only when every plugin is asked something new.

Keep docs lean: current facts and decisions, not history or essays.
Git history is the changelog.
Anything the team needs must live in the repo, not in chat or an agent's private memory; business reasoning, comparisons with other products and operations details belong in private notes, never here (rules 8 and 9).

## Lines and tables

Prose is written one sentence per line.
A line break inside a paragraph is a space to every reader of Markdown, so the page looks the same; a search then returns the sentence and not its paragraph, an edit quotes one sentence, and a diff shows the sentence that changed.

- `pnpm check` holds a line of prose to 400 characters and a row of a table, which cannot be broken, to 500 (`scripts/check-doc-lines.mjs`): the search an agent uses leaves a longer matching line out of its answer.
  `pnpm check:lines --write <path>` breaks the paragraphs of what you wrote; write as you like and run it.
- A table is for what a reader looks up by a key and compares across rows: a name, who starts a thing, a clause that says what the thing is.
  A cell that needs a paragraph keeps that clause, and the rest stands right under the table, in a list keyed by the row's key (`` - `NAME`: ... ``), in the table's order, or in the section of the page the row names.
  Where most cells would be paragraphs, write a list or a subsection a row in place of the table.
- What the check leaves out, it names itself at its head: files whose lines are counted another way, and files whose bytes are data.

## A page is one read

A document someone reads whole before they work stays the size of one read.

- A plugin's `README.md` is its map: what it is for, the design as a table of rows that each name where the rest is said, who reads what, where things are, and what enabling it asks.
  Once a README would pass 16 KiB, the design's detail stands on pages of the plugin's `docs/`, a page a subject, and a change reads the README and the page of what it changes; `pnpm check` says that a README or a page is growing long past 16 KiB and fails past 24 KiB ([conventions](../guide/conventions.md#a-plugins-readme-and-the-pages-of-its-design)).
- A page of the decisions holds one area ([`docs/adr/README.md`](../adr/README.md)), and `pnpm check` holds its size.
- A page of the guide or of this folder that grows past what one kind of work needs is divided by the work, and the page that sent to it says when each part is read.

## What an agent is handed stays short

A file an agent is given without asking, `AGENTS.md` at the root and in a plugin's folder, `CLAUDE.md` and the rules under `.claude/rules/`, holds what every session there needs and no more ([ADR-0022](../adr/repository.md)).
`pnpm check` measures a file with every file it imports and without carriage returns, warns above 8 KiB and fails above 12 KiB or 200 lines, and fails too where the `AGENTS.md` of the folders from the root down to one pass 32 KiB together (`scripts/check-agent-files.mjs`).

- Keep the agreement short and true: when a rule turns out to be wrong or stale, fix it in the same change.
- When a file passes the warning, move a part to a page beside it and say in the file when that page is read: gotchas first, then the rules of one part of the work.
  Do not leave a summary behind; a rule has one home.
- Link, never import.
  `CLAUDE.md` imports `AGENTS.md` and nothing else: an imported file costs every session what it would cost in the file itself.
  No plugin has a `CLAUDE.md` of its own: a rule under `.claude/rules/` points Claude Code at a folder's `AGENTS.md` when it opens a file there.
- A link says when to follow it ("before you edit in a plugin's folder", "before you write code"), so that a page is read when its work begins and not otherwise.
