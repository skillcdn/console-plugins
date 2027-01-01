# Changesets

A changeset says what a change means to whoever installs a plugin: the bump, and a line or two written for the administrator who enables it and the deployment that installs it.
`pnpm changeset` writes one into this directory; a file by hand does the same:

```md
---
"@skillcdn/console-plugin-hr": patch
---

A leave request may be cancelled before it is approved: `console plugin hr cancel <id>`.
```

Each plugin is versioned on its own ([ADR-0006](../docs/adr/repository.md)), and from beta a release keeps what its users count on ([what a release of a plugin keeps](../docs/stability.md), [ADR-0038](../docs/adr/releases.md)).
A change to a published plugin without a changeset is not released until one is added; a private plugin, the example `hello`, is never versioned or tagged, and a new plugin's changesets wait, pending, for its first version, the `minor` that lands it on 0.1.0 ([docs/guide/releasing.md](../docs/guide/releasing.md), "The first version of a plugin").

## The bump

| Bump | When | What its words say |
|---|---|---|
| `patch` | A mend, and an addition: a command, an argument that may be left out, a field more in an answer, a capability the plugin can go without. | What is mended or new, for whoever uses it. |
| `minor` | Whoever installs does something first: the plugin runs on the console's next line, needs a later console within the line, asks for a capability an administrator did not consent to, or raises `dataVersion`. | First what to do: "Runs on console 0.10.", "Needs console 0.9.3 or later.", "Asks for `files`: an administrator consents again.", "Raises `dataVersion` to 4: going back to an earlier version is by the backup." |
| `major` | Never while the major is 0: it waits for the console's 1.0. | |

A change that moves the shape of a plugin's records raises its `dataVersion` with an entry in `upgrades` in the same change.

## The marks

A paragraph or a list item of a changeset begins with one of these where it speaks of something a release keeps, so that whoever installs reads it first in the changelog:

| Mark | What it begins |
|---|---|
| `Deprecated:` | The announcement, a line of the console ahead: what goes, what takes its place, and with which line it goes. Both ways work until then. |
| `Breaking:` | What the release takes away or changes, and what to do. Only in the `minor` that adopts the console's next line, and it names the release that announced it: `Announced in 0.12.3.` |
| `Security:` | The mend of a fault that could not wait for a line, with what is different for someone who relied on how it was. |
| `Forced:` | What something outside ended: a messenger, another service, or the console sooner than a line. |

```md
---
"@skillcdn/console-plugin-hr": minor
---

Runs on console 0.10.

Breaking: the query `ledger` no longer answers `note`; read `reason`, which has held the same text since 0.12.3. Announced in 0.12.3.
```

## What holds it

The release workflow turns the pending changesets into one pull request that bumps the versions and the changelogs and records what each release declares (`pnpm version-packages`); merging it publishes every plugin that moved, through the registry's trusted publishing.
`pnpm check` holds the versions and the bumps (`scripts/check-versions.mjs`), and what a release keeps against what the one before declared: a name gone, or an argument more that must be given, with no mark, a `Breaking:` in the wrong release and a `patch` where a `minor` is due are refused, each with what to do (`scripts/surface.mjs`, [ADR-0039](../docs/adr/releases.md)).
