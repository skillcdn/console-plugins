# The shape of the repository

How the repository is shaped and what its checks hold, kept current with it: when the repository and this page diverge, the page changes in the same change.
The decisions behind the shape are in [adr/repository.md](adr/repository.md).

## One repository, one package per plugin

The console leaves it to a plugin's authors whether a plugin has a repository of its own or shares one with others ([the console's ADR-0049](https://github.com/skillcdn/console/blob/main/docs/adr/plugins.md)), and its skill `building-a-plugin` writes a repository per plugin by default.
This repository is the other choice, for a team that writes several plugins and wants to keep them with one toolchain, one check and one release workflow ([ADR-0001](adr/repository.md), [ADR-0002](adr/repository.md)).
Each plugin is a workspace under `plugins/<key>/`, a complete package as the contract lays one out, and the repository adds around it only what is shared.

```
plugins/<key>/
  console-plugin.json        the manifest, every word for people in English and Korean
  package.json               @skillcdn/console-plugin-<key>; no runtime dependencies; files: dist, docs, skills, SKILLCDN.md, console-plugin.json, CHANGELOG.md
  README.md                  its map: what it is, the design as a table of rows, who reads what, where things are, what enabling it asks
  docs/                      the rest of a large plugin's design, a page a subject (guide/conventions.md); shipped, since the README names its pages
  AGENTS.md                  what working on it asks: the commands from the repository's root, and what was learned of it alone (ADR-0022); not shipped
  SKILLCDN.md, skills/       the skills an agent works it by, in the SkillCDN Format, with their translations
  src/server/index.ts        the server module: definePlugin(...) is its default export, the definitions exported by name for the tests
  src/server/index.test.ts   one test per row of the design, what it does and what it refuses; a large plugin keeps them beside the code they try, and one test-fakes.ts for the stand-ins
  src/check.test.ts          the package as a console reads it: built, then console-plugin check, and the notices the build wrote
  src/web/                   the web bundle: index.ts beginning with connect(), words.ts, index.css with pl-<key>- classes
  migrations/                SQL migrations, with storage:sql only
  build.mjs, tsconfig.json   the build into dist/ with esbuild, the notices of what the bundles hold beside them; the compiler options extending the repository's base
  surface/plugin.txt         what the plugin declares, a line a name, written by pnpm surface:write and held by pnpm check (ADR-0039); not shipped
  surface/released.txt       what its last release declared, written as a release is versioned; not shipped
  CHANGELOG.md               written by the release workflow from the changesets, once the plugin is published; shipped
```

## What is shared, and what is not

Shared, at the root: the toolchain (pnpm, Turborepo, Biome, TypeScript, Vitest, esbuild) and its configuration; the versions of the shared tools and of `@skillcdn/console` in the `catalog` of `pnpm-workspace.yaml`, every plugin taking them as `catalog:` ([ADR-0003](adr/repository.md));
the checks of `pnpm check` under `scripts/`; CI and the release workflow; the license, copied into a package as it is packed; these documents and the root manifest; `PRODUCT.md`, the brief a design session reads for every plugin's pages, with `.impeccable/config.json`.

Not shared: **runtime code**, since a plugin bundles everything it imports and imports nothing of another plugin; one plugin reaches another through the console, calling its `api` with `plugins:<key>` or hearing its events with `events:plugins`, both declared in the manifest and consented to by the administrator.
**Data**, since each plugin's records, files and schema are its own and the console holds every plugin to them.
**Versions**, since each plugin has a version, a changelog and a release of its own.
A shared package: none yet.
When two plugins need the same code (a calendar of working days, a format of money), it becomes `packages/<name>`, a workspace bundled into each plugin by its build, added to `pnpm-workspace.yaml` with a decision's entry.

## How a plugin ships

A plugin is published to the registry as `@skillcdn/console-plugin-<key>` by the release workflow, from its changesets, through the registry's trusted publishing with a provenance attestation ([guide/releasing.md](guide/releasing.md)).
A deployment names the version in the list of its own plugins, builds its image with it and rolls the image out as a release of its own, and an administrator enables the plugin ([deploy/README.md of the console, "Plugins in the image"](https://github.com/skillcdn/console/blob/main/deploy/README.md#plugins-in-the-image)).
Not from a git tag: a tag of this repository would carry every plugin and nothing built, and the registry's `github:` form installs a repository, not a directory of one.
The package carries what runs, its skills and the repository's license, copied beside it as it is packed (`scripts/pack-files.mjs`).
Beside the bundles, in `dist/THIRD-PARTY-NOTICES.txt`, it carries the license texts and notices of the packages they hold, which its build writes with the console's `writeNotices` ([ADR-0032](adr/repository.md)).
The example `hello` is private and never published.

## How a plugin is run while it is written

Its tests run the server module against a context in memory and the package through `console-plugin check`, with nothing of a console running.
To look at the pages, the console's checkout runs its preview with the built plugin installed beside its fixtures (`pnpm dev:plugins --plugin <path>`), nobody's identity provider needed;
to work the whole as a deployment runs it, a console of this machine reads the plugins from `.plugins-dir/`, which `pnpm plugins-dir` writes with what each plugin ships, as the image holds them ([guide/local-console.md](guide/local-console.md)).

## Versions

Each plugin has a version of its own under semver, from 0.1.0, the same rule as a plugin written anywhere else ([ADR-0006](adr/repository.md)), and from beta a release keeps what its users count on ([stability.md](stability.md), [ADR-0038](adr/releases.md)):
`patch` for a mend and for an addition; `minor` where whoever installs does something first, which its changelog entry says first, and for the release that adopts the console's next line, the only one that takes away what was announced; `major` waits for the console's 1.0.
Which consoles a plugin runs on is its manifest's `console`, a semver range in the shape `requires` has, written to the end of one line of the console; a changelog entry says "Needs console 0.9.3 or later." where a release raises the floor.
A change to the shape of a plugin's records raises its `dataVersion` with an entry in `upgrades`, which the console's `migrate` role runs ([the contract, "Lifecycle"](https://github.com/skillcdn/console/blob/main/docs/specs/plugins/host-and-lifecycle.md#lifecycle)).
`@skillcdn/console` is taken at one version by every plugin, the catalog's, inside every declared range; when it moves to the next line of the console, every plugin is rebuilt against it, its `pluginApi` checked, its range moved, and released with a `minor` changeset ([ADR-0003](adr/repository.md)).
What each plugin declares is written down in its `surface/`, and a release is held to what the one before declared ([ADR-0039](adr/releases.md)).
A new plugin's first version, 0.1.0, is its first `minor` changeset landed when it leaves `private`; no number is written by hand ([guide/releasing.md](guide/releasing.md)).

## What the checks hold

`pnpm check` runs them in this order, and CI runs `pnpm check` on every push and pull request, with a scan of the whole history for secrets beside it.

| Check | Holds |
|---|---|
| `biome ci .` | The formatting of code and configuration (Markdown is left as written, since its front-matter is YAML), and the lint rules the console uses: no default export but the server module's, no `process.env` but in the scripts, no `console`, explicit `.js` extensions, no undeclared dependency |
| `scripts/check-text-safety.mjs` | No control or invisible character in a tracked or new text file |
| `scripts/check-agent-files.mjs`, and its own test | Every file an agent is handed without asking, an `AGENTS.md`, `CLAUDE.md` or a rule under `.claude/rules/`, within its size with what it imports ([ADR-0022](adr/repository.md), [docs.md](agreement/docs.md#what-an-agent-is-handed-stays-short)) |
| `scripts/check-doc-lines.mjs` | The documents written one sentence per line: a line of prose within 400 characters and a table's row within 500 ([docs.md](agreement/docs.md#lines-and-tables)) |
| `scripts/check-decisions.mjs` | Every decision that code or a document cites standing in exactly one heading of `docs/adr/`, every `Spec:` line naming a file and headings that are there, an entry and a page within their size ([adr/README.md](adr/README.md)) |
| `scripts/check-licenses.mjs`, and the test of what it reads | Every package a plugin's bundles pull in under a permissive license and carrying its license text, since that is what ships: the bundles are built in memory with a metafile and each input's package read; the development tools are out of scope |
| `skillcdn check` | The root manifest, every plugin's manifest of skills and every skill in the SkillCDN Format as the indexer reads them, and the page the root manifest names as the first an agent reads (`start`) |
| `skillcdn catalog --check README.md` | The README's table of skills, between its two comments, as the command writes it from the skills |
| `scripts/check-plugins.mjs` | What only this repository asks ([guide/conventions.md](guide/conventions.md)): the files a plugin has; its manifest's key, `pluginApi` and both languages; its package's fields; the skills' translations and the commands they name; the stylesheet's prefix and colours; a Korean particle in one form; every link of every Markdown file; its README and each page of its design within a read; its rows in the README and the roadmap |
| `scripts/check-styles.mjs` | The pages built from the console's parts ([ADR-0013](adr/plugins.md)): every `sc-` class a part's in the console's catalogue, every token one the console defines, every rule of a stylesheet placing and giving nothing a look but for the classes of `src/web/drawn.json`, every class styled named, and no script setting a look; each refusal says what to do instead |
| `scripts/check-versions.mjs` | The versions ([ADR-0006](adr/repository.md)): the lockfile's one resolution of `@skillcdn/console`, inside the catalog's range; every published plugin's version a semver, with no `major` asked while its major is 0; every manifest's `console` range, where declared, satisfied by the catalog's console; the version of a plugin here inside the range another plugin reads its contract by; a private plugin otherwise left alone |
| `scripts/surface.test.mjs` | The record of what a release keeps, held to what it says: which names it writes down, and what it asks of a change that takes one away |
| `turbo run build typecheck test` | Each plugin built, typechecked and tested, its tests running `console-plugin check` on the built package: what a console, or a store, would refuse it for |
| `scripts/surface.mjs` | What a release keeps ([ADR-0039](adr/releases.md), [stability.md](stability.md#how-it-is-held)): each plugin's `surface/plugin.txt` saying what the built plugin declares; no line of its last release gone without a changeset that says so behind its mark; `Breaking:` only in the `minor` that adopts the console's next line, naming its announcement; a `minor` where the console's floor, `dataVersion` or a required capability rose |

## The example and the console's template

`plugins/hello` is what `console-plugin init` writes for the key `hello`, adapted as [guide/adding-a-plugin.md](guide/adding-a-plugin.md) lists; the server module is the template's, unchanged.
When a release of `@skillcdn/console` changes the template, the example is written again from it into a scratch directory, compared, and adapted again, so that it stays what a new plugin here starts from.
