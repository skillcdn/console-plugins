# Commands

Every command of the repository, run from its root.
[AGENTS.md](../../AGENTS.md) names the one every change needs; read this before running anything else.

Run everything through pnpm.
Do not use `npm`, `npx` or `yarn`; use `pnpm exec <bin>` and `pnpm dlx <pkg>`.
pnpm pins its own version and downloads the pinned Node.js runtime, so project scripts behave the same on every machine.

| Task | Command |
|---|---|
| Install | `pnpm install` |
| **Verify everything (run before every commit)** | `pnpm check` |
| Build / typecheck / test | `pnpm build` · `pnpm typecheck` · `pnpm test` |
| One plugin | `pnpm turbo run test --filter @skillcdn/console-plugin-<key>` |
| A plugin as a console reads it (`console-plugin check`; its tests run it too) | `pnpm --filter @skillcdn/console-plugin-<key> run check` |
| Lint and format | `pnpm lint` · `pnpm lint:fix` |
| Record what a change means to whoever installs a plugin | `pnpm changeset` (writes `.changeset/<name>.md`; a file written by hand does the same) |
| One check of `pnpm check` by itself | `pnpm check:text` · `check:agents` · `check:lines` · `check:decisions` · `check:licenses` · `check:plugins` · `check:styles` · `check:version` · `check:surface` |
| The record of the names each plugin declares, written again after a change to one | `pnpm surface:write` ([stability.md](../stability.md#how-it-is-held)) |
| Break the paragraphs of a document you wrote into a sentence a line | `pnpm check:lines --write <path>` |
| The number a new decision takes | `node scripts/check-decisions.mjs --next` |
| The README's table of skills, written again from the skills | `pnpm exec skillcdn catalog --write README.md` |
| A new plugin from the console's template | the line under this table, then [adding-a-plugin.md](../guide/adding-a-plugin.md) |
| The pages of a built plugin on a console of this machine | in the console's checkout: `pnpm dev:plugins --plugin <this repository>/plugins/<key>` ([local-console.md](../guide/local-console.md)) |
| The directory a console run as a deployment reads the plugins from, built | `pnpm plugins-dir` ([local-console.md](../guide/local-console.md)) |

A new plugin is written by the console's own command, with what this repository names of it:

```sh
pnpm exec console-plugin init plugins/<key> --key <key> --name "<Name>" --console catalog: --package @skillcdn/console-plugin-<key> --repository https://github.com/skillcdn/console-plugins --directory plugins/<key> --languages en,ko
```

What each check of `pnpm check` holds is in [repository.md](../repository.md#what-the-checks-hold); Claude Code runs `pnpm check:styles` after each file it writes under a plugin's `src/web/`.
On a console's preview, `pnpm dev --plugin ...` serves the same behind Vite, with every part of the console by itself at `/parts`.

Packages compile to `dist/` with esbuild; a plugin's tests build it themselves before checking the package.
Going through `turbo` caches what did not change; calling a plugin's script directly is fine, since no plugin depends on another's output.
