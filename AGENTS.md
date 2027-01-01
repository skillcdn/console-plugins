# AGENTS.md

The working agreement for this repository, for agents and people alike: Codex reads this file directly, Claude Code through `CLAUDE.md`. Keep it short and true: when a rule here turns out to be wrong or stale, fix it in the same change.

It holds what every session needs, within a bound `pnpm check` keeps (ADR-0022); its last section says what else to read, and when.

## Project

The reference plugins of the SkillCDN Console: each an area of an organization's work (HR, CRM, finance) as one npm package a deployment installs and an administrator turns on, worked by agents through `console plugin <key>` and seen by people in the console's tabs, under the console's rule that people decide and agents work. One directory and one package per plugin under `plugins/`, published as `@skillcdn/console-plugin-<key>`. In beta, on console 0.9: [docs/roadmap.md](docs/roadmap.md) says what exists by area, what is in progress and what is next, and [project.md](docs/agreement/project.md) the rest of the project and the map of the repository.

## Non-negotiables

Security

1. **Secrets never enter the repo, logs, tests, fixtures or chat.** No plugin needs any: a secret a plugin uses is a `secret` setting an administrator sets on the console, put into a request or verified by the console where the plugin names it; the plugin never reads its value. Do not read real env or key files (`.env`, `*.pem`, ... are denied in `.claude/settings.json`). If you find a committed secret, stop and tell a maintainer: it must be rotated, not just deleted.
2. **What a person or an agent sends is untrusted data:** an argument, a record, a comment, a webhook's body, what `ctx.fetch` answers, what a page reads. Parse it at the edge with a schema (`arg.*`, a collection's schema, `z`), bound its size, store it as data, never execute it, never render it as HTML: a page sets `textContent`, never `innerHTML`.
3. **The fewest capabilities, the fewest readers, and people decide.** The rule whole, which every capability, every door a plugin's data leaves by and every act for a person answers to: [rules.md](docs/agreement/rules.md).
4. **The host is the boundary, not a convenience.** A server module keeps no state between calls but in records, imports nothing the host refuses, reaches no network but `ctx.fetch` and no file but its own; a hook does nothing twice. `console-plugin check` holds the module to it before an administrator does.

Product shape

5. **One area of work, one plugin.** The rule whole, `messenger` among it: [rules.md](docs/agreement/rules.md).
6. **No business model in code.** No plan names, prices, billing providers or `if (paid)` branches.
7. **The contract stays in the console's repository.** A need in the manifest, in `ctx` or in the command is a change proposed there, released, then adopted here by version. Never copy its code here, never link its workspace, never import a path into it.

Public repository hygiene

8. **This repository is public; operations are not.** Never commit cloud account ids, hostnames, the address of any console, IPs, the organization's own tasks, decisions, people, customers or incidents, or where any of that is kept. Fixtures and examples are invented. `.skillcdn-console.json`, which names the organization's console, stays out (it is ignored).
9. **Do not name other products** as inspiration or comparison in code, docs, commits or PRs. Naming what we interoperate with (a git host, an agent such as Claude Code or Codex, a service a plugin calls) is fine.
10. **Everything committed is in English** (code, comments, docs, commit messages, PR text), whatever language the conversation is in. The exceptions are what people read of a plugin in their own language: the entries of a manifest's language maps and of a plugin's words pack in the languages the repository speaks beside `en` (`ko` today), and the `translations` of the skills and the manifests.

## Commands

Run everything from the repository root through pnpm. Do not use `npm`, `npx` or `yarn`; use `pnpm exec <bin>` and `pnpm dlx <pkg>`. `pnpm check` verifies everything, before every commit; [commands.md](docs/agreement/commands.md) has the others.

## Workflow

**Bound to a console?** When `.skillcdn-console.json` is in this checkout, or `console whoami` names a project, work the task through that SkillCDN console (`console help` says how).

**Before you start.** Read this file and, before you edit in a plugin's folder, its `AGENTS.md`, its `README.md`, the map of its design, and the page of its `docs/` the map names for your change. Check [docs/roadmap.md](docs/roadmap.md) for what is in progress, then what is next, and [docs/adr/](docs/adr/README.md) before questioning a past decision. If a product decision is missing, do not guess: it is the person's, asked at the design checkpoint or added to the roadmap under Undecided.

**While working.** The design first: a plugin's commands, queries, decisions, tasks, hooks, jobs, pages and capabilities, and who reads what, are decided as the table in its README before any code, and shown to the person. Stay inside the task's scope: one plugin per change, no drive-by reformatting, renames or dependency bumps. Prefer the boring solution; add an abstraction when the second use appears, not before.

**Definition of done.**

- `pnpm check` passes.
- New behaviour has tests: one per row of the design, what it does and what it refuses, hostile input included, and every door to new data tried as someone who may not read it; a bug fix starts with a failing regression test.
- A change to a published plugin carries a changeset, written for whoever installs it; a change to the shape of its records raises `dataVersion` with an entry in `upgrades` in the same change; nothing a release keeps goes but as [stability.md](docs/stability.md) says.
- Docs are updated per [docs/agreement/docs.md](docs/agreement/docs.md), in the same change.
- No secrets, no operations details, no business logic (rules 1, 6, 8).
- The change is safe to release on its own: `main` is always releasable and every push may publish.

**Commits and pushes.**

- [Conventional Commits](https://www.conventionalcommits.org/): `type(scope): summary`, imperative, 72 characters or fewer. Types: `feat fix docs refactor test perf build ci chore revert`. Scopes: `repo docs` and a plugin's key for a change to one plugin (`feat(hr): ...`). The body says why. Breaking changes use `!` and a `BREAKING CHANGE:` footer.
- One logical change per commit, and every commit passes `pnpm check`.
- **For now, maintainers commit and push directly to `main`.** Do not create branches or open pull requests unless asked. Run `pnpm check` first, `git pull --rebase` before pushing, keep commits small, and treat a red CI run on `main` as the first thing to fix.
- Never force-push or rewrite `main`, skip hooks with `--no-verify`, or commit build output.
- Keep the `Co-Authored-By` trailer your agent adds, so AI-authored changes stay traceable.

## Read when the work calls for it

| Before you... | Read |
|---|---|
| write or change a plugin | the skill `building-a-plugin` and the contract in `node_modules/@skillcdn/console/` (`skills/building-a-plugin/SKILL.md`, then `docs/specs/plugins.md`, a map to its pages); then [conventions.md](docs/guide/conventions.md), what this repository asks on top, and [rules.md](docs/agreement/rules.md) |
| write code or a test, or add a dependency | [code.md](docs/agreement/code.md) |
| change behaviour, a skill, records or the repository's shape, or write a document | [docs.md](docs/agreement/docs.md): what changes with it, and how one is written |
| run a command other than `pnpm check` | [commands.md](docs/agreement/commands.md) |
| rename or remove what a plugin declares | [stability.md](docs/stability.md) |
| write a changeset, release, or work beside another agent | [sharing-main.md](docs/agreement/sharing-main.md) |
| begin in a fresh checkout, or change the shape of the repository | [project.md](docs/agreement/project.md) |
| give up on a tool that fails here | [gotchas.md](docs/agreement/gotchas.md), and add what you learn the hard way |
