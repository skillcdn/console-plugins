# What a release of a plugin keeps

- Status: **In force from `hr` 0.12.1 and `messenger` 0.20.0**, the first releases written down as this page says, for every release whose major is 0.
- Decided in [ADR-0038](adr/releases.md), on the versions of [ADR-0006](adr/repository.md), and held by the record of [ADR-0039](adr/releases.md) and the checks named under [how it is held](#how-it-is-held).

The plugins are in beta, as the console they run on is.
To whoever installs a plugin, enables it, works through its commands or writes a plugin that reads its contract, that means three things:

1. Moving to the next release breaks nothing they use, but for what the release for the console's next line takes away as announced, and [what cannot wait](#changing-something-covered).
2. What is going to change is said a line of the console ahead, and the way it was keeps working meanwhile.
3. A deployment that took a release can go back to the one before, unless the release says first that it cannot.

This page says what that covers, how something covered is changed, and what stays free to change.
It is the promise of the plugins published from this repository; what the console keeps of a plugin's contract is [the console's own](https://github.com/skillcdn/console/blob/main/docs/specs/stability.md).
Version 1.0.0 of a plugin waits for the console's, and this page then says what holds across a major.

## What a version number says

Each plugin has a version of its own, `0.x.y` ([ADR-0006](adr/repository.md)), and its manifest's `console` says which consoles it runs on: one line of the console, to that line's end.

| Step | Example | What it is |
|---|---|---|
| A patch | `0.12.1` to `0.12.2` | It mends and it adds, and takes nothing covered away but for [the two things that come sooner](#changing-something-covered). A deployment takes it without reading further, and goes back to the one before when it wants to. |
| A minor | `0.12.4` to `0.13.0` | Its entry says first what whoever installs does first. It runs on the console's next line, and it alone may take away what a release for the line before announced; or, within a line, it needs a later console, asks the administrator for a capability, a setting or a board project it could do without before, or raises `dataVersion`. |

A console leaves off a plugin whose range does not admit it, so a deployment moves its console to a line and its plugins to their releases for that line together, in one release of its own ([releasing](guide/releasing.md#a-new-line-of-the-console)).

An addition is never a change in this sense: a command, a query, an argument that may be left out, a word more that an argument takes, a field more in an answer or in an event's data, a kind of event, a code for a condition that did not exist, a role, a page, a setting that may be left unset, a capability the plugin can go without.
So a program, and a plugin that reads another's contract, passes over what it does not know.

## What is covered

### The commands and the queries

Of each plugin's commands and queries, however they are called, by `console plugin <key>`, over the console's REST API or from a page: their names; each argument's name, its kind, its place where it is given without a name, the words it takes where it takes a few, and that it may be left out;
the roles that may call each; the fields of what it answers, which `--json` prints, each with its kind; and the `code` it is refused with, `plugin.<key>.<code>`, one code for one condition.
What is printed for a reader is not covered: what a command says of itself, the words of an answer without `--json`, and the message of a refusal.
A program reads `--json` and the code, never the words.

### Between plugins

What a plugin offers other plugins is its contract ([ADR-0010](adr/plugins.md)), written on a page of its own, as [hr's](../plugins/hr/docs/contract.md) is: the kinds of event it emits and the fields of each one's data; the calls of its `api`, each with what it takes and what it answers; and the keys of the options of the decisions it raises.
Within a line of the console the contract only grows, so a plugin that reads it names the first version it needs and nothing after it.

### What an administrator set up

- The roles by their keys, the one a member has by default, and what each may call and read.
- The settings by their keys and kinds: no patch asks for one more to be filled, nor for a board project where none was needed.
- The capabilities: a patch asks for none an administrator did not consent to, since a plugin that does waits, disabled, for consent; one a plugin asks no more, or can now go without, takes nothing from anybody.
- The endpoints by their names, which are in the addresses a service was given to call and to send a person back to.
- The keys of the pages and the widgets, which are in the addresses people kept and on the dashboards they arranged, and the keys of the notices.
- The names of the skills, which an agent's instructions name.

### What a plugin keeps

- What a plugin holds of an organization's work stays through every later release, for as long as its settings keep it: a release carries the `upgrades` from the shape of every release since the first under this promise.
- The collections by name, and the roles that read each.
  A role that comes to read one anew is a line more in the record, seen in the change that adds it, and answers to [the rule of the fewest readers](agreement/rules.md).
- **Going back.**
  A deployment that took a release installs the one it ran before, on the records as they now are, where both have one `dataVersion` and the earlier one's `console` admits the console that runs.
  A field the later one wrote in a record and the earlier does not know stays until the earlier one writes that record again, and is dropped then: what has to outlast the way back raises `dataVersion`.
  A release that raises `dataVersion` is a `minor` and says so first, since the console leaves off a plugin older than its records: the way back past it is the deployment's backup.
  Where a console goes back a line, its plugins go back with it to their releases for that line, on the same condition.

## Changing something covered

Something covered is taken away, renamed or given another meaning in three steps.

1. **A release announces it.**
   Its changelog entry begins with `Deprecated:` and says what goes, what takes its place and with which line of the console it goes; the plugin's page that describes the thing says the same where it describes it, and a command that is going says so where it answers.
2. **Both ways work** in that release and in every later release for that line of the console.
3. **A release that adopts a later line of the console takes it away**: the one for the next line at the earliest, and no release within a line.
   Its changelog entry begins with `Breaking:`, says what to do, and names the release that announced it: `Announced in 0.12.3.`

Two things come sooner than that.

- **The mend of a fault** through which someone could read or do what was not theirs to is released at once, in a patch where that is the next release.
  Its changelog entry begins with `Security:` and says what is different for someone who relied on how it was.
- **What is forced from outside**: a messenger or another service that ends what a plugin used of it, or a console that takes something from a plugin sooner than a line.
  It is announced as soon as it is known, and the entry of the release that follows it begins with `Forced:`.

## What is not covered

- The words written for a person or for a model: what a page says, a message sent to a messenger, the text of a task, a decision or a notice, what a skill says, the help of a command.
- How a page or a widget looks and how it is laid out, and how a message is built at a messenger.
  A plugin's look is the console's parts, which change with the console's pages.
- The numbers that are tuned from release to release: how many a list answers, how long something is kept, how large a text or a picture may be, when a job runs.
  A bound on an argument that becomes narrower is said in the changelog.
- What a plugin keeps for itself: the fields of a record, which the queries answer and the `upgrades` carry, and its jobs and hooks.
- What the package holds beyond what a console loads of it: the layout of `dist/`, the names inside a bundle.
  Nothing imports a plugin's package.
- The example `hello`, which is never published, and the repository around the plugins: its scripts, its checks and its shape, which a fork takes as they are at a commit.
- What a messenger or another service does with what a plugin sent it, and how a deployment is run: whoever operates a console says what they promise of theirs.

## How it is held

- **The names are written down.**
  `plugins/<key>/surface/plugin.txt` holds a line for everything above that has a name: what the manifest asks and offers, every command and query with each argument and the roles, the `api`, the endpoints, the collections with their readers, the events with their fields, the refusals and the skills.
  `pnpm check` prints it again from the built plugin and fails where the two differ, so that a change to a name is seen in the change that makes it; `pnpm surface:write` writes it.
- **What was released is held to.**
  The step that versions a release copies the record to `surface/released.txt`, and from then on `pnpm check` refuses a line of the last release that is gone, and an argument more that must be given to a command or a query it had, unless a pending changeset of the plugin says so behind `Breaking:`, `Security:` or `Forced:`.
  An argument is recorded with its place where it is given without a name, and a command with `for anyone` where it names no role, so that two that change places, and a role that narrows it, are lines gone.
  `Breaking:` is refused in a patch, in a release whose `console` begins on the line the last one ran on, and where its paragraph names no announcement.
- **A `minor` is asked** where the record shows that whoever installs does something first: a later console, a higher `dataVersion`, a capability to consent to, a setting to fill or a board project to give that the last release could do without.
- **The contract between plugins** is held to the code by the producer's test, and a consumer's floor to the producer's version here ([`check-versions.mjs`](../scripts/check-versions.mjs)).
- **The records of every earlier shape** are carried by each plugin's tests of its `upgrades`.
- **What a console would refuse** of a manifest or a server module, `console-plugin check` refuses in each plugin's build.

What no check reads, whoever reviews the change does: that a name still means what it meant, which the tests of the thing hold where they say it; the fields of an answer, which the plugin's tests and its contract page hold; and that a mark speaks of the lines that went.

## Where it is said, and where to ask

Each plugin's `CHANGELOG.md` is the changesets of its releases, shipped in its package and shown with each release on GitHub, and the marks above are read in it, each at the beginning of a paragraph or of a list item ([`.changeset/README.md`](../.changeset/README.md)).
A fix goes into a plugin's newest release, and a deployment gets it by moving to that release; no older release is mended.
[SUPPORT.md](../SUPPORT.md) says where to ask and where to say that something is wrong, and [SECURITY.md](../SECURITY.md) how a vulnerability is reported.
