# Discord

A page of the messenger's design, whose rows are in the [README](../README.md#the-design): the organization's application at Discord, the servers its bot is in and who accepts one, what Discord sends the plugin, what the hour brings, the records and the settings, and how it is set up.
Whose an account at Discord is, what the console is told of it and the roles it brings are on [discord accounts](discord-accounts.md); what a member is told there and answers there is on [discord messages](discord-messages.md).
Read it before you change `discord-connect`, `discord-status`, `discord-server`, `discord-choices`, the endpoint `discord`, the Discord part of the job `keep`, a collection or a setting of Discord's, or the Discord part of the Connection page.

## What the messenger does at Discord, and what it does not

An agent account reaches Discord with a bot of its own, whose token its runner keeps, and the console wakes it from a message there: that is the console's, and nothing of it is here.
The messenger does what the organization does once ([ADR-0033](../../../docs/adr/messenger.md)):

- It reads the organization's one application, made by hand at Discord's developer portal, and works the servers its bot is added to.
- It links each member to their account at Discord, and each agent account to its bot, by a proof that one holds both ([ADR-0034](../../../docs/adr/messenger.md); [discord accounts](discord-accounts.md)).
- With `people:accounts` it tells the console whose each account is, under the messenger `discord`, the server's id as the workspace and the account's id as the account, so that an agent account's wake from Discord says which member wrote and whether one of its supervisors did.
- It gives each linked account the role its server names, and makes the one channel the agent accounts alone see.
- It tells a member there what the console told them of, and takes their answer to a decision, where they have no account in Slack or chose Discord over it ([discord messages](discord-messages.md)).

The console asks whose an account is by the server a message came from, which is why each link is said under every accepted server.
The Discord server id the workspace keeps among its own settings (Services) is where an agent account's bot is added: it is to equal an accepted server's, or the bots stand in a server where nobody is linked.
The messenger reads it (`services` of `ctx.console.workspace()`), changes nothing by it, and says how it stands.

It tells a server's channels what a route sends there, takes leave requested and cancelled with `/time-off`, and tells whoever asked what became of it ([routes and leave](routes-and-leave.md)).
Nothing is listened to: Discord's gateway is a socket, which a server module has none of, so the plugin reads no message there, and hears what is typed at its own application and pressed in its own messages alone.
Everything of Discord stands on the optional capability `outbound:discord.com`: off, each command says so and the hour asks nothing.

## Connect Discord

Who starts it: the messenger role, on the Connection page or with `discord-connect`.

Discord makes no application from a manifest, so a person makes one at the developer portal, with a bot that is not public, and an administrator pastes two secrets: the bot's token (`discordBotToken`) and the application's client secret (`discordClientSecret`).

The command `discord-connect`:

- `GET /applications/@me` with the bot's token, which the console places as `Authorization: Bot`: the application's id, its name, its bot and the public key its requests are verified with, none a secret, kept in `discord-apps`.
- Where the application does not send what is pressed to the endpoint `discord` yet, `PATCH /applications/@me` sets it; Discord tries the address first, and where it does not take it the status says to paste it.
- The address a sign-in comes back to, the endpoint `discord-oauth`, is set by no call: the status says to add it to the application's redirects, and says once Discord lists it.
- The servers the bot is in, listed and kept as [below](#accept-a-discord-server-the-bot-is-in).
- A token of another application than the one kept takes every server away, with what was said of its accounts: those the new bot is in wait again.
- Refused where Discord is off (`discord_off`), where the console has no public https address (`no_address`), where no token is set (`no_bot_token`) or Discord does not take it (`bot_token`); Discord asking to wait is handed on with how long.

The query `discord-status`, from the records and the console alone, asking nothing of Discord:

- Whether Discord is on, each secret as the console says it, the application, the two addresses to paste and whether Discord has each, the link that adds the bot, each server, and how many people and agent accounts are linked.
  No address is said where the console has no public https address, since Discord could send nothing there.
- The next thing to do, the first not done of the capability, a public address, the bot's token, `discord-connect`, the client secret, the two addresses, a server the bot is in and a server accepted, as a code and a line in the caller's language (`next`, `text`).
- Where the workspace sends its agent accounts (`agentsServer`), by the server ids its settings name for the role `messenger` and the kind `discord`: `accepted` where one is an accepted server, `elsewhere` where it names only servers that are not, each by its id, `none` where it names no Discord server.
  Once Discord is set up the line says it, with the accepted servers' ids to write where none is named, and says nothing of being set up where the agents are sent elsewhere; the Connection page marks the server the workspace names (`ofWorkspace` on each server), and warns where the agents are sent elsewhere.
  What an administrator wrote there that is no id of Discord's is no server and is said back to nobody, and twenty are read at most.
- The link that adds the bot asks for `bot` and `applications.commands` and for what it works with: to see channels, write, embed, attach and read back, to give roles, and to make a channel and private threads; never to administer, and never to mention everyone.

Tests: `discord/app.test.ts`, "discord-connect" and "discord-status".

## Accept a Discord server the bot is in

Who starts it: an administrator of the console accepts; the messenger role says the rest; on the Connection page or with `discord-server`.

A server is listed once the bot is seen in it (`GET /users/@me/guilds`, with `discord-connect` and every hour) and waits (`pending`): nothing is said to the console of its accounts and no role is given there.
Twenty servers are kept at the most.

The command `discord-server <id>`, the server's id given in place as `discord-choices` takes it, or by `--server`:

- `--accept`, an administrator's alone as a Slack workspace's is ([ADR-0016](../../../docs/adr/messenger.md)):
  the server is asked of Discord itself, connected, its commands written (`/link`, 연결 in Korean, and while HR is on [`/time-off`](routes-and-leave.md#the-leave-shortcut)), its entrance set to the channel Discord says it greets in unless one is named, the links said to the console and their roles given.
  Anyone else is refused (`forbidden`).
- Everything one command asks is held against Discord before any of it is written, so that a refusal leaves the server as it was.
- `--member-role <id>` and `--agent-role <id>` name the role a linked person is given and the one a linked agent account's bot is; `none` names none, and the role given is taken back.
  A role is refused where it is everyone's (`role_everyone`), an app's own (`role_managed`), none of the server's (`unknown_role`), or not below the bot's own, which Discord would refuse the bot (`role_above`).
  So is one that carries any permission that manages the server, its channels, its roles, its messages or its members, or mentions everyone (`role_manages`): linking opens channels, never the keeping of a server.
  Where everyone there may mention everyone, a role that does so too is taken: a role made at Discord starts as a copy of everyone's, which has it until someone unticks it, and adds nothing.
- `--entrance <id>` names the text channel a bot proves itself in, one a bot sees before it holds the agents' role; a channel of another server, one that is no text channel or one the plugin's bot cannot see is refused (`not_text_channel`), and one it may not write in (`channel_silent`).
- `--invite <address>` names the invite a member who is not in the server joins it by, as Discord writes one (`https://discord.gg/<code>`, or `discord.com/invite/<code>`); `none` names none.
  Anything else is refused before Discord is asked (`invalid_invite`); then Discord is asked of it (`GET /invites/<code>`), and one it does not know (`unknown_invite`), one into another server (`invite_elsewhere`) and one that ends (`invite_expires`) are refused, since every member is shown it for as long as it is kept.
  It is kept in one spelling, which is all a page opens, and stands while the server waits again.
- `--agents-channel` makes the text channel `agents`: everyone is denied seeing it, and the agents' role and the plugin's bot see it and open private threads there.
  It is made once, and again where someone deleted it; refused until the server names a role for agent accounts (`no_agent_role`), and while one role is named for people and for agent accounts, which would show everyone linked the channel (`roles_alike`).
  It follows the role: another named, the channel is opened to that one, then closed to the last.
- `--disconnect` lets an accepted server wait again: nothing is said of its accounts any more and the roles given there are taken back; the links stand, and the bot is still in it.
- `--leave` takes the bot out of a server that waits (`DELETE /users/@me/guilds/<id>`), which would be listed again with the hour otherwise; one still connected is refused (`still_connected`), so that its roles are taken back while the bot can.
  Of an accepted server the bot was put out of, it takes off that it is listed as broken.
- One command makes twenty role calls at the most and says how many accounts still wait, which the hour gives.

The query `discord-choices <id>`, asked of Discord each time and kept nowhere: what an accepted server may be told to use, by name, since Discord knows only ids and nobody is to look one up.

- Its roles, highest first, and its text channels under their categories, as Discord shows them; one that cannot be named says why by the rules the command refuses with, so that a choice offered is one it takes.
- Everyone's role, those apps hold, a channel the bot does not see and the agents' channel are left out; the agents' channel is said by name beside them, or as none where it is gone.
- Whether the bot may give roles there at all; where it may and none can be named, as in a new server, the page says to make one at Discord.
- Refused as the command is: `not_connected`, `unknown_server`, `not_accepted`, and Discord's own refusal handed on.
  The Connection page then takes the ids as they are typed, which the command checks all the same.

Commands not registered, for the bot was added without them or Discord did not answer, are said on the server and tried again every hour.

A server the bot left is taken away, asked of the server itself before the list is believed, and where it was accepted the console's administrators are told that it broke ([connection](connection.md#tell-the-administrators-of-a-connection-that-broke)); one that waited and went is forgotten; one taken away that the bot is in again waits again, keeping what it named.

Tests: `discord/servers.test.ts`, with "discord-server, the invite"; `discord/choices.test.ts`; `skills.test.ts`, "takes a Discord server's id in place".

## Answer what Discord sends

Who starts it: Discord, when the application's address is saved; anyone in a server the bot is in, with a command; a member, with a button or a form of a message sent them or shown to them.

The endpoint `discord`, a webhook's:

- Every request is verified first: Discord's Ed25519 signature over the timestamp and the body as sent, with the application's public key, and a timestamp within five minutes.
  One that fails is answered 401 before anything of it is read, which is also how Discord tries the address.
- Its check of the address (a ping) is answered.
- `/link` is answered to whoever typed it alone (ephemeral), naming nobody: not linked, the address of My Discord account, since a sign-in begins on the console as oneself; linked, the server's role given now, how it stands and, to a person, the server's command for leave.
- `/time-off`, and the buttons and forms it answers with, are [leave's](routes-and-leave.md#request-and-cancel-leave-from-discord).
- Any other button pressed and form sent is answered as [discord messages](discord-messages.md#answer-from-discord-a-decision-told-at-once) says.
- Anything else is answered that the application has nothing by that name.
- It answers the request and writes nothing anyone else reads ([ADR-0011](../../../docs/adr/messenger.md)).

Tests: `discord/interactions.test.ts`.

## What the hour brings

The job `keep`, after Slack's part ([connection](connection.md#keep-the-configuration-token)):

- The application read again, the servers brought to those the bot is in, and the commands of one written again where they are not those it is to have.
- The link of a member who left dropped where its event was missed, then the roles owed tried within their bound.
- The message of a proof past its time taken down, and a person's token a sign-in left behind forgotten.
- The console's accounts brought to the links.

Where Discord refuses, the status says why until an hour passes clean; a call the console ended, or one Discord asked to wait for, is the next hour's and says nothing.

Tests: `discord/keep.test.ts`.

## Records, doors and settings

The collections, beside Slack's and none of Slack's changed by them:

- `discord-apps`, one record: the application's id, public key and name, its bot, whether Discord has the two addresses, who connected it and its last problem, as a code said in the language of whoever reads it.
- `discord-servers`, one per server: its id and name, `pending`, `connected` or `removed`, who accepted it and when, the two roles, the entrance, the agents' channel and the invite (from data version 6,
  none until one is named), whether its commands are registered and leave's among them, since when it is broken where it is, its last problem, a code as the application's; indexed by server and state.
- `discord-links`, one per member: the account's id and name, a person's or an agent account's, since when, and the roles it holds by server, each the plugin's giving or someone's by hand; owned by the member, indexed by member and account.
  One put away under no name is what is left of the link of a member who was erased, kept until its roles are taken back ([accounts](accounts.md#remove-what-is-kept-of-a-member-who-was-erased)).
- `discord-states` and `discord-proofs`: a sign-in begun and a bot's proof asked, no history, forgotten within a day.
- `discord-asked`: a message that asks a decision at Discord, until the decision is answered: the decision, the person it asks and the account it went to, the conversation and the message, and the pictures it shows, by the decision's file and the message's own; indexed by decision and person, no history, forgotten 90 days after it was written.
- `discord-routes`: the kind, the server, the channel's id and name, the language, and whether it was said that everyone in the server may read it; indexed by kind, channel and server.
- `discord-posts`: a line written in a channel, of which thing, about whose account and in which language, to be struck through; indexed by thing and account, no history, forgotten after 400 days.

What goes through each door, in the order of the README's [Who reads what](../README.md#who-reads-what):

- The records are an administrator's alone, as Slack's are: `discord-states` holds the key a code is exchanged with, and `discord-links` who has which account, which `discord-people` answers the role and `discord-account` each member of their own.
- `discord-asked` holds which decision was asked of whom, as `asked` does for Slack, `discord-routes` what the query `routes` answers, and `discord-posts` whose leave a channel was told of.
- A direct message at Discord carries what one in Slack does, to the account its reader proved is theirs, and its pictures go with it to Discord, which keeps them as that conversation's files.
- A person named by login in `discord-unlink` is resolved among everyone for the messenger role, as in `slack-match`; a member names nobody but themselves.
- A server's invite is shown to every member who is a person, on My Discord account and in `discord-account`: whoever keeps the messenger named it for that, Discord answered that it leads into this server, and it opens nothing but the way in that anyone holding it has.
- The two notices say the same words to everyone, and whom one stands for is shown to that member alone: that they have not linked, which they know.
- A bot's proof is read by everyone who reads the entrance channel: the agent account's name and its bot, for fifteen minutes or until it is confirmed.
- The agents' channel is seen by whoever holds the agents' role, which the plugin gives to linked agent accounts' bots and whoever keeps the server may give by hand.

The settings, in the group Discord: `discordBotToken` and `discordClientSecret`, which an administrator pastes, and `discordUserToken`, kept per person for the minutes of a sign-in and sealed by the console, nothing to paste.
The capability `outbound:discord.com` is optional: an administrator turns it on where the organization uses Discord.
The pages: Connection and People each say Discord's part under Slack's, and My Discord account is every member's while the capability is on (`capability` on the page), so that a console without Discord has no such tab.
Connection sets Discord up in four steps, one open at a time as Slack's are, folded once they are done; each server under them has its roles and its entrance chosen from what `discord-choices` lists, and its invite pasted.

## Setting Discord up

1. At Discord's developer portal someone makes an application for the organization, turns Public Bot off on its Bot page, and resets the bot's token and the client secret (OAuth2) to read them.
   Each workspace has one of its own, since an application sends what is pressed to one address: the last that `discord-connect` gave it.
2. An administrator of the console turns `outbound:discord.com` on, and `people:accounts` where agent accounts are to be told who wrote, and pastes the two secrets on the plugin's settings page or with `console plugin messenger secret discordBotToken` and `console plugin messenger secret discordClientSecret`, typed unseen, never through an agent.
3. Whoever holds `messenger` runs `discord-connect`, then follows `discord-status`: the address to add to the redirects on the application's OAuth2 page, and the Interactions Endpoint URL where Discord did not take it from the plugin.
4. Someone who manages the Discord server opens the link `discord-status` gives and adds the bot; an administrator of the console accepts the server.
5. In the server's settings at Discord someone makes the two roles, one for linked people and one for agent accounts' bots, where the server has none, and puts the bot's own role above them.
   Then the two roles and the entrance are chosen from the lists on the Connection page, or named with `discord-server <id> --member-role <id> --agent-role <id>` from what `discord-choices <id>` lists, and the agents' channel made.
6. An administrator writes the server's id as the workspace's Discord server id in the console's settings (Services); `discord-status` and the Connection page say whether it is an accepted server's.
7. Whoever keeps the messenger pastes an invite of the server that never expires, for members who are not in it yet.
8. Each member links on My Discord account, which the console's front page asks of whoever has not; each agent account links its bot with `discord-bot`.

## Not seen at a real Discord yet

Written from Discord's documentation and tried against the tests' own Discord ([docs/roadmap.md](../../../docs/roadmap.md), "In progress").
A real server was connected on 2026-12-25 with 0.16.0: a bot does list its servers with `GET /users/@me/guilds`, `PATCH /applications/@me` does set the endpoint's address, for which the plugin's thread verified the signature Discord tried it with, `/link` was registered, and the server's roles and channels were listed.
On 2026-12-26 a review asked the same server of an invite: one that never expires answers its `guild.id` with `expires_at` null, one that expires a time in `expires_at`, and one Discord does not know 404 with the code `10006`, as the plugin reads them.
The same review ran a console 0.8.2 of its own with the plugin from `main` and a stand-in for Discord: the person's notice stood for whoever had not linked once a sign-in could be begun, was told once, was over for someone the moment they linked, stood again without a second telling once they dropped the link, and stayed closed for whoever closed it.
The same day an agent's own bot sent that server, in a channel, what this module writes ([discord messages](discord-messages.md)): a comment, a decision with a picture and four buttons, and the decision drawn again.
Each was taken as written; drawn again with neither a file nor `attachments`, the message kept its picture, byte for byte; and `@everyone` called nobody, though the bot might have.
A person then read the three in Discord on a computer: the texts, lists, quotes, pictures and buttons were drawn as meant, but a mark in a link's words showed its backslash and `@everyone` looked like a call, which the module has since written otherwise.
A direct message to an account that takes none was refused with 400 and `50007`.
0.17.0 then met the server on a console Discord reaches: from the front page's notice a person signed in, was linked and given the server's role, and was sent a comment, three decisions with a picture among them, and a review.
On a computer and a phone each read as written, a title with marks too; a button, the form and an answer given on the console drew the decision again, and `/link` answered in Korean, to them alone.
The phone's notification of each said the application's name and nothing under it: Discord shows a message's own text there, as it was typed, and those had none ([ADR-0036](../../../docs/adr/messenger-messages.md)).
The agent's bot then sent what the module writes since, and the phone's notification said it as written, marks and all, a decision's picture beside its words: a decision drawn again kept the picture in its card, a message of components alone refused a text with 400 and `50035`,
and of the accounts a direct message mentions Discord named none but the two in the conversation (`mentions`), whatever `allowed_mentions` allowed and though one was in the same server, and the phone's notification wrote that one's mention as a number.
In the app on the phone a card wrote by name the accounts the app had met, its reader among them, and as a number one that is in no server of theirs.
Left to see:

- A role taken back from an account whose link was dropped.
- Whether the marks on a message list a bot's own mark the moment it is left.
- How Discord orders two roles of one position, where the bot's is one of them, and how its refusal reads there.
- How `/link` and its answer read in Discord in English.
- What Discord answers for a person who closed their direct messages or blocked the bot, and whether a bot that opens many conversations in a day is slowed, as its documentation warns of.
- Whether the app writes by name a member of the reader's server it has shown them nothing of yet, whom a card mentions.
- An agent account's notice on a console Discord reaches, with `discord-bot`.
- A line of approved leave in a server's channel, with its mention, and the line struck through; and what became of a request, said to whoever asked.
- `/time-off`, its answer and its two forms, on a computer and a phone.
