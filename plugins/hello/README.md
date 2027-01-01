# Hello

The plugin `console-plugin init` writes, adapted to this repository's conventions ([docs/guide/conventions.md](../../docs/guide/conventions.md)): greetings kept as records, a command that greets, a query that reads the latest, a page and a widget that show them, and a skill an agent reads first.
It is the worked example a new plugin here starts from, and the smoke test of the toolchain: `pnpm check` builds, typechecks and tests it, and checks the package as a console would.
It is private, never published, and the root manifest keeps its skill out of what SkillCDN serves of this repository.

The contract is `docs/specs/plugins.md` of the console's repository, shipped in `node_modules/@skillcdn/console/docs/specs/plugins.md`: every field of the manifest, every member of `ctx`, every bound and every refusal is there or on the page it names.

## The design

The table a plugin is read against: a row per thing the feature does, who starts it, what it became and the test that proves it ([building-a-plugin](https://github.com/skillcdn/console/blob/main/skills/building-a-plugin/SKILL.md), phase 1).

| Row | Who starts it | What it is | Test |
|---|---|---|---|
| Greet someone, with the greeting setting's word unless words are given | an agent, for a person; or a person on the page | the command `greet`, writing a record of `greetings`, the person's own by their id, and emitting `greeted` with its id | `greet` keeps the record of the person who greeted and says so; keeps what the console greets with no owner; refuses nobody, a name over 80 characters, no words and words over 200, and leaves neither a record nor an event of any |
| Read the latest greetings | an agent; the page and the widget | the query `latest`, newest first, ten unless said, fifty at most, each with its greeter's name read by their id (`people.get`), "someone" for one the caller may not see, "the console" for its own | `latest` answers the newest first, as many as asked; names a greeter as they are called now, and what it cannot read a name for in words of its own |
| Forget a member the console erased | the console, with `console:person.erased` and the member's id alone | a hook that removes the greetings kept under that id for good, put-away ones too; a greeting someone else wrote to them stays ([conventions](../../docs/guide/conventions.md#an-erased-member)) | a member erased: removes their greetings and nobody else's; does nothing for an event that names nobody |
| See the greetings and greet from the console | a person with the role `greeter` | the page `greetings` at the workspace, and the widget `latest` on the front page, each reading again when `greeted` comes | the package as a console reads it: `console-plugin check` passes |
| Know how to greet through the plugin | an agent | the skill `hello` | `console-plugin check` reads the skills as SkillCDN does |

Records: `greetings` (`to`, `text`, `personId`, and `by` where an older template kept a name; indexed by `to` and `personId`; searched by `text`; owned by `personId`, the greeter's id, none for what the console greets itself; read by `greeter`).
Roles: `greeter`, everyone's.
Capabilities: `people:read`, to show each greeter by their name as it is now; `events:console`, which the hook on `console:person.erased` needs: with no board project, that event is all it brings.
Board: none.
Settings: `greeting`, the word a greeting starts with.
Menu: `operations`.

### Who reads what

Every door the plugin's data leaves by, beside the query above ([conventions](../../docs/guide/conventions.md#who-reads-what)).
`src/server/readers.test.ts` holds the records and the words to the code.
An administrator reads every record, as the console has it.

| Door | Open to | What goes through it, and why |
|---|---|---|
| Records of `greetings` | `greeter` | a greeting, which everyone holding the role reads on the page |
| Words given to `greet` | kept: `text` | a greeting, which everyone may read; with no board project, an administrator and whoever greeted read the command's event |
| The event `greeted` | whoever holds any role, for ninety days | the id of the greeting |

## Where things are

| Path | What |
|---|---|
| `console-plugin.json` | The manifest: what the plugin is and asks, as data, in English and Korean |
| `src/server/index.ts` | The server module: collections, commands, queries, and the hook that forgets an erased member; `definePlugin` is its default export |
| `src/web/index.ts`, `src/web/words.ts`, `src/web/index.css` | The web bundle: the page and the widget, speaking to the console through the bridge, in the person's language |
| `skills/`, `SKILLCDN.md` | The skills an agent reads, in the SkillCDN Format |
| `build.mjs` | The build: two bundles into `dist/`, and beside them whose code they hold, with its licenses (`THIRD-PARTY-NOTICES.txt`) |

## Enabling it

Two capabilities to consent to: `people:read`, which names each greeter on the page, and `events:console`, by which the plugin hears that a member was erased and forgets their greetings; no board project.
Every member holds the role `greeter`, the default; the one setting, `greeting`, has a default and may be left.
Once enabled, the tab Operations shows the page and the front page the widget, and `console plugin hello skills` reads the skill.

## What differs from `console-plugin init`

The adaptation every plugin here goes through after `init`, listed in [docs/guide/adding-a-plugin.md](../../docs/guide/adding-a-plugin.md).
`init` itself writes the package's name, its repository fields and both languages when told (`--package`, `--repository` with `--directory`, `--languages en,ko`), the Korean as English words to translate; what is done here by hand:
the Korean translated, `private: true` and the version `0.0.0` while it is unpublished, the shared tool versions from the workspace's catalog and the `prepack` that ships the license; `tsconfig.json` extending the repository's base; the web bundle taking its words from `src/web/words.ts` by the person's language; and this README carrying the design, with who reads what and the test that holds it.
The code of the server module is the template's, with one hook more: the template keeps a greeter's id and removes nothing when the console erases them, which every plugin here does ([conventions](../../docs/guide/conventions.md#an-erased-member)).
