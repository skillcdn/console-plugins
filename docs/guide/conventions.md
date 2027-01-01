# Conventions

What this repository asks of a plugin on top of the console's contract ([docs/specs/plugins.md](https://github.com/skillcdn/console/blob/main/docs/specs/plugins.md), a map to the pages that say every field, bound and refusal,
which win where this page differs) and of the skill that writes one ([building-a-plugin](https://github.com/skillcdn/console/blob/main/skills/building-a-plugin/SKILL.md), whose hard rules hold here as they are).
`scripts/check-plugins.mjs` holds what is mechanical of these; a review holds the rest.
`plugins/hello` shows most of them in the smallest plugin.

## Naming

- A plugin is a whole area of the organization's work, named as a company names the function, in the words an English-speaking business uses (HR, CRM, Finance), with its key the short lowercase word (`hr`, `crm`, `finance`); a feature within an area (leave, attendance) is a command, a page or a skill of the plugin, not a plugin.
  The one plugin that is not an area is `messenger`, what every area shares: how people are told outside the console and how they answer there ([ADR-0008](../adr/messenger.md)).
  The console's tab groups (`people`, `customers`, `money`, ...) stay the console's plain words, and a group with one plugin shows the plugin's name as its tab.
- The directory is the key: `plugins/<key>/`, with `console-plugin.json` saying the same `key`.
  The key's rules and the reserved words are the contract's.
- The package is `@skillcdn/console-plugin-<key>` ([ADR-0002](../adr/repository.md)), MIT, an ES module, with `repository.directory` naming `plugins/<key>`.
- Collections, commands, queries, events, roles and pages are named as the contract spells a key, settings as it spells a setting (`daysPerYear`); a command is a verb or a noun an agent would type after `console plugin <key>`, and never one of the words the command keeps for itself.
  Where a plugin serves several services of one kind, what is one service's alone carries its name first (`slack-connect`, `discord-connect`) and what serves them all has none (`route`), so that the next service renames nothing ([ADR-0043](../adr/messenger.md)).

## The design

A plugin's design is the table of phase 1, and the manifest and the tests are read against it: one row per thing the feature does, with who starts it and what it is in the plugin, a command, a query, a hook, a job, a page or an endpoint.
A capability without a row that needs it is not in the manifest; a row without a test is not done.

- **The table is in the README**, and a row is a clause a cell: what the thing is, never how it works.
  How it works, what it refuses and what its tests prove stand under the row's own heading, in the section the row's last cell names.
- **Beside the rows**, a section each: the collections with their fields, indexes, owner and readers; the roles; the capabilities, each with the sentence the administrator consents to; the board (`needs`, the defaults);
  the settings; the menu group, the pages and the widgets; what the plugin offers other plugins ("Between plugins"); and who reads what, a row for each door the data leaves by ("Who reads what").
- **A row's section ends with its tests**, a line that begins `Tests:` and says what they prove and what they refuse, so that a change to a row finds what holds it.

## A plugin's README and the pages of its design

A plugin's README is its map: read by whoever installs or enables the plugin, and first by whoever changes it.
In this order, so that a reader of one knows where to look in the next:

1. The title and a paragraph saying what the plugin does and for whom.
2. **The design**: the table of rows (above), and under it **Who reads what**, which stays in the README since its test reads it there.
3. **Where things are**, the table of files, with the pages of the design among them.
4. **Enabling it**, what the administrator does, which the hand-over task quotes: the capabilities consented to, the board project made or chosen and the projects the plugin is on, the settings to fill and the secrets to set, the roles and who gets them, and where the skills are once it runs (`console plugin <key> skills`).
5. **What the deployment must provide**, where the plugin asks it: `CREATEROLE` for `storage:sql`, the hosts of `outbound`, a bound on the files; and the version of the console it is built for.

A small plugin says the rest of its design in the README too, as `plugins/hello` does.
Once the README would pass 16 KiB, where `pnpm check` says it is growing long (it fails past 24 KiB, as each page does), the rest stands on pages of the plugin's `docs/` folder, which the package ships, a page a subject: the rows of one part of the work together (a request and its approval, what a member is told), the records, the roles and capabilities, the contract with other plugins, the pages.
A page begins by saying what it covers and when it is read, and each row of the table is a section of one page, under a heading that begins with the row's own words.
A change reads the README and the page of what it changes, and nothing is said on two pages ([docs.md](../agreement/docs.md#one-fact-one-place)).
A test that reads the design (`readers.test.ts`, `skills.test.ts`, a plugin's `contract.test.ts`) reads the file that says it, and fails when the section it reads is gone.

## A plugin's AGENTS.md

Beside the README, the `AGENTS.md` of the plugin's folder holds what working on it asks ([ADR-0022](../adr/repository.md)):
**Working on it**, the commands from the repository's root, and **Gotchas**, what was learned the hard way of this plugin alone, a gotcha of every plugin's going to [the agreement's page](../agreement/gotchas.md).
It is read before anything in the folder changes, so it stays within the bound `pnpm check:agents` holds; a part of it one kind of work needs moves to a page beside it, linked with when to read it.

## Commands and queries

What an agent reads of a plugin is paid for in its context on every task, so each layer says its own part and no more.

- A command's `about` is printed for every command each time an agent reads `console plugin <key>`: one clause of what it does, at most 90 characters.
  What an argument takes, what it is unless said and when it is refused go on the argument's `about`, which `help <command>` prints, and in the skills.
- A query answers what is read, shaped by hand: never whole records, whose envelope is the console's and is read with `console plugin <key> records`, and never a field twice.
  A list answers ten or twenty lines unless told otherwise, and a page says how many it wants.
  What only a page or a rare caller needs comes behind a flag (`balance --buckets`).
- A boolean flag turns something on, and is off unless given: a flag that is on unless said cannot be said from the command line.
  What must be said both ways is `on|off`.
- A command that makes something says its id in `text`, and whatever the next step needs (`announcement-picture` says the line to write): `data` is for `--json` and the pages, and an agent should not need it to go on.
- A positional that names a record is `<id>`, and a flag the caller's role does not allow is refused, never left unread.

## Languages

Every plugin speaks the languages the repository speaks: English first, and Korean beside it today ([ADR-0004](../adr/repository.md)).
The list is `LANGUAGES` in `scripts/check-plugins.mjs`, and a language is added when the console's pages speak it: its tag goes into the list, every plugin's manifest gains its entries, every `words.ts` a pack and every skill a translation, in one change, since the check refuses a plugin that lacks one.

- Every language map of the manifest has every language of the list: the plugin's `name`, `description` and `agentNote`; each role's, setting's, option's, page's and widget's `name` and `description`; a declared menu group's `name`; the board's `defaults`.
  The console shows them in the person's language, English where it has none.
- The pages' words are in `src/web/words.ts`: a type `Words`, one constant per language with the same keys, the constants gathered in `PACKS` by tag, and `wordsFor(language)` choosing the tag's pack, else its primary subtag's (`ko` for `ko-KR`), else English, from `frame.context.language`.
  Nothing a page shows is a literal in `index.ts`.
  Dates and figures are formatted with `Intl` for that language.
- A command's `text` is for the people who read the board and for the agent that prints it: in the caller's language (`ctx.language`) where the words matter to people, English otherwise; `data` is for `--json` and the pages.
  A `PluginError`'s message reaches the person as it is written, so it is in the caller's language too.
- What a plugin writes on the board for people, a decision, a task, a comment, is one text, in the language of whoever it is for (the console's ADR-0065):
  `ctx.console.people.get(id)` says a person's `language`, `null` until the pages have seen them, where the workspace's language stands in once an administrator set one (`ctx.console.workspace().language` with `languageSet`, the console's ADR-0081), else the caller's; of several who may answer, the first.
  A job writes for the people who hold the role it writes for.
- A Korean sentence that carries a name, a title or a field writes its particle in the one form the word takes, as the console's own Korean does (the console's ADR-0137): `asObject` (을/를), `asSubject` (이/가) and `asWay` (으로/로), from `@skillcdn/console/plugin` in the server module and from `@skillcdn/console/plugin/web` on a page, bundled with the plugin.
  Never both forms, "을(를)", which `pnpm check` refuses; a name as the topic (은/는), which the helpers do not give, is said another way, as the subject or with "에는".
  A word the plugin itself writes keeps the one form it takes ("3일을").
  Each plugin's `words.test.ts` reads every Korean text of its words for both forms and holds a name of each ending to its form.
- The skills are in English, each with `skillcdn.translations.<tag>` (`title`, `description`) for every other language of the list, and the plugin's `SKILLCDN.md` with `translations.<tag>`; pages a plugin writes on the board (`ctx.console.documents.write`) are in the language of whoever they are for.

## Records, and settings

- Records unless the design shows SQL is needed, as the skill's rule has it: joins across many collections, more rows than a plugin's records may hold, or figures beyond count, sum, the least and the most.
  `storage:sql` is said in the README's "What the deployment must provide".
- A collection's `schema` is `z` from `@skillcdn/console/plugin`; `indexes` are only the fields that are filtered, ordered or aggregated by; `search` only what people search as words; `owner` the field that holds a person's id, with `readOwn` for the roles that see their own; `history` as the contract defaults it, unless the design says the versions are noise.
- A value an administrator decides for the workspace is a setting (a secret, a host, what must be known when the plugin is enabled); what a role of the plugin decides is a record of the plugin, written by a command of that role, since the console's settings page is an administrator's alone; a value per project or per person is a record, linked to the project or owned by the person.
  A plugin never keeps a value in module state.

## Who reads what

A plugin's data leaves it by more doors than its queries, and each is opened to the role whose work needs what is behind it ([ADR-0019](../adr/plugins.md)).
The README's section **Who reads what** has a row for each door that is open, the door and whom it is open to, and `src/server/readers.test.ts`, a copy of `plugins/hello`'s, holds the rows on the records and on the words given to a command to the code.
What goes through each door, and why, is a third cell of the row or, where the design stands on pages, a list on the page of the records, keyed by door.

| Door | Who reads it | What is asked of it |
|---|---|---|
| A collection's records, `console plugin <key> records` and `frame.records` | its `read` roles, whole; its `readOwn` roles, their own; an administrator, all of them. By project only where the record is linked to one | no `read` unless someone reads it there. Where a query answers a holder of the role less than the record holds, the record is closed to the role. Keeping a service is no reason to read what it carries |
| A query, a command's `text` and `data` | its `roles`, as the code answers them | field by field, what this caller may see; what they may not is answered as if it were not there; a refusal says no figure they may not read |
| An event emitted, `ctx.events.emit` | whoever holds **any** role of the plugin, for ninety days (`GET .../plugin-events`), and the plugins with `events:plugins` | the id of one record, or nothing: never a person, a name, a key someone chose or a word someone wrote; nothing at all of what is one person's alone, as a draft is. No query answers that id to who may not read the record |
| The event a command leaves, `plugin.command` | whoever sees the board project, for good; without one, an administrator and whoever ran it | every argument is kept in it: words a person writes are `secret`, and those kept are a row of the README. `arg.markdown` takes `{ ...arg.markdown(...), secret: true }` |
| The board: a decision, a task, a document | whom a decision is for and those above them; the project's members | what they need to answer or to work; the README says who the project's members should be |
| A file | whoever reads its record | a record of its own where the file's readers are not the record's |
| A person named by login, `arg.person` | whom the caller may see; with `anyone: true`, everyone of the workspace for whoever holds a role the operation names by a grant of their own, a team's or a private project's, by the reporting line or as an administrator | `anyone` only where the role works the whole directory, an enrolment say, and the operation names that role: never for the default role, which opens nobody's view. The README names each operation in a row, held by `readers.test.ts` |
| The `api`, for other plugins | a plugin with `plugins:<key>`, under the roles the console gives its call | what the command or the query of the same name answers |
| What leaves the console: a message, a request | whoever is at the other end | what they may read on the console; a channel is everyone in it, and what a producer's own settings keep from colleagues is not said there ([ADR-0020](../adr/messenger-messages.md)) |
| The log, `ctx.log` | whoever runs the deployment | a code, a count, never a person or what they wrote |

- A plugin that holds the whole directory (`people:read:all`, for a hook or a job) reads everyone in a person's call too, which is more than that person sees on a console that keeps its people apart.
  Whatever it shows its caller of the people at large, a calendar, a list, a picker, what a setting of its own opens to "everyone", it reads with `seenByCaller: true`, the people the console shows that member (the console's ADR-0168), and it keeps the whole directory for what it decides itself, as whom a request goes to, who may be someone the requester does not see.
  A hook and a job never ask for it: the console refuses them.
  Where "everyone" is the plugin's own to reach, a notice say, it tells whoever sends it what `ctx.console.workspace().peopleVisibility` says, and decides nothing by it.
  `plugins/hr` does all three (`sightOf` in `src/server/store.ts`).
- What is not kept is read by nobody: a log's line says when, what kind, how it went and why, and keeps whom it reached only while a retry needs them, and which thing it was of only where whoever may open that thing looks into a failure.
- A door is tried as someone who may not, in a test and on the preview before a release ([local-console.md](local-console.md)): a member with no other role, a holder of the role outside a private project, one holder beside what is another's alone, and, where the plugin shows people, a member of a console that keeps its people apart.

## An erased member

The console says that a member was erased once, by their id alone (`console:person.erased`), and answers them to no read afterwards; it reaches none of a plugin's records ([ADR-0040](../adr/plugins.md)).

- A plugin that keeps anything under a person's id has a hook on that event, and the hook removes it for good: every record, put-away ones too, with `remove`, page after page until none is left, and whatever names the member by another id the plugin holds, an account at a service say.
  The hook needs `events:console`, which the manifest declares, and reads the id as data: an event that names nobody does nothing.
- What asks nothing of anybody goes first, and what waits on a service last, so that a service that does not answer keeps nothing but what is its to give back.
  The console tries a hook five times and never again: where the hook's work can fail, a job looks again for whoever something is kept of and the console has no more, and forgets them only on the console's own answer that no such member is there, never because its list left them out.
- What is kept all the same is a row of the design with its reason, a record that is somebody else's too or one the organization keeps, and the page that shows it says "a removed member" in the reader's language, never the id as a name and never a login.
- The tests erase a member who has something in every collection and look at each: what is gone, what stays and why, a second delivery of the event, and an event that names nobody.
  `plugins/hello` shows the smallest of it.

## Capabilities, and secrets

- Every capability in the manifest has a row of the design that needs it, read as the administrator's sentence; `people:read:all` and `projects:read:all` only where a job or a hook, which has no person, must see everyone or every project; `outbound:<host>` names the host exactly, `*.` only where the service's addresses vary; `storage:sql` by the rule above.
- A secret is a `secret` setting: the console puts it into an outbound request (`ctx.fetch` with `secret: { name, as }`) or verifies a signature with it (`ctx.secrets.verify`); the plugin never reads it, logs it, keeps it in a record or writes it in a test.
  Tests pass `createTestContext({ secrets })` and assert on what was sent.

## People decide

- A decision is raised with `ctx.console.decisions.ask`, with options, addressed to the person a setting or the record names (`deciderId`), `about` the record it is for; the command answers `waiting` with the decision's id and the record keeps `decisionId`.
  The plugin learns the answer in `on["console:decision.answered"]`, reads its record first and does nothing when the record already moved, since delivery is at least once; it never answers a decision and never computes what a person must choose.
- What a person may do, their agent may do, through the same command, under the person's roles: a plugin refuses a caller for being an agent (`ctx.caller.agent`) only for a security reason its design states.
  That holds for a decision too: their agent answers it with `console answer`, in the person's name, the console's record names the agent beside them, and a hook reads who answered, not how.
  It is the plugin that never answers one.
- Work left for later is a task on the board project (`ctx.console.tasks.create`), worked by whoever takes it; a plugin changes, closes and comments its own items only.
- A job writes what it did into records and, where people should know, a task, a decision or a page under `plugins/<key>/`; one run of a job at a time is the console's rule, and a job that finds its last run unfinished in the records does the rest, not everything again.

## Between plugins

- What a plugin offers other plugins is its contract ([ADR-0010](../adr/plugins.md)):
  its events, thin, the id of one record or nothing ("Who reads what"); its `api`, each entry the function a command or a query runs, refusing what that one refuses, under the caller's roles as `actorOf` reads them, never a path of its own; and the option keys of the decisions it raises.
  It is written under "The contract", in the README or on the page of the design the README names for it, with the order its events may come in, and a test holds the names and the fields written there to the definitions, as the skills are held.
  A changed meaning is still read by hand, and the section is written with the contract's first consumer, not before.
- A change to the contract is versioned as the plugin is: an addition is a `patch`, and a field, an entry or a kind removed or renamed, or a key changed, goes as anything a release keeps goes, announced on one line of the console and taken away by the release for the next ([stability.md](../stability.md#between-plugins)).
  A consumer names the first version of the producer it reads, a floor and nothing after it, since within a line of the console the contract only grows, and `pnpm check` holds the producer's version here to it.
- A plugin caller acting for a person, once the console passes one, is that person: the same actor, in the person's language, under the roles the console gives the call, refused for coming through a plugin only for a security reason the design states and the README records.
  One acting for nobody is the roles it holds and no person, refused where a person is needed as a job is.
  Who did what through which plugin is the console's record; where a plugin shows it, it keeps the calling plugin's key beside the person.

## Pages

- `src/web/index.ts` begins with `connect()`, renders into `#root`, and speaks to the console through the frame alone: `command`, `query`, `records`, `files`, `navigate`, `download`, `setTitle`, `onEvent`; never `fetch`, a socket or a cookie, which `console-plugin check` refuses.
- Everything a person wrote is set with `textContent`; nothing is rendered as HTML; a form handles its `submit` itself and calls a command.
- **A look is a part of the console's, and a class of the plugin's places it** ([ADR-0013](../adr/plugins.md)).
  Before writing a class, read the console's catalogue of its parts, `node_modules/@skillcdn/console/src/styles/README.md`: each part with its classes, the component that renders it in the console and what it is for (a pane, a head, a row, a badge, chips, a toggle, facts, a calendar, a callout, an empty state, ...).
  The element gets the part's `sc-` class.
  The plugin's own class, `pl-<key>-` (the check refuses others), sits beside it and places it: a rule of the plugin's lays out its own element (`display`, the grid and flex properties, `gap`, `padding`, sizes, `position`, `overflow`, text alignment and wrapping) or says where a part is and how much room it has.
  It gives nothing a look: no `color`, `background`, `border`, `border-radius`, `box-shadow`, `outline`, `font-*`, `line-height`, `letter-spacing`, `text-transform`, `text-decoration`, `opacity`, `filter`, `transition`, `animation` or custom property.
  A script sets a style on an element only for a measure it computed, a width or a place.
- A plugin names the console's parts and tokens alone: an `sc-` class of the catalogue, never one of the console's own pages (`sc-home-*`, `sc-board-*`, ...), which may change in any release; a token (`--sc-*`) that `src/styles/tokens.css` defines.
  Every colour is a tone from the tokens, or a category's (`sc-category-<hue>`, read through `--sc-category-fill`, `-line` and `-mark`) for what tells things apart, a kind or a category; a stylesheet writes none of its own (the check refuses a hex value or a colour function), so that a console's own look reaches its plugins.
- What a plugin's pages still draw themselves is listed by class in `src/web/drawn.json`, and the list only gets shorter: a design pass over a page folds its entries, using the part that is there or proposing to the console a part none gives, and takes them off.
  A class is never added to it to get a look past the check.
  A part the console lacks is proposed there, never drawn here as one of the plugin's own.
- `pnpm check:styles` holds all of the above and says, with each refusal, what to do instead (`scripts/check-styles.mjs`); Claude Code runs it after every file it writes under a plugin's `src/web/`.
  A widget pads nothing of its own, since the console's box does.
  A stylesheet styles only the plugin's own classes, never a console's by a descendant selector (`.pl-hr-panel .sc-input` is refused).
- A page has a head (`sc-page-head`) and each of its sections is a pane (`sc-panel`), with the console's view switch (`sc-subtabs`), facts, avatars (`frame.people.picture`), progress bars and empty states; it pads itself by `--sc-space-4`, and a calendar starts its week on `frame.context.workspace.firstDay`.
  A picture is answered as `{ src, kind }`: an agent account's face takes `sc-avatar-drawn` beside `sc-avatar`, as the console's own pages show one.
- A widget declares the `sizes` it comes in, one of them at most four cells across.
  It lays itself out for the room its frame has, not for the name of its size, since a console may give one size boxes of different shapes.
  It reads that room from the frame's own viewport, on `frame.onSize` and on a resize.
  It fills its box and shows less rather than scrolling.
  A larger box never shows less than a smaller one.
- A change to a page or a widget is looked at on a console on this machine ([local-console.md](local-console.md)) before its commit.
  A page is looked at at a phone's width and on a wide screen, in both languages.
  A widget is looked at in every size it declares.
  A part is looked at by itself, in every variant and state it has, at `/parts` of the console's `pnpm dev`.
  What could not be looked at is reported as not run.
- A page refreshes on `frame.onEvent(["records", "command"])` for what its own plugin changed, and on `["plugin"]` for the events it emitted.
  The first two are written in the plugin's board project alone: a page of another project the plugin is on, a page of the workspace and a widget hear neither, their own commands included, and draw themselves again after each they run.
  A record a job, a hook or an endpoint wrote makes neither, so a plugin emits an event of its own for its frames to read such a change again.
  The logic stays in the server module, so that the command line and the pages do the same thing.
- A bundle holds no secret and imports nothing from elsewhere; a framework, where a plugin chooses one, is bundled, and `@skillcdn/console/plugin/web/react` is there for React.
  What only one page opens, an editor above all, is imported with `import()`, so that `build.mjs` splits it off and a widget does not carry it.

## Skills

- One skill per kind of work an agent does through the plugin, `skills/<key>/SKILL.md` for the main one and `skills/<key>-<work>/SKILL.md` for others, in the SkillCDN Format as the console's own skills are written: a title and a paragraph, the commands as a table of `console plugin <key> <command> ...`, the rules.
- A skill says which command answers which request, the order of the steps and what the help cannot; it does not repeat every flag, which `help <command>` prints.
  Its `description` says what it does and when to use it in a person's words: `console plugin <key> skills` prints it for every skill.
- A skill names this plugin's commands and the console's own (`console decision <id> --wait`, `console report`), never another plugin's; the check reads both.
- The plugin's `SKILLCDN.md` carries the rules every skill of the plugin follows and stands alone: a console serves the plugin's skills from its package, without this repository's root manifest.
  Its description says the jobs the skills do in its first sentence, in 240 characters at most, which is what a client is shown of it; `plugins/SKILLCDN.md` describes the folder of plugins in one sentence, by which SkillCDN tells a connecting client the kinds of work the pack has skills for, and it names a new plugin's work when one is added.

## Tests

- One test per row of the design, against `createTestContext` from `@skillcdn/console/plugin/testing`, with the collections the plugin declares: what the row does, what it refuses (a schema it does not fit, a role it lacks, a record another owns), what it tells people.
  `as(caller)` runs the same records as another person; `emitted` and `logged` say what the plugin said.
- Every argument and schema has its hostile inputs: too long, too deep, malformed, what an agent could send on purpose.
- Every door is tried as someone who may not read what is behind it ("Who reads what"), and what is answered to who may is held by its keys, so that a field added later is a decision.
- `src/server/readers.test.ts` is `plugins/hello`'s and stays so, until two that differ make it worth sharing.
- `src/check.test.ts` is the template's and stays so: the package built and read as a console reads it, and the notices of what its bundles hold as the build wrote them.
  `plugins/hr/src/server/skills.test.ts` holds every command line a skill names to the definitions; a plugin with commands of its own takes a copy, until two make it worth sharing.
- No network, no database, nothing of a console running in a test; a console of this machine is for a person's eyes ([local-console.md](local-console.md)).

## Versions

- Each plugin is versioned on its own under semver ([ADR-0006](../adr/repository.md)): `patch` for a mend or an addition; `minor` where whoever installs does something first, and for the release that adopts the console's next line; `major` waits for the console's 1.0.
  The consoles a plugin runs on are its manifest's `console` range, one line of the console to its end.
- A published plugin keeps what its users count on ([stability.md](../stability.md), [ADR-0038](../adr/releases.md)): a name is added freely, and taken away, renamed or given another meaning only as that page says, announced a line of the console ahead.
  Its `surface/plugin.txt` holds every name it declares; a change to one writes it again with `pnpm surface:write`, in the same change ([ADR-0039](../adr/releases.md)).
- A change to the shape of a record raises `dataVersion` with an entry in `upgrades`, in the same change, and the changeset says so.
  An upgrade reaches the records through `ctx` as a job does, is safe to run again, and has a test.
  The code reads a record of the version before as well, since a plugin whose upgrade failed on a deployment is loaded all the same and only said to be behind.
- `@skillcdn/console` and the shared tools come from the catalog, as `catalog:`; a plugin pins nothing of its own ([ADR-0003](../adr/repository.md)).

## Dependencies

- Everything a plugin imports is bundled by `build.mjs`, so every import is a `devDependency` and `dependencies` is empty; a deployment installs the package with no scripts and without dev.
- Permissive licenses only for what a bundle pulls in, since it ships into an image (`pnpm check:licenses` reads the bundles' metafiles), and a reason in the commit message for each new one; a dependency that brings install scripts, a native addon or a network of its own does not belong in a server module, which the host would refuse.

## The server module

- `definePlugin(...)` is the default export; every collection, command, query, endpoint and job is also exported by name, for the tests.
- No module-level state: the thread is started afresh after a fault, and the state is in records.
  No `console`; `ctx.log`.
  `ctx.now()` for the time.
  A refusal in the plugin's own words is `throw new PluginError(code, message)`.
- Imports only what the host allows: no `node:net`, `node:http`, `node:fs` beyond the plugin's own directory, `node:child_process`, `node:worker_threads` or `node:vm`; `console-plugin check` names what the host refuses.
