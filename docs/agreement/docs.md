# Documentation protocol

Documentation is part of the change, not a follow-up. A future session starts with no memory of this one; the repository must be enough to continue.

| When you change... | Update in the same change |
|---|---|
| What a plugin does: its commands, queries, records, decisions, hooks, jobs, pages, settings, roles or capabilities | The design table and the administrator's section in the plugin's `README.md`; its skills, read again by hand (`console-plugin check` catches a skill the indexer refuses, never a meaning that changed); a changeset |
| Who reads anything of a plugin: a collection's `read`, what an event carries, an argument hidden or kept, a field of an answer | The plugin's "Who reads what", its tests, a changeset |
| A skill added, renamed or its description's first sentence changed | The README's table of skills, written again by `pnpm exec skillcdn catalog --write README.md`; its row in `docs/start.md`, the page `SKILLCDN.md` names as the first an agent reads |
| The shape of a plugin's records | `dataVersion` and an `upgrades` entry; the changeset says so |
| A plugin added, started, finished or dropped | `docs/roadmap.md`; the table in the root `README.md`; `SKILLCDN.md` where what is served changes |
| A convention every plugin follows | `docs/guide/conventions.md`; `scripts/check-plugins.mjs`, or `scripts/check-styles.mjs` for the pages, where the rule is mechanical; `plugins/hello` where the example should show it |
| How a plugin is worked on, what was learned working on it | The `AGENTS.md` of its folder |
| How a plugin is added, run on a local console or released | The page of `docs/guide/` that says so |
| Who the pages are for, or what a frame allows them | `PRODUCT.md` |
| What an agent is handed every session: an `AGENTS.md`, `CLAUDE.md`, a rule under `.claude/rules/` | Keep it within the bound `pnpm check:agents` holds; what does not fit moves to a page of `docs/agreement/` with when to read it ([ADR-0022](../adr/0022-what-an-agent-is-handed-every-session-is-short-and-a-plugins-own-rules-are-an-agents-md-of-its-folder.md)) |
| The shape of the repository: workspaces, what is shared, the checks | `docs/repository.md`; the repository map ([project.md](project.md#repository-map)); an ADR |
| A decision future contributors might reasonably undo | New ADR in `docs/adr/` (never edit an accepted ADR; supersede it) |
| Build, CI or the release workflow | `docs/guide/releasing.md`; the workflow's own comments |
| You learned a durable gotcha the hard way | [gotchas.md](gotchas.md), or the `AGENTS.md` of the plugin's folder where it is the plugin's own |

One topic, one file. Link to where something is documented instead of restating it; the contract is linked, never quoted at length. Keep docs lean: current facts and decisions, not history or essays. Git history is the changelog. Anything the team needs must live in the repo, not in chat or an agent's private memory; business reasoning, comparisons with other products and operations details belong in private notes, never here (rules 8 and 9).

