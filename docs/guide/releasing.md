# Releasing

How a plugin's change becomes a version a deployment installs: a changeset with the change, the version pull request the release workflow opens, the publish through the registry's trusted publishing when it is merged, and the install handed to the deployment as a task ([ADR-0002](../adr/repository.md)).
Nothing is published, tagged or installed without the person's word, and the install itself is the deployment's release, planned and started by its people.

## The version: the plugin's own, and the consoles it declares

Each plugin is versioned on its own under semver, from 0.1.0 ([ADR-0006](../adr/repository.md)): the number says what changed in the plugin, nothing of the console, the same rule as a plugin written anywhere else.
Which consoles it runs on is declared in its manifest as `console`, a semver range in the shape `requires` has, written to the end of one line of the console (`">=0.9.0 <0.10.0"`), which a console outside it refuses the plugin by; a changelog entry says "Needs console 0.9.3 or later." where a release raises the floor.
What a release keeps of the one before, and what it says first where it asks something of whoever installs, is [stability.md](../stability.md).
`@skillcdn/console` is one version for every plugin, the catalog's, and that version lies inside every declared range; `pnpm check` holds it (`scripts/check-versions.mjs`).

## A changeset with every change

`pnpm changeset` writes `.changeset/<name>.md` naming the plugin and the bump, with a line or two for the administrator who enables the plugin and the deployment that installs it; a file written by hand does the same ([.changeset/README.md](../../.changeset/README.md)).
`patch` for a mend and for an addition, which a deployment takes without reading further and can take back;
`minor` where whoever installs does something first, said first in its words: the console's next line, a later console within the line, a capability an administrator consents to anew, or a `dataVersion` raised, past which the way back is the backup;
`major` only when a plugin is declared stable, which waits for the console's 1.0.
What a release keeps is taken away only in the `minor` that adopts the console's next line, behind `Breaking:`, after a release for the line before announced it behind `Deprecated:`; `Security:` and `Forced:` begin what could not wait ([stability.md](../stability.md#changing-something-covered)).
A change that moves the shape of a plugin's records raises `dataVersion` with an `upgrades` entry in the same change.
A change that adds, renames or removes a name writes the plugin's record again, `pnpm surface:write`, and commits it with the change ([ADR-0039](../adr/releases.md)).
A private plugin is never versioned, and its changesets wait for its first version.

## The version pull request, and the publish

On every push to `main`, the release workflow (`.github/workflows/release.yml`) looks at what is pending.
With changesets pending, it opens or updates one pull request, `chore(repo): version packages`, that bumps the version and the changelog of every plugin that moved and records what each of them declares as released (`pnpm version-packages`, which writes `surface/released.txt`); a maintainer reviews and merges it.
The changesets of a plugin still private bump nothing, so that the pull request stands open and empty until it leaves `private`; it is left alone.
With nothing pending and a version the registry does not have, it runs `pnpm check`, whatever CI is still saying of the commit, builds every plugin, packs the ones the plan names, and publishes each tarball with `pnpm publish`, from a job that builds nothing and installs with no scripts, through trusted publishing:
no stored token, a short-lived identity the job proves to the registry, and a provenance attestation on every published version; it then makes a GitHub release and a tag per package (`@skillcdn/console-plugin-<key>@<version>`).
No job of the release workflow restores the pnpm store from the cache CI writes, so that nothing CI's tools did reaches what is published.
The registry answers for a new version a minute or two after the job says it is published: until then the version is not found, and `latest` is the one before.

## The first version of a plugin

The registry names a trusted publisher only on a package that exists, and a publisher named there expires unless it publishes within two days.
So the package is made to exist, once, and the workflow publishes the first version ([ADR-0007](../adr/repository.md)).
An agent runs each step below from a maintainer's machine, and nothing more than these steps.
The maintainer is a member of the organization who may publish, and gives only what proves who they are: the registry's sign-in in the browser, and each write's one-time code, typed into a terminal window the agent opens for it, or confirmed in the browser, so that the code never passes through the agent ([ADR-0012](../adr/repository.md)).
`npm` refuses to run inside this repository, so its commands run from a directory outside it, with an npm recent enough to have `npm trust`.

1. In one change, the plugin's `package.json` loses `private: true` and gains `publishConfig: { "access": "public" }` (which `pnpm check` holds).
   Its version stays `0.0.0`, as the adaptation of the template set it, and its pending `minor` changeset, the one that says what the plugin does, lands it on `0.1.0`: no number is chosen by hand.
   Pushed to `main`, it makes the workflow open the version pull request.
2. The agent signs in to the registry with `npm login --auth-type=web` and opens the address it prints.
   The maintainer finishes the sign-in there. pnpm reads the same login.
3. From a clean `main`, up to date with the remote, the agent packs the package here and publishes it from outside this repository.
   The publish asks for the one-time code, so the agent runs it in a terminal window of its own, and the maintainer types the code there:

   ```sh
   pnpm turbo run build --filter @skillcdn/console-plugin-<key>
   cd plugins/<key> && pnpm pack --pack-destination <a directory outside this repository>   # prepack copies the license in; postpack takes it out
   cd <that directory> && npm publish skillcdn-console-plugin-<key>-0.0.0.tgz --access public
   ```

   The registry may keep a stub of its own beside it, `0.0.0-stage`, which is harmless.

4. The agent names the package's trusted publisher: GitHub Actions, the organization `skillcdn`, the repository `console-plugins`, the workflow `release.yml`, no environment.
   It needs one more code, typed in a window as before.
   The registry checks nothing when the publisher is saved: the first publish is what proves it.
   `npm trust list` shows it.

   ```sh
   npm trust github @skillcdn/console-plugin-<key> --repository skillcdn/console-plugins --file release.yml --allow-publish --allow-stage-publish --yes
   ```

5. The version pull request is merged, the same day.
   The workflow publishes `0.1.0` with provenance, a tag and a GitHub release, and from then on every version is the workflow's.
   Where the publisher had expired, it is deleted and named again, and the failed job run again.
6. The agent deprecates the placeholders, outside this repository too, with one more code: `npm deprecate "@skillcdn/console-plugin-<key>@<0.1.0" "A placeholder that named the package; use 0.1.0 or later."`
   No hand-over names a placeholder: the first names `0.1.0`.

A fork repeats this under its own scope and repository.

## The repository's settings

Checked once by whoever administers the repository, and again by a fork:

- About: a description of one or two sentences, the website pointing at the pack's page on SkillCDN (`https://skillcdn.ai/gh/skillcdn/console-plugins`), and the topics `skillcdn`, `ai-agents`, `mcp`, `console`, `plugins` and `typescript`, by which the repository is found, as the console's repository is.
- Actions: workflow permissions read-only (each job declares what it needs), and "Allow GitHub Actions to create and approve pull requests" on, for the version pull request.
- Security: private vulnerability reporting on ([SECURITY.md](../../SECURITY.md)), secret scanning on, Dependabot alerts on; the actions are kept current by `.github/dependabot.yml`.
- Branch protection: none yet, while maintainers push to `main`; the checks are what CI runs on every push.
- The registry: the organization's members who may publish, and the trusted publisher of every published package; once that has published, the package's publishing access set to require two-factor authentication and disallow tokens, which leaves the workflow's identity working.

## The install, handed to a deployment

A deployment installs a plugin by building it into its image from its own list and lockfile, with no install scripts ([deploy/README.md of the console, "Plugins in the image"](https://github.com/skillcdn/console/blob/main/deploy/README.md#plugins-in-the-image)):

```sh
cd plugins       # the deployment repository's list of plugins
npm install --save-exact --package-lock-only --ignore-scripts @skillcdn/console-plugin-<key>@<version>
```

The hand-over is a task on the deployment's board, written as the console's skill `planning-the-board` writes one, or the same words in chat where there is no board: the package and its version, and the consoles it runs on, the manifest's `console` range; how it is installed;
what the deployment must provide, from the plugin's README (`CREATEROLE` for `storage:sql`, the hosts of `outbound`, a bound on the files);
what the administrator does when they enable it, from the same README (the capabilities they consent to, the board project, the projects, the settings to fill and the secrets to set, the roles and who gets them); and where the plugin's skills are once it runs (`console plugin <key> skills`).
The deployment's agent installs it as a release of the deployment, the administrator enables it, and the plugin is proven on that console as it was on the local one: that is the delivery.

## A new line of the console

When `@skillcdn/console` moves to its next line, the catalog in `pnpm-workspace.yaml` moves in one change with every plugin rebuilt and checked against it, `pluginApi` raised where the contract moved, every plugin's `console` range moved to the new line,
what each plugin announced behind `Deprecated:` on the line before taken away behind `Breaking:`, the floor a plugin reads another plugin's contract by (the messenger's `HR_VERSIONS`) raised to that plugin's release for the new line where it reads what that release changed, and a `minor` changeset per published plugin that begins "Runs on console 0.10."
([ADR-0003](../adr/repository.md), [ADR-0006](../adr/repository.md), [ADR-0038](../adr/releases.md)).
A deployment moves its console and its plugins to the new line in one release of its own, since a console leaves off a plugin built for another line.
A patch of the console within the line moves the catalog's patch when a plugin needs what it added, with that plugin's range raised to it and a `minor` changeset naming it, since a deployment on the earlier patch cannot take the release.

## Going back

A deployment that took a release goes back by naming the version it ran before in its list and rolling its image out again, as it installed it.
It works on the records as they are where both versions have one `dataVersion` and the earlier one's `console` admits the console that runs ([stability.md](../stability.md#what-a-plugin-keeps)).
Past a release that raised `dataVersion` the console leaves the older plugin off as failed, and the way back is the deployment's backup, taken before the upgrade as [the console's upgrade procedure](https://github.com/skillcdn/console/blob/main/deploy/upgrading.md) says.
