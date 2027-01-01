# The project

Part of the working agreement ([AGENTS.md](../../AGENTS.md)): read it in a fresh checkout, and before a change to the shape of the repository.
[README.md](../../README.md) says what the repository is for whoever comes to it, [docs/roadmap.md](../roadmap.md) what exists and what is next, and [docs/repository.md](../repository.md) how it is shaped and what the checks hold; this page says what an agent beginning here needs beside them.

## Project

- **What it is:** the reference plugins of the SkillCDN Console, and the shape this repository proposes for a repository that keeps several plugins together ([ADR-0001](../adr/repository.md)).
  In beta, on console 0.9: a release of a published plugin keeps what its users count on ([stability.md](../stability.md), [ADR-0038](../adr/releases.md)), and every plugin is rebuilt for each line of the console ([ADR-0003](../adr/repository.md)).
- **Shape:** a TypeScript monorepo (pnpm and Turborepo), one workspace per plugin, each a complete package as the contract lays it out, with its own version, changelog and skills; nothing shared at runtime; the toolchain and the conventions of the console.
- **The contract is the console's:** `docs/specs/plugins.md` of [`skillcdn/console`](https://github.com/skillcdn/console), a map whose table leads to the page that answers, shipped in `node_modules/@skillcdn/console/docs/specs/` with the skill `building-a-plugin` that says how a plugin is written.
  This repository defines nothing of it and repeats none of it.
- **A need of the contract is proposed there:** in the console's repository, as a task on its board where this organization has one, saying what the plugin's reader should get and why; it is released there and adopted here by version, never as a copy of its code and never as a link into its workspace.
- **SkillCDN** serves this repository's documents and skills ([`SKILLCDN.md`](../../SKILLCDN.md)); nothing about SkillCDN is defined here.
- **License:** MIT ([ADR-0002](../adr/repository.md)).
  `@skillcdn/console` and the main repository's packages are under the Apache License 2.0 from 0.8.0 on.

## Repository map

```
plugins/
  <key>/        one plugin, one npm package @skillcdn/console-plugin-<key>
  hello/        the console's template adapted here: the worked example and the smoke test; never published, not served
docs/           start.md, repository.md, roadmap.md, adr/ (the decisions), guide/, agreement/ (this agreement's pages)
scripts/        the checks of pnpm check, what packing needs, the plugins directory for a console on this machine
SKILLCDN.md     what SkillCDN serves of this repository, and the rules for every skill
PRODUCT.md      who the plugins' pages are for and what they must not break, read by a design session
```

What a plugin's folder holds, file by file, is in [repository.md](../repository.md#one-repository-one-package-per-plugin), and what each document is for in [docs/README.md](../README.md).
A plugin's `README.md` is the map of its design and its `AGENTS.md` says how it is worked on: read both before editing there.

Dependencies point one way: a plugin depends on `@skillcdn/console` and its tools, as devDependencies, and on nothing of another plugin.
There is no shared package yet; when two plugins need the same code it becomes `packages/<name>`, a workspace bundled into each plugin by its build, added to `pnpm-workspace.yaml` with a decision's entry.
