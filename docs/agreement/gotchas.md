# Gotchas

What was learned the hard way, here or on a console, and holds for every plugin; one of a single plugin is in the `AGENTS.md` of its folder.
Read before giving up on a tool that fails here, and add what you learn.

- A system Node.js older than 24 is fine for pnpm scripts, which run on the pinned runtime, but `npm` and `npx` inside this repo refuse to run (`EBADDEVENGINES`).
  Use pnpm.
  The corepack shim of Node.js 22 cannot start pnpm 12 (it looks for `bin/pnpm.cjs`, which pnpm 12 ships as `pnpm.mjs`): `npm install -g corepack` or `npm install -g pnpm@latest`, or run the cached `pnpm.mjs` with `node` meanwhile; `turbo` and the license check call `pnpm` from `PATH`, so a shim that works must come first there.
- Biome formats Markdown from 2.6 on, and its formatter does not know YAML front-matter: it flattened the nested keys of `SKILLCDN.md` and of a skill, which `skillcdn check` then refused as duplicate keys.
  `biome.jsonc` turns its Markdown formatter off, as the console's does; keep it so.
  From 3.1 on, `changeset version` formats what it writes with the formatter it finds, Biome here, by `pnpm exec @biomejs/biome`, which pnpm refuses (the binary is `biome`), and the release's version step failed so: `.changeset/config.json` says `"format": false`, which writes the changelogs as before.
- The registry serves a version some minutes after the release's Publish job succeeds: until then it answers "version not found", and the release workflow reads that too.
  A push to `main` in those minutes runs the release again, which takes the versions just released for unpublished, publishes them again and fails, as it did after hr 0.10.0 (the registry refuses a version it has, so nothing changes).
  After merging a version pull request, push again only once `registry.npmjs.org/<package>/<version>` answers each version; a red run of that kind goes green at the next push.
- `pnpm exec` and `pnpm run` at the root install a workspace package's dependencies on the way when they are missing, as they did when `plugins/hello` appeared: run `pnpm install` after `console-plugin init`, so that the lockfile is written on purpose and committed with the plugin.
- A command and a console go together within one line of versions, as a plugin and a console do: a console answers a command of the line before with `client.outdated`, which every `console` call of this machine then prints, the board's included, and `console whoami` names both versions.
  Update the machine's command to the console's version, `npm install -g @skillcdn/console@<version>`, run from outside this repository, where npm refuses to run.
- `pnpm check` holds every `console <word>` a skill or a README names to the command of the catalog's console.
  A console whose command puts a word under another, as `follow` and `mute` went under `task`, fails the check when the catalog moves: the skill moves in that change, with its plugin's range of consoles and a changeset.
- A plugin with `people:read:all` reads everyone in a person's call too.
  What it shows a member of the people at large is read with `seenByCaller: true`, which a hook, a job and a plugin as itself are refused.
  The test context answers every caller alike and cannot tell who calls: a test says whom the console shows before it runs as them, as `apartFor` does in `plugins/hr/src/server/test-fakes.ts`.
- `console-plugin init` refuses a directory that exists and is not empty; without `--package`, `--repository` and `--languages` it names the package `console-plugin-<key>` and writes `en` alone, and with `--languages en,ko` it writes the Korean as the English words, for the author to translate:
  the adaptation in [docs/guide/adding-a-plugin.md](../../docs/guide/adding-a-plugin.md) is what changes after it.
- The console's preview (`pnpm dev:plugins --plugin <dir>`) copies what the plugin ships when it starts: after a change, build the plugin and start the preview again.
  It serves the bundles uncached, and answers as the console's own version, so that `console login --url <its address>` works against it.
  It needs the console's checkout built (`pnpm build` there) and its compose database up, and it holds the pages' addresses from when it starts: after a new build of the console, start it again too.
  It runs the plugins' hooks and jobs in its own process, so that a decision answered there reaches the hook within seconds.
  It starts with an invented organization's work on every page, and `pnpm dev` there is the same console behind Vite with `/parts`; both answer at `http://127.0.0.1:<port>` alone, and a browser that opens `localhost` signs nobody in and sees every frame empty.
- On Windows, stopping a preview an agent started in the background leaves its process tree running and its port taken: end the tree with `taskkill /PID <pid> /T /F`.
  A forced stop skips the preview's own cleanup, so the database it made, `console_test_<id>`, is dropped by hand; the console's own databases are left alone.
- `console-plugin check` reads `dist/`: build first, or run the plugin's tests, which build it themselves.
- `console-plugin check` reads a bundle for imports by their shape, so that a string that ends in the word `from`, with another string after it, reads as an import from elsewhere and fails the check: reword the string.
- A plugin's stylesheet styles only its own classes, as a descendant selector too: `pnpm check` refuses `.pl-hr-panel .sc-input`.
  Give the element a class of the plugin's beside the console's, and style that.
- A frame has no dialogs: `alert`, `confirm` and `prompt` do nothing there, and a page asks its questions in the page.
  A link to the web opens in a new tab through `frame.open(url)`, which opens it from the frame itself and is refused without a recent press in the frame: call it in the press's own handler, before any `await`.
  An address on the console's own origin is followed in place by its path with `navigate`, the origin read from `ctx.console.workspace().url`, as `consolePathOf` in `plugins/hr` does.
  Nor does a frame have the clipboard's interface, or `localStorage`, its origin being opaque.
- A person's call raises a decision in the plugin's board project whether the person may see the project or not, but writes a task or a document there only for someone who may see it, and `decisions.get` for a person answers only a decision that reaches them.
  A plugin writes its tasks from a job or a hook, as `plugins/hr` keeps the task a request leaves as a chore for its daily job, and a page offers a decision's address only where the console shows it the decision.
- Every run of a command leaves an event, which every open frame of the plugin on a page of that project hears, so a command is not for what happens on each read: no marking as read, no counter of views.
  A query writes nothing.
  A frame on a page outside a project hears none of them, its own commands included, only what the plugin emitted: such a page draws itself again after a command it ran.
- What a plugin emits (`ctx.events.emit`) is answered, data and all, to whoever holds any role of it, ninety days back (`GET .../plugin-events`), and a role that is the default is everyone's; and every command's arguments stay in the board project's feed for good.
  Neither shows on a page, and a test of the queries passes: an event is a record's id, and words a person writes are `secret`.
- A frame's policy leaves a `style` attribute unread, in a document the frame parses too, so an editor's rules on styles see nothing of what is pasted: read the attribute's text in a `DOMParser` document first, as `plugins/hr` does.
- `console-plugin check` reads `dist/web/index.js` alone: what `build.mjs` split off into `chunks/` is held by the frame's policy and not by the check.
- A record holds 64 KiB and a Korean character takes three bytes of it: bound a text by what it comes to in bytes, not by what fits in English.
- A workspace with no time zone reaches a plugin as `UTC`, so that its today, its notice times and a job's `at` run on UTC with nobody having said so; `timeZoneSet` on `ctx.console.workspace()` says whether anyone did.
  A plugin that asks for a time names the zone beside it, as `plugins/hr` does, and says so when it is unset.
- `arg.day` refuses a day the calendar does not have, but an `api` call's input is no argument: a day there is checked with the plugin's own `isDay`, in the input's schema.
- A refusal of the console's own reaches a plugin's call on `ctx.console` by its own code only where the contract lists it (`CONSOLE_REFUSALS`: `project.archived`, which `archivedBoard` in `plugins/hr` reads); any other refusal of what a plugin asked of the board (`decision.invalid_decider`, ...) arrives as `plugin.invalid_args`, its code first in the words.
  The test context refuses a write in a project given in `console.archived` as a console does, and throws any other refusal only as the test says: try that one on a console of this machine.
- A command's and a query's `about` is one line of at most 200 characters: `defineCommand` throws when the module is imported, and every test of the plugin fails with it.
- The front-matter of a `SKILL.md` or a `SKILLCDN.md` is YAML: a plain value with `: ` in it, or one that starts with `[`, `{`, `&`, `*`, `!`, `%`, `@` or a backtick, reads as something else, and the skill is skipped or served with half its description.
  Quote such a value.
  `skillcdn check` says so before a push.
- If a tool writes source files for you, check what became of escape sequences: some tools decode them on the way, and an invisible character in a source file is exactly what `pnpm check:text` exists to catch.
  In tests, build such characters with `String.fromCodePoint`.
  On Windows, a long file written through a shell heredoc is truncated past a few thousand characters, `printf` eats a backslash followed by `U` or `u` in a path, and a `node -e` script run through the shell loses the backslashes of a regex it writes (`\d` arrives as `d`); prefer the editor's file tools.
- Turborepo adds a block of its own to `AGENTS.md` whenever it finds that an AI agent is running it.
  `"agentGuidance": false` in `turbo.json` turns that off; keep it off.
- The secret scan in CI (gitleaks) reads the whole history: a test fixture shaped like a private key trips it in every commit it is in.
  Build such a fixture from parts, or generate a key in the test.
- `@skillcdn/console/api` is the console's whole API in one module: a value imported from it puts `@skillcdn/core` and `yaml` among what a plugin's bundle is built from, which `pnpm check:licenses` then lists.
  Import its types alone, write out the few names a bundle needs, and hold them equal by a test, as `plugins/messenger` does with the kinds of notification.
- `skillcdn check` reads a plugin's `SKILLCDN.md` as a nested manifest of this pack, so a plugin's folder is an area of what SkillCDN serves here, its skills included; the root manifest excludes `plugins/hello`, so that the example's skill is not served.
  A console serves the same skills from the plugin's package, without this repository's root rules, so a plugin's own `SKILLCDN.md` stands alone.
  It reads the directory and not git, so it read an agent's worktree under `.claude/worktrees/` as a second copy of every skill until the root manifest left `.claude` out.
- `pnpm check` reads which files there are from git's index (`git ls-files`): a file deleted or moved and not staged fails `check-text-safety.mjs` with `ENOENT`, and a new document or decision page is not checked until it is added.
  Stage the change (`git add -A`) before the check; staging commits nothing.
- A call of `ctx.fetch` ends after ten seconds in all (`plugin.timeout`), and the console refuses one past its rate (`plugin.rate_limited`) or one that failed on its way (`plugin.failed`): the other side said nothing then.
  A catch that takes every error for the other side's refusal tells a person of a fault that is not there; read the console's code first, and let a job try again.
- A picture of the whole page, taken by a script, shows a widget below the fold as the console's spinner or as an empty tile: the console draws a widget's frame once it comes into view.
  Scroll each widget into view and take what is on the screen, or give the browser a window as tall as the page.
- The console speaks to a person in the language it keeps for them, the one they were first seen in, and not in the browser's: a script that wants a page in Korean sets it as the person does on their menu, `PATCH /api/v1/me` with `{ "language": "ko" }` from the signed-in page.
- A sign-in of the command at a console of this machine is kept apart from the one the machine holds by giving it a configuration directory of its own (`XDG_CONFIG_HOME=<a temporary directory> console login --url <the preview's address>`), run from outside this checkout, whose binding names another console.
- The test context's `update` reads the record's version, awaits the schema's check and only then writes, so two calls made at once in a test both pass a write with `baseVersion`, where the contract has a console refuse one (`plugin.conflict`, the record having moved on).
  A test of two calls at once so tries what the plugin does after that write, and never the write: `plugins/hr` lets the later of two ledger lines step back, and where a test needs one call to come between two writes of another, it holds the write, as `heldOnce` of `plugins/hr/src/server/test-fakes.ts` does.
