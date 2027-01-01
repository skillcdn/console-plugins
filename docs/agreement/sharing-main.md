# Sharing main

Read before you release, write a changeset, or work beside another agent on this machine.

## Releases

**Releases.**
Each plugin is versioned from its changesets and published by the release workflow through the registry's trusted publishing, with provenance: pending changesets become one version pull request, and merging it publishes every plugin that moved.
Each plugin has a version of its own under semver: `patch` for a mend or an addition, `minor` where whoever installs does something first and for the release that adopts the console's next line; `major` waits for the console's 1.0.
A release keeps what the one before declared: what goes is announced behind `Deprecated:` a line of the console ahead and taken away behind `Breaking:` with the next, and `pnpm check` refuses a name gone any other way ([stability.md](../stability.md), [.changeset/README.md](../../.changeset/README.md)).
The consoles a plugin runs on are its manifest's `console` range ([ADR-0006](../../docs/adr/repository.md); `pnpm check` holds it).
A new plugin is published once at 0.0.0, which makes the package exist so that its trusted publisher can be named, and its first version, 0.1.0, is the workflow's ([ADR-0007](../../docs/adr/repository.md), [docs/guide/releasing.md](../../docs/guide/releasing.md)).
An agent runs that first publish from a maintainer's machine, from packing to naming the publisher.
The maintainer gives only what proves who they are: the sign-in, and each one-time code typed into a window the agent opens ([ADR-0012](../../docs/adr/repository.md)).
A deployment then installs the version as a release of its own; the install is handed to it as a task, never done from here.

## Working alongside other agents

- Concurrent tasks on one machine each get their own git worktree (a worktree needs its own short-lived local branch; rebase it onto `main` and push when done).
- Sessions that share one checkout share its index too: commit by path, `git commit -- <paths>`, so that a commit carries its own files and nothing another session staged.
- Hot files (`pnpm-lock.yaml`, the catalog, `docs/roadmap.md`, the root `README.md`, `AGENTS.md`) conflict easily: keep edits minimal and rebase before pushing.
- One plugin per task.
  Do not "fix" another plugin in passing; open an issue or leave a `TODO(#issue)`.
