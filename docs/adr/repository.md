# Decisions: the repository

What the repository holds and the shape it proposes, how a plugin is packaged, named on the registry and published, how it is versioned and which consoles it declares, the two languages, what an agent is handed every session, and how the documents and these decisions are written.
What every plugin holds to beyond the console's contract is in [plugins.md](plugins.md), and what a release of one keeps in [releases.md](releases.md).
How these pages are kept is in [README.md](README.md).

## ADR-0001: This repository holds the reference plugins and proposes a shape for a repository of several

This repository holds the reference plugins of the SkillCDN Console: examples that follow the contract and are meant for real use, packaged so that anyone can install them or start a plugin from them.
It proposes a shape for a repository of several, one workspace per plugin with one toolchain, one check and one release workflow around them; a plugin in a repository of its own owes the shape nothing, and a fork keeps what fits.
The contract stays in the console's repository: nothing of it is defined or repeated here, and what a plugin needs of it is proposed there, released there and adopted here by version.
What it asks on top is written as conventions, and a check holds what is mechanical of them, so that a fork inherits the checks with the shape.
Why: the console ships the contract and no plugin, and leaves it to authors whether plugins share a repository ([the console's ADR-0049](https://github.com/skillcdn/console/blob/main/docs/adr/plugins.md)); whoever writes several wants one toolchain and one check around them, and others a reference to start from.
Rejected: the plugins inside the console's repository, where every console would carry every plugin; a repository per plugin, the same toolchain and checks copied as many times and drifting apart; the shape declared the standard, where the contract leaves the choice to authors.
Spec: [repository.md](../repository.md), "One repository, one package per plugin" and "What is shared, and what is not"; [project.md](../agreement/project.md), "Project"; [AGENTS.md](../../AGENTS.md), "Non-negotiables"; [conventions.md](../guide/conventions.md).

## ADR-0002: One package per plugin, published to the registry under one scope and never installed from a tag

Each plugin is one package in `plugins/<key>/`, the directory its key, named `@skillcdn/console-plugin-<key>` and under the MIT License, the license the console's template begins a plugin under ([the console's ADR-0003](https://github.com/skillcdn/console/blob/main/docs/adr/repository.md)).
The release workflow publishes it to the registry from its changesets, through trusted publishing with a provenance attestation, as the console's package is published ([the console's ADR-0007](https://github.com/skillcdn/console/blob/main/docs/adr/repository.md)); a deployment names a version in its own list, and the hand-over to it is a task, never a push into its repository from here.
Nothing runs at install: a package ships what runs, built, with no `dependencies`, since its build bundles everything it imports, and no install scripts.
The example `hello` is private and never published.
Why: a deployment installs a plugin from a list and a lockfile at an exact version, with no install scripts, and a repository of several plugins cannot be installed by a tag; a name under the scope says whose a plugin is.
Rejected: a tag per release of the whole repository, which carries every plugin and nothing built, and of which the registry's `github:` form installs no directory; unscoped names, anyone's to take.
Spec: [repository.md](../repository.md), "One repository, one package per plugin" and "How a plugin ships"; [releasing.md](../guide/releasing.md), "The version pull request, and the publish" and "The install, handed to a deployment"; [conventions.md](../guide/conventions.md), "Naming" and "Dependencies".

## ADR-0032: A published plugin carries the license texts and notices of what its bundles hold

A plugin's package holds `dist/THIRD-PARTY-NOTICES.txt`: for every package its bundles carry code of, the name, the version, the license and the license and notice files that package ships, the console's among them.
The plugin's build writes it beside the bundles with the console's `writeNotices`, from what the bundler says it put into them, as the console's template does; it ships with `dist/` and is never committed.
The license check refuses a bundled package that ships no license text, and the test of the built package, the template's, a build whose file is missing or names such a package.
Why: a package has no `dependencies`, so what it bundles reaches a deployment with nothing that says whose it is, and the licenses of what is bundled ask that their text, and for Apache-2.0 the notices, go with every copy; the console is Apache-2.0 from 0.8.0 ([the console's ADR-0003](https://github.com/skillcdn/console/blob/main/docs/adr/repository.md)) and every bundle holds code of it.
Rejected: a link to each package's repository, which is no copy of the text and moves; the legal comments a bundler keeps, which hold what a source file happens to say and no notice file; the file committed, stale at the first change of a dependency; a script of this repository writing it as the package is packed, a second writer beside the one the template's build calls.
Spec: [repository.md](../repository.md), "How a plugin ships"; [code.md](../agreement/code.md), "Dependencies"; `scripts/bundled-packages.mjs`.

## ADR-0007, ADR-0012: A new plugin is published once at 0.0.0 by an agent, and its first version is the workflow's

A new plugin is published once at `0.0.0`, a placeholder that makes the package exist so that its trusted publisher can be named; the version pull request is merged the same day, the release workflow publishes `0.1.0` through that publisher, and the placeholder is deprecated.
An agent runs every step from a maintainer's machine, and asks for nothing but what a step needs.
The maintainer gives only what proves who they are: the registry's sign-in in the browser and each write's second factor, which never passes through the agent, and no token is made or kept.
Why: the registry names a publisher only on a package that exists, and one that publishes nothing within two days expires, so a publisher named with a first version published by hand would be dead before the second; the first version a deployment installs then has the provenance, the tag and the release of every later one.
Rejected: publishing `0.1.0` by hand and naming the publisher before the second version, a first version without provenance and a release that fails unless someone remembers a step months later; an access token for the first publish or for the agent, a stored credential that can publish, which trusted publishing exists to avoid; the maintainer running the commands, which an agent runs as written.
Spec: [releasing.md](../guide/releasing.md), "The first version of a plugin".

## ADR-0003: Every plugin is built against one version of the console and its toolchain, and they move together

`@skillcdn/console` is taken at one version by every plugin, named once in the `catalog` of `pnpm-workspace.yaml` and taken as `catalog:`, and so are the shared tools; no plugin pins its own.
The console's next line moves the catalog in one change, with every plugin rebuilt and checked against it and its `pluginApi` raised where the contract moved, so that no plugin stays behind; what the move does to the versions is ADR-0006's.
The toolchain is the console's, configured once at the root: pnpm with the pinned Node.js runtime, Turborepo, Biome with the console's rules, TypeScript strict and ESM, Vitest, esbuild and changesets.
Why: a plugin's `console` range ends with a line of the console, whose first release may take from the contract what the line before announced ([what the console keeps](https://github.com/skillcdn/console/blob/main/docs/specs/stability.md)), so every plugin is rebuilt and tried against each line;
plugins that each pinned a console would be checked by different checkers, and a deployment that installs two of them would get two contracts.
Rejected: a version of the console per plugin, two contracts in one deployment and two checkers in one repository; a toolchain of this repository's own, every convention of the console translated once more and the example drifting from the template.
Spec: [repository.md](../repository.md), "What is shared, and what is not" and "The example and the console's template"; [releasing.md](../guide/releasing.md), "A new line of the console"; [conventions.md](../guide/conventions.md), "Versions".

## ADR-0005, ADR-0006: A plugin has a version of its own under semver and declares the consoles it runs on

Each plugin is versioned on its own under semver, from 0.1.0, as a plugin written anywhere is: the number says what changed in the plugin and nothing of the console.
What a `patch` and a `minor` may do to what a release keeps is ADR-0038's, and a `major` waits for the console's 1.0.
The consoles a plugin runs on are its manifest's `console`, a semver range the console holds it to, written to the end of one line of the console; the one console every plugin is built against (ADR-0003) lies inside every range, and a range that moves, to the next line with the catalog or to a later patch a release needs, is a `minor`.
No number is chosen by hand: a new plugin stands at `0.0.0`, and its first `minor` changeset lands it on `0.1.0`.
Why: a reference that follows a rule no plugin written elsewhere can follow is a poor reference, and which console a plugin goes with is said better by a range the console checks, its patch floor included, than by a number whoever installs must know how to read.
Rejected: the console's line as a plugin's major and minor, a rule only this repository could follow, which names no patch floor; one version for every plugin, each released again for another's change; a peer dependency on `@skillcdn/console` as the declaration, which a deployment's install would pull into the plugins' directory; an `engines` key of our own in `package.json`, read by no tool.
Spec: [repository.md](../repository.md), "Versions"; [releasing.md](../guide/releasing.md), "The version: the plugin's own, and the consoles it declares", "A changeset with every change" and "A new line of the console"; [.changeset/README.md](../../.changeset/README.md), "Changesets".

## ADR-0004: Every plugin speaks every language the repository speaks, English and Korean, from its first commit

Every word a plugin has for people is written in each language the repository speaks, English first and Korean beside it today, from its first commit: every language map of its manifest, the words of its pages, from a pack of the plugin's own chosen by the language the console sends the frame, and a translation of each skill, whose rules stay in English.
A command's answer is in the caller's language where its words matter to people.
A language is added in one change across every plugin, and `pnpm check` refuses a manifest's map or a skill that lacks one.
Why: a plugin reaches people in its tabs, its pages and its skills, and one whose tab reads in one language and whose page in another is half a plugin; the console shows a manifest's maps in the person's language ([the console's ADR-0012](https://github.com/skillcdn/console/blob/main/docs/adr/pages.md)) and knows nothing of the words inside a frame.
Rejected: English alone, as the template writes, half a plugin to whoever reads Korean; the console translating a plugin's words, of which it sees the manifest's maps alone; machine translation at build time, since what people read is written by people, as the console's packs are.
Spec: [conventions.md](../guide/conventions.md), "Languages".

## ADR-0022: What an agent is handed every session is short, and a plugin's rules are its folder's `AGENTS.md`

A file an agent is handed without asking, `AGENTS.md` at the root and in a plugin's folder, `CLAUDE.md` and the rules under `.claude/rules/`, holds what every session there needs, and `pnpm check` holds its size with what it imports: a warning past 8 KiB, a failure past 12 KiB or 200 lines.
The root `AGENTS.md`, the working agreement, holds the project in a paragraph, the non-negotiables, the commands every change runs, the workflow and a table of what else to read before which work; the rest is pages of `docs/agreement/`, each saying when it is read, with no summary left at the root.
A plugin's own rules, the commands and what was learned of it alone, are the `AGENTS.md` of its folder, which a rule under `.claude/rules/` points Claude Code to; no folder has a `CLAUDE.md`, and the README keeps the design and what an administrator does.
Why: every session reads such a file whole, and the longer it is the less of it is followed, while most of it serves one kind of work; a plugin's README is published for whoever installs it, and no agent is handed it on opening a file of the plugin.
Rejected: shortening the text where it stood, since what one kind of work needs still costs every session; a `CLAUDE.md` in each plugin's folder, two files to keep equal for two agents; the commands kept in the README beside a folder's `AGENTS.md`, said twice.
Spec: [docs.md](../agreement/docs.md), "What an agent is handed stays short"; [AGENTS.md](../../AGENTS.md), "Read when the work calls for it"; [conventions.md](../guide/conventions.md), "A plugin's AGENTS.md".

## ADR-0031: A fact is said once, a sentence to a line, and a decision is an entry on its area's page

The documents say a fact once and link it, and prose is one sentence per line, a line held to 400 characters and a table's row to 500.
A decision is an entry on the page of its area, edited where it stands, its number kept.
A plugin's README is its map, and the detail of a large plugin's design stands on pages of its `docs/` folder, a page a subject.
`pnpm check` holds the lines, the rows, and every cited number to one heading.
Why: an agent that reads or changes a decision or a plugin's design reads one page of what holds now, in place of a chain of records and a whole README, and a search answers with a sentence; measured in the main repository, questions about decisions cost about a fifth less and failed lookups fell.
Rejected: one never-edited file per decision, with supersede marks and an index, where a reader followed chains to learn what holds and each change wrote a record, an index row and a status line; a bound on size alone, with no division by subject, which says that a page is too long and not where it parts.
Spec: [docs.md](../agreement/docs.md), "One fact, one place", "Lines and tables", "A page is one read".
