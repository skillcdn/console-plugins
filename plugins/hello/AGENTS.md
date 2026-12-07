# AGENTS.md

What working in `plugins/hello/` asks beside the repository's [AGENTS.md](../../AGENTS.md), read before you change anything here ([ADR-0022](../../docs/adr/0022-what-an-agent-is-handed-every-session-is-short-and-a-plugins-own-rules-are-an-agents-md-of-its-folder.md)): the commands, and what was learned the hard way of this plugin alone. Its design, which the code is read against, is its [README.md](README.md).

## Working on it

From the repository's root, as every workspace here is worked:

```sh
pnpm install
pnpm turbo run build --filter @skillcdn/console-plugin-hello     # dist/server/index.js and dist/web/
pnpm turbo run test --filter @skillcdn/console-plugin-hello      # the server module against an in-memory context, and the package as a console reads it
pnpm --filter @skillcdn/console-plugin-hello run check           # console-plugin check: what a console, or a store, would refuse
```

To look at it on a console of this machine, `pnpm plugins-dir` writes the directory a console reads its plugins from, with this plugin in it; [docs/guide/local-console.md](../../docs/guide/local-console.md) says how the console is started with it and the plugin enabled.

## Gotchas

- This plugin has the key of the console's own example, `hello`, which the preview enables on its own, so `pnpm dev:plugins --plugin plugins/hello` stops with `the key hello is also the key of console-plugin-hello`. To look at it, copy its `package.json`, `console-plugin.json` and `dist/` to a scratch directory, give the copy another key and package name, and install that.
