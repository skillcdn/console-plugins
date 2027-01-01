# AGENTS.md

What working in `plugins/hr/` asks beside the repository's [AGENTS.md](../../AGENTS.md), read before you change anything here ([ADR-0022](../../docs/adr/repository.md)): the commands, and what was learned the hard way of this plugin alone. Its design, which the code is read against, is mapped in its [README.md](README.md), and the page of `docs/` a row of it names says the rest: read the map, then the page of what you change.

## Working on it

From the repository's root, as every workspace here is worked:

```sh
pnpm install
pnpm turbo run build --filter @skillcdn/console-plugin-hr     # dist/server/index.js and dist/web/
pnpm turbo run test --filter @skillcdn/console-plugin-hr      # the rules, the settlement, the calendars, the module against the test context, and the package as a console reads it
pnpm --filter @skillcdn/console-plugin-hr run check           # console-plugin check: what a console, or a store, would refuse
```

To look at it on a console of this machine, `pnpm plugins-dir` writes the directory a console reads its plugins from, with this plugin in it; [docs/guide/local-console.md](../../docs/guide/local-console.md) says how the console is started with it and the plugin enabled.

## Gotchas

- `ctx.console.people.list()` answers one page of the people, `PLUGIN_LIST_LIMIT` of them, and has no next page: in a larger workspace the directory leaves people out. Nothing is concluded from someone's absence in it (`isWhole` in `src/server/store.ts`): whoever it leaves out is asked of the console by themselves, `people.get`, which answers `null` for nobody but a member erased.
