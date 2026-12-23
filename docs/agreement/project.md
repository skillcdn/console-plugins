# The project

The project in full and the map of the repository, as [AGENTS.md](../../AGENTS.md) held them before it was bound in size ([ADR-0022](../adr/0022-what-an-agent-is-handed-every-session-is-short-and-a-plugins-own-rules-are-an-agents-md-of-its-folder.md)). Read in a fresh checkout, and before a change to the shape of the repository.

## Project
The reference plugins of the SkillCDN Console: each an area of an organization's work (HR, CRM, finance) as one npm package a deployment installs and an administrator turns on, worked by agents through `console plugin <key>` and seen by people in the console's tabs, under the console's rule that people decide and agents work. One directory and one package per plugin under `plugins/`, published as `@skillcdn/console-plugin-<key>`; and the shape this repository proposes for a repository that keeps several plugins together. [README.md](../../README.md) says what it is, [docs/repository.md](../../docs/repository.md) how it is shaped, [docs/roadmap.md](../../docs/roadmap.md) what exists and what is next.

- **Status:** pre-alpha, on console 0.8 and SkillCDN 0.8. [docs/roadmap.md](../../docs/roadmap.md) says what exists by area, what is in progress and what is next: start there. In short:
  - **`hr`**, published: leave, from a request to its approval by the person's manager and the balance under a policy, and announcements; attendance and the people's records come next, in the same plugin.
  - **`messenger`**, published: Slack, one app in each workspace that takes it, what the console tells each member of sent on to them as they choose, and HR's leave requested and approved in the chat.
  - **`crm`** and **`finance`**, planned, each written as the console's skill `building-a-plugin` writes one, the design first.
  - **The shape:** `plugins/hello`, the console's template adapted here, is the worked example and the smoke test; one toolchain, one check and one release workflow for every plugin. The console's plugin API moves with its line before 1.0, and every plugin is rebuilt against the line it runs on.
- **Shape:** TypeScript monorepo (pnpm + Turborepo), one workspace per plugin, each a complete package as the contract lays it out, with its own version, changelog and skills; nothing shared at runtime; the toolchain and the conventions of the console.
- **Relationship to the console and to SkillCDN:** the contract of a plugin is the console's, `docs/specs/plugins.md` of [`skillcdn/console`](https://github.com/skillcdn/console), which `@skillcdn/console` ships in `node_modules/@skillcdn/console/docs/specs/plugins.md` with the skill `building-a-plugin` that says how one is written. This repository defines nothing of it and repeats none of it; it proposes only how several plugins are kept together ([ADR-0001](../../docs/adr/0001-this-repository-holds-the-reference-plugins-and-proposes-a-shape-for-a-repository-of-several.md)). What a plugin here needs of the contract is proposed in the console's repository (as a task on its board, where this organization has one), released there and adopted here by version: never a copy of its code, never a link into its workspace. SkillCDN serves this repository's documents and skills; nothing about SkillCDN is defined here.
- **License:** MIT ([ADR-0002](../../docs/adr/0002-one-package-per-plugin-published-to-the-registry-under-one-scope-and-versioned-on-its-own.md)). `@skillcdn/console` and the main repository's packages are under the Apache License 2.0 from 0.8.0 on.

## Repository map

```
plugins/
  <key>/        one plugin, one npm package @skillcdn/console-plugin-<key>: console-plugin.json, src/server (the module), src/web (the bundle, and drawn.json, what its pages still draw), skills/ with SKILLCDN.md, the tests, build.mjs; its README carries its design
  hello/        the plugin console-plugin init writes, adapted to the conventions here: the worked example and the smoke test; private, never published, excluded from what SkillCDN serves
docs/           start.md (the page an agent reads first), repository.md (the shape), roadmap.md, adr/ (decisions), guide/ (adding a plugin, conventions, a local console, releasing); served with the plugins' skills
scripts/        the checks that are part of pnpm check, what packing needs (the license), the plugins directory for a console on this machine
SKILLCDN.md     what SkillCDN serves of this repository, the documents and every plugin's skills, and the rules for every skill
PRODUCT.md      who the plugins' pages are for and what they must not break, read by a design session (with .impeccable/config.json)
```

Dependencies point one way: a plugin depends on `@skillcdn/console` and its tools, as devDependencies, and on nothing of another plugin. There is no shared package yet; when two plugins need the same code it becomes `packages/<name>`, a workspace bundled into each plugin by its build, added to `pnpm-workspace.yaml` with an ADR. Each plugin's `README.md` carries its design; read it before editing there.
