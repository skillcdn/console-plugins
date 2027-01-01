# Decisions: plugins

What every plugin here holds to beyond the console's contract: what it owes the plugins that read it, who reads what it holds, and what its pages may draw.
How a plugin is packaged, published and versioned, and the languages it speaks, are in [repository.md](repository.md), and the one plugin every notification leaves through in [messenger.md](messenger.md).
How these pages are kept is in [README.md](README.md).

## ADR-0010: What a plugin offers other plugins is its contract, and one calling for a person is that person

What a plugin offers other plugins is its contract, written in its design: its events, their kinds, fields and order; its `api`, each entry's input and answer; and the option keys of the decisions it raises.
The `api` offers nothing the commands and queries do not: an entry runs the function a command or a query runs, under the caller's roles, and a consumer that needs more asks for a command or a query, which everyone then has.
A plugin that calls for a person is that person, under the roles the console gives the call, refused for coming through a plugin only for a security reason the design states; one that calls for nobody is the roles it holds and no person.
A test holds the contract to the code, and it is kept as everything a release keeps is (ADR-0038): within a line of the console it only grows, and a consumer names the first version of the producer it reads, a floor alone.
Why: the console gives the pieces and no rule for what a producer owes a consumer; with no path of a plugin's own, a plugin's rules are written once, and a call for a person is refused where the person would be.
Rejected: an `api` of its own for a trusted plugin, where the console's roles are the only trust there is; a shared package for the shape of what plugins exchange and events that carry what a consumer needs, for the reasons ADR-0008 gives.
Spec: [conventions.md](../guide/conventions.md), "Between plugins"; [rules.md](../agreement/rules.md), "5.
One area of work, one plugin"; [hr's contract.md](../../plugins/hr/docs/contract.md).

## ADR-0019: What a plugin holds is read door by door, by whoever its work needs it

Every door a plugin's data leaves by is opened to the role whose work needs what is behind it, and to nobody else: the records, the queries and the commands' answers, the events emitted, the arguments a command's event keeps, the board, the files, the `api`, the log and what leaves the console.
A collection names no `read` unless someone reads it there, an event carries the id of one record or nothing, words a person writes are hidden in the event their command leaves, and what is not kept is read by nobody.
A plugin's README has "Who reads what", a row for each door, which a test holds to the definitions, and each door is tried as someone who may not read it, in a test and on the preview before a release.
Why: a plugin's queries were written and tested to answer what the caller may see, while the console opens other doors to the same data, which show on no page: the records to a collection's `read` role, the events to whoever holds any role, every command's arguments to whoever sees the board project; and what a door let out, a plugin cannot take back.
Rejected: leaving it to review, which read the queries and passed; narrowing the messenger's log to the projects its keeper sees, which hides a failure elsewhere from the only one who would look and needs the project kept.
Spec: [conventions.md](../guide/conventions.md), "Who reads what"; [rules.md](../agreement/rules.md), "3.
The fewest capabilities, the fewest readers, and people decide".

## ADR-0013: A plugin's look is the console's parts, and a class of the plugin's places them

What a plugin's element looks like, its colours, borders, radius, shadow and type, comes from the class of a part in the console's catalogue, on the element; a class of the plugin's own (`pl-<key>-`) beside it places it and gives nothing a look.
A plugin names the console's parts and tokens alone, never a class of one of the console's own pages, which may change in any release.
What a plugin still draws is listed by class in its `src/web/drawn.json`, a list that only gets shorter, and a part the console lacks is proposed there, never drawn here as a part of the plugin's own.
`pnpm check:styles` holds it, and says with every refusal what to do instead.
Why: a check held the colours alone and the rest stood as a sentence, so the pages drew anyway, each class a little like a part the console already has; the console ships its catalogue and tokens with the package ([the console's ADR-0106](https://github.com/skillcdn/console/blob/main/docs/adr/look.md)), and a console's own look, set by its tokens, reaches only its parts.
Rejected: holding the colours alone, as before; a file of parts of our own shared by the plugins, a second look beside the console's that its tokens would not reach; a count that may not rise in place of the list, which lets a new look in for every one taken out and says nothing of which.
Spec: [conventions.md](../guide/conventions.md), "Pages"; [PRODUCT.md](../../PRODUCT.md), "Capabilities and Constraints"; [repository.md](../repository.md), "What the checks hold".
