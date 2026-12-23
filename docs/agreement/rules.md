# The non-negotiables in full

Rules 3 and 5 of [AGENTS.md](../../AGENTS.md), "Non-negotiables", whole: the root holds each by its first sentence.
The other rules are there whole, and hold as much as these.

## 3. The fewest capabilities, the fewest readers, and people decide

**The fewest capabilities, the fewest readers, and people decide.**
Every capability in a manifest has a row of the plugin's design that needs it, and the sentence an administrator reads for it is true of the code.
Every door a plugin's data leaves by (its records, its queries, the events it emits, the arguments a command's event keeps, the board, its `api`, what it sends out) is opened to the role whose work needs what is behind it and to nobody else,
is a row of the README's "Who reads what" ([conventions](../../docs/guide/conventions.md#who-reads-what), [ADR-0019](../../docs/adr/plugins.md)), and is tried as someone who may not read it.
A plugin raises decisions and waits; it never computes an answer and never acts as a person it is not:
where it carries what a person did elsewhere (an answer, a request), it acts in its own name for that person through the console's call for a person, which records the plugin acting for them and bounds it to what both may do ([ADR-0008](../../docs/adr/messenger.md));
and a `console` caller (a job, a hook) acts within the plugin's own projects alone.
What a person may do, their agent may do, through the same command, and a decision's answer through `console answer`:
a plugin refuses a caller for being an agent, or for being a plugin that calls for a person ([ADR-0010](../../docs/adr/plugins.md)), only for a security reason its design states.

## 5. One area of work, one plugin

**One area of work, one plugin.**
A plugin takes over a whole area as a company names the function (HR, CRM, finance), its key the short lowercase word (`hr`, `crm`, `finance`);
the features of one area (leave, attendance) share its people, its board and its records and are its commands, pages and skills, and two areas that share nothing are two plugins, which pass what they share through the console (`plugins:<key>`, `events:plugins`),
never through an import, and what one offers the others is its contract, written in its README and held by a test ([ADR-0010](../../docs/adr/plugins.md)).
What every area shares alike, telling people where they are and hearing them answer, is one plugin too, `messenger`, fed by the others' events and reading them as a principal ([ADR-0008](../../docs/adr/messenger.md)): no plugin speaks to a messenger itself.
Records unless the design shows SQL is needed; a plugin speaks English and Korean from its first commit ([ADR-0004](../../docs/adr/repository.md)).
