# Commands

Every command of the repository, run from its root. [AGENTS.md](../../AGENTS.md) names the two every change needs; read this before running anything else.


Run everything from the repository root through pnpm. Do not use `npm`, `npx` or `yarn`; use `pnpm exec <bin>` and `pnpm dlx <pkg>`. pnpm pins its own version and downloads the pinned Node.js runtime, so project scripts behave the same on every machine.

| Task | Command |
|---|---|
| Install | `pnpm install` |
| **Verify everything (run before every commit)** | `pnpm check` |
| Build / typecheck / test | `pnpm build` · `pnpm typecheck` · `pnpm test` |
| One plugin | `pnpm turbo run test --filter @skillcdn/console-plugin-<key>` |
| A plugin as a console reads it (`console-plugin check`; its tests run it too) | `pnpm --filter @skillcdn/console-plugin-<key> run check` |
| Lint and format | `pnpm lint` · `pnpm lint:fix` |
| Record what a change means to whoever installs a plugin | `pnpm changeset` (writes `.changeset/<name>.md`; a file written by hand does the same) |
| No control or invisible characters in tracked files, new files included (part of `pnpm check`) | `pnpm check:text` |
| Every file an agent is handed without asking (an `AGENTS.md`, `CLAUDE.md`, a rule under `.claude/rules/`) within its size, with what it imports: a warning past 8 KiB, a failure past 12 KiB or 200 lines, or past 32 KiB for the `AGENTS.md` of the folders from the root down to one ([ADR-0022](../adr/0022-what-an-agent-is-handed-every-session-is-short-and-a-plugins-own-rules-are-an-agents-md-of-its-folder.md); part of `pnpm check`) | `pnpm check:agents` |
| Every package a plugin's bundles pull in under a permissive license, found by building the bundles with a metafile (part of `pnpm check`) | `pnpm check:licenses` |
| The manifests and the skills in the SkillCDN Format as the indexer reads them, the README's table of skills what `skillcdn catalog` writes of them, and the plugins in the shape this repository asks (part of `pnpm check`) | `pnpm check:plugins` |
| The README's table of skills, written again from the skills | `pnpm exec skillcdn catalog --write README.md` |
| The pages built from the console's parts: every `sc-` class a part's of its catalogue, every token one it defines, a plugin's class placing and drawing nothing but what `src/web/drawn.json` still lists (part of `pnpm check`; Claude Code runs it after each file it writes under a plugin's `src/web/`) | `pnpm check:styles` |
| The versions: one console in the catalog and the lockfile, every published plugin's version and the bumps the changesets ask, every manifest's `console` range against the catalog's console (part of `pnpm check`) | `pnpm check:version` |
| A new plugin from the console's template, then [docs/guide/adding-a-plugin.md](../../docs/guide/adding-a-plugin.md) | `pnpm exec console-plugin init plugins/<key> --key <key> --name "<Name>" --console catalog: --package @skillcdn/console-plugin-<key> --repository https://github.com/skillcdn/console-plugins --directory plugins/<key> --languages en,ko` |
| The pages of a built plugin on a console of this machine, with nobody's identity provider ([docs/guide/local-console.md](../../docs/guide/local-console.md)) | in the console's checkout: `pnpm dev:plugins --plugin <this repository>/plugins/<key>`; `pnpm dev --plugin ...` for the same behind Vite, with every part of the console by itself at `/parts` |
| The directory a console run as a deployment runs it reads the plugins from, built ([docs/guide/local-console.md](../../docs/guide/local-console.md)) | `pnpm plugins-dir` |

Packages compile to `dist/` with esbuild; a plugin's tests build it themselves before checking the package. Going through `turbo` caches what did not change; calling a plugin's script directly is fine, since no plugin depends on another's output.
