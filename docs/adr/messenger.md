# Decisions: the messenger

How people are told outside the console: the one plugin every notification leaves through, what a request from a messenger may do, the Slack workspaces and who accepts one, whose an account is, Discord beside Slack, how an account there is proven and which of the two tells someone, who is told of what and in whose words, and what is removed of a member who was erased.
What a message says and carries is in [messenger-messages.md](messenger-messages.md), and what every plugin owes the plugins that read it in [plugins.md](plugins.md).
How these pages are kept is in [README.md](README.md).

## ADR-0008: Every notification leaves the console through `messenger`, which reads what it tells as a principal

One plugin, `messenger`, carries every message a plugin has for people to the messengers an organization uses, each an adapter inside it, and brings back what people do there (ADR-0011): no other plugin speaks to a messenger, holds a messenger's secret or knows its shapes.
A producer emits the thin events it emits for itself; the messenger reads the rest as a principal, under the role an administrator granted it in the producer, and acts for a person through the console's call for one.
What it knows of a producer is one module, written against the producer's contract (ADR-0010), and which kinds go where, in which language and under whose name are its routes.
Why: whoever holds any role of a plugin reads its events, so an event that carried a reason or a balance would tell it to all of them; a new messenger is one adapter and a new producer one module.
Rejected: events that carry everything a message needs, which tell every role holder of the producer what a message says and teach every producer the shapes of messaging; a shared package for the shape of a notification, a package before its second use;
a messenger in each plugin, an adapter and a secret for each; the console as the notifier, since what people are told elsewhere moves at a plugin's pace.
Spec: [messenger's records.md](../../plugins/messenger/docs/records.md), "Capabilities" and "What goes through each door, and why"; [delivery.md](../../plugins/messenger/docs/delivery.md), "A delivery is at least once"; [rules.md](../agreement/rules.md), "5.
One area of work, one plugin"; [conventions.md](../guide/conventions.md), "Naming" and "Between plugins".

## ADR-0043: A command or a query of one messenger carries that messenger's name

What the messenger offers for one messenger alone is named after it: `slack-connect`, `slack-status`, `slack-people`, as `discord-connect`, `discord-status` and `discord-people` are.
What serves every messenger has no such name: `route`, `unroute`, `routes`, `channels`, `notify`, `notices`, `activity`.
A messenger added later takes its own prefix and renames nothing.
The eight that were Slack's from the first release took theirs in 0.20.0, the release the plugin keeps what it declares from (ADR-0038).
Why: one plugin carries every messenger (ADR-0008), so a bare `connect` or `status` no longer says which it serves, and an agent reading the list of commands could not tell Slack's from everyone's; the endpoints were `slack` and `discord` already.
Rejected: Slack's left bare as the first messenger, which reads as the plugin's own and makes the next messenger the odd one again; one command for all with an argument that names the messenger, where the two take different arguments and steps;
the old names kept beside the new for a line of the console, which the promise asks only from the release that begins it; the pages and the collections renamed too, which are addresses people kept and records that would have to move.
Spec: [messenger's connection.md](../../plugins/messenger/docs/connection.md), "Connect Slack"; [messenger's README](../../plugins/messenger/README.md), "The design".

## ADR-0011: A request from a messenger is answered within the request alone, and events bring what others read

Within a request from a messenger, a shortcut, a form submitted or a button pressed, the messenger verifies the signature first and then answers the request and nothing else.
It opens or checks a form for the person who pressed, hands the console what they did through the call and the answer for a person ([the console's ADR-0076](https://github.com/skillcdn/console/blob/main/docs/adr/plugin-permissions.md)), and draws again a message that is the presser's own.
A refusal reaches the presser alone, through the address the request carried.
Nothing anyone else reads is written from the request, no message posted or edited, no thread begun, no channel told: the producer's events bring the hooks and the jobs what to write.
Why: a messenger allows a request a few seconds, and a form opens or is checked only by a call within them; an answer given on the board and one given in the chat must leave the same trail.
Rejected: posting from the request where it would be faster, two paths to one message and a message that depends on which ran; a reply that waits for the hook, past the seconds a messenger allows; nothing written to the messenger within a request at all, by which no form opens.
Spec: [messenger's routes-and-leave.md](../../plugins/messenger/docs/routes-and-leave.md), "Request leave from Slack" and "Approve or reject from Slack"; [decisions.md](../../plugins/messenger/docs/decisions.md), "Answer from Slack a decision told at once".

## ADR-0014: Several Slack workspaces are one app installed in each, and a project is told in its workspace

A console has one Slack app, installed in each workspace from a link whose return is verified by its state alone, random, single-use and expiring, so that whoever installs it needs no account on the console.
Each installed workspace is a connection, a record of the messenger's that names its projects, one the default for the rest: which workspace a project is told in is no setting of the console's.
The bot token is a secret setting that keeps one value per key, the workspace's id ([the console's ADR-0111](https://github.com/skillcdn/console/blob/main/docs/adr/plugin-outbound.md)); the app's other secrets, its name, its icon and its shortcuts are one each.
People are matched in each workspace, a project's events are told in its connection, and a request from Slack is answered in the workspace it came from.
Why: a console holds the projects of several teams, each in a workspace of its own, and Slack gives an app one bot token for each installation.
Rejected: an app per workspace, its secrets, configuration token and manifest kept for each, for a name and an icon of each organization's own; a setting and a secret per project, which copies a workspace's token into every project of one; the token in the plugin's records, which never hold a secret's value.
Open: an Enterprise Grid organization, which installs an app once for all its workspaces.
Spec: [messenger's connection.md](../../plugins/messenger/docs/connection.md), "Connect Slack" and "Install the app in a workspace"; [notices.md](../../plugins/messenger/docs/notices.md), "See where a project is told"; [records.md](../../plugins/messenger/docs/records.md), "Settings".

## ADR-0016, ADR-0025: A workspace installed through a link waits until an administrator of the console accepts it

An installation in a workspace that is not connected waits: its token is sealed, and nobody is matched, nothing told and no press answered there.
Only an administrator of the console accepts it, themselves or through their agent, once they know the workspace is theirs; everything else of the connection stays with whoever holds the role `messenger`.
A workspace connected already stays so when it is installed again, one taken away waits again, and one that a holder of the role who administers nothing accepted stays connected, with no account of it told to the console (ADR-0021).
Why: a link is text, handed on and read by agents, and whoever holds it installs the app in a workspace of their choosing, whose administrators set its members' addresses;
once accepted, an account there with a person's address is that person to the messenger, sent their work and answering their decisions.
Rejected: a link bound to a workspace named when it is made, whose addresses would still be trusted unseen; matching only addresses of the console's own domains, where an organization's people use several;
acceptance by the role, with presses and direct messages held back until an administrator accepts, two kinds of connected workspace; a workspace the role accepted stopped until an administrator accepts it, a live organization's Slack stopped for a rule it followed.
Spec: [messenger's connection.md](../../plugins/messenger/docs/connection.md), "Accept a workspace that installed the app".

## ADR-0021: The messenger tells the console whose a Slack account is, from a link the matching wrote alone

With the optional capability `people:accounts` the messenger tells the console which Slack account is which member's ([the console's ADR-0164](https://github.com/skillcdn/console/blob/main/docs/adr/messenger.md)), by Slack's ids and nothing else of it.
Only a live link is said, and a link is written by the matching alone, the address Slack keeps for an account against the work email the console keeps for the member: no name, message, argument, page or other record reaches it.
A bot, a deleted account and an account of another organization in Slack are nobody's, in what the messenger tells and answers too.
A workspace is said of only while whoever accepted it (ADR-0016) is an active administrator of the console; what the console keeps follows the live links, and goes with a workspace taken away.
Why: an agent account takes a supervisor's own word at a messenger as an instruction, so whoever gives a Slack account a supervisor's address instructs it.
Rejected: saying an account when someone presses a button in Slack, a second writer no surer than the link; a command that says one account by hand, by which whoever keeps the messenger makes any account a supervisor's; the links of a workspace that waits, which nobody has said is theirs;
keeping that an administrator accepted a workspace once, which stands after they are let go.
Spec: [messenger's accounts.md](../../plugins/messenger/docs/accounts.md), "Tell the console whose each Slack account is".

## ADR-0033: Discord stands beside Slack, on an application made by hand and servers an administrator accepts

The messenger reaches Discord through one application the organization makes at Discord's developer portal, whose bot token and client secret an administrator pastes; it reads the rest from Discord, and works only the servers an administrator of the console accepted (ADR-0016).
Its records and its modules are its own beside Slack's, on an optional capability, and it listens to nothing: what is typed at its application comes to an endpoint, and everything else is asked.
An agent account's own bot, its token and what it writes stay with the console and its runner.
Why: Discord makes no application from a manifest and gives a server module no socket; an id there is a number, a server holds no token and an account is proven where Slack's is matched, so one shape for both would be the looser of the two.
Rejected: one set of collections with a field for the messenger, which changes every record and reader of Slack's for a shape neither fits; a plugin of Discord's own, against the one plugin every notification leaves through (ADR-0008);
the gateway held open from a job, a socket a module has none of; a bot of the plugin's speaking for the agent accounts, whose words would then be the plugin's and not each agent's own.
Spec: [messenger's discord.md](../../plugins/messenger/docs/discord.md), "Connect Discord" and "Accept a Discord server the bot is in".

## ADR-0034: An account at Discord is linked by proving one holds it, never matched

A member's account at Discord is linked only by a sign-in at Discord begun on the console as themselves, whose state is that person's and is taken back from nobody else; an agent account's bot only by its own mark on a message the plugin wrote for that attempt.
A person's token is sealed by the console, used once to ask whose it is, then revoked and forgotten, and one account is one member's.
A role the plugin gives opens channels and manages nothing, and the plugin takes back only what it gave: a role held before it gives one is someone's own giving.
Why: an agent account takes a supervisor's word at a messenger as an instruction (ADR-0021), so whoever can make an account theirs instructs it; a bot reads no member's address at Discord, and a name there is whatever its holder types.
Rejected: matching by the address a sign-in answers, which its holder wrote and a wider scope than who they are; a link begun in Discord with `/link`, whose address would link whoever is led to open it to the sender's account;
a code typed in a channel, which needs the plugin to read messages; a command by which whoever keeps the messenger links an account by hand, making any account a supervisor's (ADR-0021); a role taken as it is named, by which linking would hand out the keeping of a server.
Spec: [messenger's discord-accounts.md](../../plugins/messenger/docs/discord-accounts.md), "Link one's account at Discord" and "Link an agent account's own bot at Discord"; [discord.md](../../plugins/messenger/docs/discord.md), "Accept a Discord server the bot is in".

## ADR-0035: A member is told in one messenger, Slack where they have both, and chooses Discord themselves

What the console told a member goes to them in one messenger and never in both: the one they have an account in, Slack where they have both, Discord where they chose it over Slack.
The choice is the member's own, beside what reaches them and when (ADR-0017), and nobody else's to make; where Discord takes no message for them, Slack tells them after all.
A message is written once, in Slack's blocks, and read from there into Discord's shape.
Why: a decision asked in two places is answered in one and stands open in the other, and a thing told twice teaches people to read neither; Slack was there first, so nobody who links an account at Discord finds their messages moved.
Rejected: both at once, as said; the messenger an account was linked in last, by which linking for a role in a server would move someone's notifications; one messenger for the whole organization, a setting of an administrator's over what each reads;
each kind sent where it is chosen, a table of kinds by messengers nobody asked for; a second writer of messages for Discord, by which the two would come to say different things.
Spec: [messenger's discord-messages.md](../../plugins/messenger/docs/discord-messages.md), "Which messenger tells a member" and "How a message reads at Discord".

## ADR-0015, ADR-0017: The console decides who is told, and the messenger sends it on as each member chooses

The console decides who is told of what happens on the board ([the console's ADR-0157](https://github.com/skillcdn/console/blob/main/docs/adr/decisions-and-notifications.md)).
With `notifications:read` the messenger sends each event on in a direct message to whom the console told it and to nobody else, under the kind it told them, never to an agent account the console woke itself.
A member chooses in the messenger which of it reaches them: each of the console's kinds, the tasks whose bell they turned on themselves, at once or in one message a day.
The choice is the messenger's own record, offered on a page every member has and through a command their agent uses; it never tells a member of more than the console does, and writes none of the console's settings.
Why: who an event concerns is read from the board once, and a carrier with rules of its own tells an agent account twice and keeps one setting in two places; what is worth a message differs from person to person.
Rejected: a followed task sent by the kinds chosen here, which sends part of a task the member asked to hear everything of, or whatever is chosen here, which leaves no way to keep it out; a capability the messenger may go without, a page that chooses nothing;
the app's Home tab in Slack as the place to choose, where no agent chooses and Slack draws what the console's parts draw.
Spec: [messenger's notices.md](../../plugins/messenger/docs/notices.md), "Send on to a member what the console told them of" and "Choose what of it reaches one".

## ADR-0018: The messenger has no page on a project, and its Connection page says where each project is told

The messenger has no page on a project: its pages stand under Operations, those of the role `messenger` and one every member has.
Which workspace each project is told in is said on the Connection page, beside the workspaces, where there are several, and with the command the page runs; a member's agent asks where a project is told with a query that answers that alone.
The messenger is placed on projects by what an administrator chose when enabling it, with no page on them.
Why: with one workspace there is nothing to choose project by project, and turning a project off is the console's (ADR-0017), so a tab on every project would hold a workspace's name.
Rejected: a tab on every project with the ways to the two pages that choose, a tab for two links; the command alone, which leaves a person no page for it.
Spec: [messenger's notices.md](../../plugins/messenger/docs/notices.md), "See where a project is told"; [records.md](../../plugins/messenger/docs/records.md), "Pages".

## ADR-0041: What the console tells of its own accord is sent on in the console's words, and the messenger waits out nothing

What the console itself finds and tells members of, an agent account not heard from or at its usage limit, a sign-in or a token that ends, a plugin that does not work, a bound that is near, is sent on as the console words it (`data.notice`: its sentence, its link and the link's word, in the reader's language), to whom the console told and under `agent` or `workspace`.
The messenger waits out nothing itself: the job that counted an agent account's silence is gone, and the collections `silences` and `limits` it wrote are declared still, kept a day, until the release for the console's next line takes them away.
A notice is read leniently, cut where it is long and sent by its name where the rest cannot be read; `dataVersion` stayed where it was, since no kept record changed shape.
Why: from 0.9 the console waits out what broke and says it once, in words it keeps in both languages; a messenger that counts the same silence by a clock of its own tells a member twice, at two moments and in two wordings, and says nothing of a notice the console adds later.
Rejected: words of the messenger's own for each notice, a second pack to keep equal with the console's; the job kept for a console that sends no notice, on which a plugin built for 0.9 never runs; the two collections removed at once, which leaves what a deployment coming from an earlier version holds with no retention to forget it.
Spec: [messenger's notices.md](../../plugins/messenger/docs/notices.md), "Send on to a member what the console told them of"; [messenger's records.md](../../plugins/messenger/docs/records.md), "Collections".

## ADR-0042: What the messenger keeps of an erased member is removed whatever Discord answers

As the console says that a member was erased, the messenger removes for good everything kept under their id that asks nothing of anybody, before it asks Discord: their choices, what waited for them, the messages that asked them a decision, their accounts in Slack and their place in the leave conversations kept.
The roles their links gave, one put away before too, are taken back last, from what is left of them, put away under no name: a Discord that does not answer keeps that alone, a role it refuses is tried hourly for a month, and every hour the job `keep` forgets whoever the console has no more (ADR-0040).
What stays is the member's id where it is the console's own name for someone who was there, and what was written in Slack and at Discord.
Why: the console sends the event five times and never again, so what waits on another service may wait for good; taking the roles first, a Discord that was down kept the member's accounts and choices.
Rejected: a new problem of the server for a role left behind, which a version before cannot word and the hourly pass clears; the link kept live until its roles are gone, which notices and the roles' pass go on acting on; removing the leave conversations the member was in, which are the requester's and the deciders' record too.
Open: who installed the app in a Slack workspace stays by their Slack id in `connections`, whose history is on.
Spec: [messenger's accounts.md](../../plugins/messenger/docs/accounts.md), "Remove what is kept of a member who was erased".
