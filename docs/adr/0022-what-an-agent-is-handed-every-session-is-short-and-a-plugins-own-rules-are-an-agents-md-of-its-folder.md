# ADR-0022: What an agent is handed every session is short, and a plugin's own rules are an AGENTS.md of its folder

- Status: Accepted
- Date: 2026-12-07
- Amends the order of a plugin's README in [docs/guide/conventions.md](../guide/conventions.md#a-plugins-readme), which [ADR-0001](0001-this-repository-holds-the-reference-plugins-and-proposes-a-shape-for-a-repository-of-several.md), point 4, made the conventions' page: **Working on it** leaves the README

## Context

`AGENTS.md` had grown to 39 KB, and every session in the repository reads it whole, through `CLAUDE.md` for Claude Code: the more of a session it takes, the less of it is followed. Most of it is needed only for one kind of work (the commands, the conventions of code and tests, the documentation protocol, releasing, the gotchas). The console and SkillCDN met the same and bound what an agent is handed, keeping the rest on pages read when the work calls for them. Here, what working in one plugin asks (its commands, what was learned of it alone) sat in the plugin's README, under **Working on it**, which the registry publishes for whoever installs it and which no agent is handed when it opens a file of the plugin.

## Decision

1. **The root `AGENTS.md` holds what every session needs and no more:** the project in a paragraph, the non-negotiables, the commands every change runs, the workflow, and a table of what else to read before which work. Within 200 lines and 8 KiB, with what `CLAUDE.md` imports.
2. **The rest moves word for word to pages of `docs/agreement/`** (the project in full and the map, rules 3 and 5 whole, the commands, the documentation protocol, code and tests, releasing and sharing `main`, the gotchas), each saying when it is read. No summary of a page is left at the root; the root's table points to it.
3. **A plugin's own rules are the `AGENTS.md` of its folder:** the commands from the repository's root and what was learned the hard way of that plugin alone, read before anything there changes. Codex reads it from the folder it works in; Claude Code is pointed to it by a rule under `.claude/rules/` given by path. No `CLAUDE.md` in a folder. A plugin's README keeps its design and what an administrator does, which people read too.
4. **`pnpm check` holds the bound** (`scripts/check-agent-files.mjs`): a file an agent is handed without asking (an `AGENTS.md`, `CLAUDE.md`, a rule under `.claude/rules/`), with what it imports, warns past 8 KiB and fails past 12 KiB or 200 lines, and the `AGENTS.md` of the folders from the root down to one fail past 32 KiB together.

## Consequences

- A session starts with a fifth of what it read, and reads a page when the table sends it there; a rule that grows past the bound moves to a page, gotchas first.
- A change now names which page it touches: the documentation protocol, [docs/agreement/docs.md](../agreement/docs.md), says which.
- The README a deployment's administrator reads on the registry no longer carries the commands of this repository's root, which meant nothing outside it.
- Rejected: shortening the text where it stood (what is not read every session costs every session all the same); a `CLAUDE.md` in each plugin's folder (two files to keep equal for two agents); keeping **Working on it** in the README beside a folder's `AGENTS.md` (the same commands said twice).
