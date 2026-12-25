# Writing code and tests

Read before you write code or a test, or add a dependency, in any plugin; the `AGENTS.md` of a plugin's folder adds what is its own.

## Conventions

- **TypeScript:** strict, ESM, `.js` extensions in relative imports, erasable syntax only (no `enum`, `namespace` or parameter properties).
  Named exports only, except the server module's default export of `definePlugin(...)`.
  No `any`; take `unknown` and narrow.
- **A plugin's files** are the contract's package layout, built by `build.mjs` into `dist/`: `src/server/index.ts` exports every collection, command, query and job by name for the tests and gathers them in the default export;
  `src/web/index.ts` begins with `connect()` and takes its words from `src/web/words.ts` by the language the console sends; `src/web/index.css` styles classes prefixed `pl-<key>-` and uses the console's `sc-` classes and `--sc-*` tokens for the look; `skills/<name>/SKILL.md` with `SKILLCDN.md` at the package root.
- **Pages are built from the console's parts** ([ADR-0013](../../docs/adr/plugins.md), [conventions](../../docs/guide/conventions.md#pages), [PRODUCT.md](../../PRODUCT.md)).
  Before writing a class, read the console's catalogue, `node_modules/@skillcdn/console/src/styles/README.md`: a look is a part's `sc-` class on the element, and the plugin's own class beside it only places it.
  What a plugin still draws is listed in its `src/web/drawn.json`, which only gets shorter; a part the console lacks is proposed there.
  `pnpm check:styles` holds it and says what to do instead.
  A changed page is looked at on the preview before its commit, at a phone's width and a wide screen and in both languages; a widget is looked at in every size it declares.
- **Boundaries validate, interiors trust.**
  Every argument is an `arg.*` definer, every record a collection's schema, every webhook body parsed with `z` once at the edge; typed values go inward.
- **Naming:** the directory is the key; the package is `@skillcdn/console-plugin-<key>`; collections, commands, queries, events and roles are keys as the contract spells them, settings camelCase as the contract spells them; kebab-case file names; tests next to the code as `*.test.ts`.
- **Languages:** every word for people in the manifest has every language the repository speaks (`en` and `ko` today; the list is `LANGUAGES` in `scripts/check-plugins.mjs`, and a language is added in one change across every plugin);
  the pages' words come from `words.ts` by language, English for any other; a command's `text` is for the people who read the board and for the agent, in the caller's language (`ctx.language`) where the words matter; the skills are in English with `skillcdn.translations.<tag>`.
- **Errors:** a plugin refuses in its own words with `PluginError(code, message)`, answered as `plugin.<key>.<code>`; never leak internals or the existence of what a caller may not see.
- **Logging:** `ctx.log` only, never `console` (lint enforces it); never a secret, a token or what a person wrote at length.
- **Determinism:** `ctx.now()` for the time, the console's ids for records; a hook reads the record's state before acting, so that a delivery repeated changes nothing.
- **Comments** explain why, not what.

## Testing

- Vitest, with `createTestContext` from `@skillcdn/console/plugin/testing`: records in memory, checked against the schema and the indexes as the console checks them, the console answering what the test provides and refusing the rest.
  No network, no database, nothing running; fast.
- One test per row of the design: what it does, what it refuses (a schema it does not fit, a role it lacks, a record another owns), what it tells people.
  `as(caller)` for the same records as another person; `emitted` and `logged` for what the plugin said.
- Every argument and every schema needs hostile-input cases: oversized input, deep nesting, malformed encodings, what an agent could send on purpose.
- A behaviour is tried at the lowest layer that can prove it: a rule at the rule, and at the command one case that the rule is wired, with every refusal and permission of the command's own.
  What guards a permission, hostile input, private data or deletion stays at every door.
- What holds for every command, query, hook or collection is a table over the module's own list of them, each row tried by every caller who may not open it, so that a new one is tried without anyone remembering to.
- A bound is tried at its exact value and one past it.
  An oversized value that the console's own bound refuses first proves nothing of the plugin's schema.
- A hook or a command that writes in several places is tried failing at each of them and delivered or asked again: nothing said twice, nothing left out.
- A large plugin keeps its tests beside the code they try, and its stand-ins in one `src/server/test-fakes.ts`: typed by the console's exported types, answering what the contract says, ids as ids, and refusing as the console does, with the code, on every call the state refuses.
  A cast hides the difference between a stand-in and the console.
- A test's name promises only what it tries, and cases that differ by a value are rows, so that a failure names its case.
  A refusal is asserted by its code or one phrase, a whole sentence only where the sentence is what is tried.
- A new case is proved by breaking the line it guards, seeing that case fail for that reason, and putting the line back.
  A test taken away names, in its commit, the test that still guards what it tried.
- `src/check.test.ts`, from the template and left as it is, builds the package and runs `console-plugin check` on it: what a console, or a store, would refuse the plugin for.
  It then reads the notices the build wrote, which name the console and say of no package that it came with no license text.
- A console on this machine ([docs/guide/local-console.md](../../docs/guide/local-console.md)) is how the pages and the whole are tried by a person; what could not be tried there is reported as not run, never as done.
  CI makes no live calls.

## Dependencies

- Everything a plugin imports is bundled into its server module or its web bundle by the build, so a runtime import is a `devDependency`, and `dependencies` stays empty: the deployment installs the package with no scripts and without dev, and `scripts/check-plugins.mjs` holds the rule.
  Add with `pnpm add -D --filter @skillcdn/console-plugin-<key> <dep>`; a tool shared by every plugin goes in the `catalog` of `pnpm-workspace.yaml` and is taken as `catalog:`.
- Justify every new dependency in the commit message: why it is needed, maintenance health, install scripts, license.
  Permissive licenses only (MIT, Apache-2.0, BSD, ISC) for anything a bundle pulls in, since it ships into an image: `pnpm check:licenses` builds each plugin's bundles with a metafile and holds every package in them to it, `@skillcdn/console` among them, which is under the Apache License 2.0 from 0.8.0 on.
  A bundle passes those packages on, so the package carries their license texts and notices: the build writes them into `dist/THIRD-PARTY-NOTICES.txt` with the console's `writeNotices`, from the metafile of every bundle it builds ([ADR-0032](../adr/repository.md)); a bundled package with no license text at its root fails the check.
  The development tools stay on the machine that builds and are not held to either.
- Releases younger than three days are not installable (`minimumReleaseAge`); the `@skillcdn/*` packages are excluded as a pattern.
  Bypass otherwise only for a security fix, and say so in the commit message.
- Dependabot proposes the updates ([`.github/dependabot.yml`](../../.github/dependabot.yml)): weekly, in groups (the toolchain; the actions), under a cooldown of the same three days.
  It leaves alone `@skillcdn/*`, since the console's line is adopted by decision ([ADR-0003](../../docs/adr/repository.md)), and the major of `@types/node`, which moves with Node.js by hand.
  A proposal is a change like any other: `pnpm check` runs on it, and it is merged when green.
- Never hand-edit `pnpm-lock.yaml`; resolve conflicts by running `pnpm install`.
