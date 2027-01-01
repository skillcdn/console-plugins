# Decisions: what a release keeps

What a release of a published plugin keeps of the one before, how something kept is changed, and how that is held to the code.
How a plugin is versioned and which consoles it declares are in [repository.md](repository.md), and what a plugin owes the plugins that read it in [plugins.md](plugins.md).
How these pages are kept is in [README.md](README.md).

## ADR-0038: From beta a release of a plugin keeps what its users count on, and takes it away only with the console's next line

From `hr` 0.12.1 and `messenger` 0.20.0 a release of a published plugin keeps what whoever uses it counts on: the commands and queries with their answers, the contract between plugins, what an administrator set up, and what the plugin holds.
A `patch` takes none of it away; what goes is announced behind `Deprecated:` on one line of the console and taken away behind `Breaking:` by the `minor` that adopts the next, and only the mend of a fault (`Security:`) and what is forced from outside (`Forced:`) come sooner.
A `minor` within a line says first what whoever installs does first.
Why: the console keeps a plugin's contract from 0.9.0 and a plugin's range ends with a line, so the move to the next line is the one moment every deployment already reads a plugin's release; organizations run their work on these plugins, and an agent that learned a command from a skill keeps typing it.
Rejected: semver's own reading of 0.x, under which any `minor` may break and nobody can tell which does; a removal in any `minor` with `Breaking:` first, as before, met between two lines with no warning; a `major` for each removal, which waits for the console's 1.0 (ADR-0006); a promise about the words and the look, which are the console's parts and two languages still being written.
Spec: [stability.md](../stability.md), "What is covered", "Changing something covered" and "What is not covered"; [.changeset/README.md](../../.changeset/README.md), "The bump" and "The marks".

## ADR-0039: What a plugin declares is written down beside it, and a release is held to the record of the one before

`plugins/<key>/surface/plugin.txt` holds a line for every name a plugin declares, printed by `scripts/surface.mjs` from its manifest and its built server module; `pnpm check` fails where the record and the code differ, and `pnpm surface:write` writes it again.
The step that versions a release, `pnpm version-packages`, copies it to `surface/released.txt`, and from then on a line of the last release that is gone, or an argument more that must be given, is refused unless a pending changeset of the plugin says so behind its mark, as is a mark or a bump the record shows to be the wrong one;
what a plugin asks of an administrator is held by the bump alone: asking less takes nothing away.
A plugin with no `released.txt` is held to nothing yet, and the example never has one.
Why: a promise nobody checks is kept until the first change that renames an argument in passing; a file a plugin and a line a name read in a diff, and need no console running.
Rejected: a test in each plugin, the same code copied into every plugin and the example, where one script reads them all alike; the whole description as JSON, which changes with every word a command says of itself and hides a name gone among them;
the fields of each answer in the record, which no definition declares, so the tests and the contract's page hold them; a list naming every line that goes, before a second removal shows the need.
Spec: [stability.md](../stability.md), "How it is held"; [repository.md](../repository.md), "What the checks hold".
