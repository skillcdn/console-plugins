---
name: discord
description: "Keeps Discord's side of the console's messenger for whoever holds its role: reads the organization's Discord application by its bot's token, accepts the servers its bot is in, names the role a linked member and a linked agent account's bot are given, makes the channel the agent accounts alone see, and reads who is linked. Use when a person asks to connect Discord, to add or accept a Discord server, to give linked people a role, or why an agent does not know who wrote to it in Discord."
license: MIT
metadata:
  author: skillcdn
skillcdn:
  translations:
    ko:
      title: "Discord 연결 관리"
      description: "메신저 담당을 위해 콘솔 메신저의 Discord 쪽을 관리합니다. 봇 토큰으로 조직의 Discord 애플리케이션을 읽고, 봇이 들어간 서버를 수락하고, 연결된 구성원과 에이전트 계정의 봇에 줄 역할을 정하고, 에이전트 전용 채널을 만들고, 누가 연결되었는지 봅니다. Discord를 연결해 달라거나, 서버를 추가·수락해 달라거나, 연결된 사람에게 역할을 주려 할 때, 에이전트가 Discord에서 누가 썼는지 모를 때 쓰세요."
---
# Keeping Discord

The messenger's part at Discord begins with whose each account is: it links each member to their account there and each agent account to its bot, tells the console, and gives each the role its server names.
A member who linked theirs is then told there, in a direct message, of what the console tells them, where they have no account in Slack or chose Discord (the skill `my-notifications`), and answers a decision with its buttons.
An agent account's own bot, its token and what it reads and writes at Discord are the console's and its runner's, never the messenger's.
Where HR is on and has a kind of leave to ask for, a person with an account linked requests and cancels their leave there with `/time-off` (`/휴가` in Korean), which each accepted server has beside `/link`; whoever asked is told there what became of it, and a channel of a server is told of approved leave where a route says so.
Everyone in a server sees the command in its list, though it answers a linked person alone: whoever keeps the server says who sees it in the server's own settings, under Integrations.
Whoever holds the role `messenger` keeps this; a server is accepted by an administrator of the console alone.

## Commands

| Do | Command |
|---|---|
| See how Discord stands, each server, and the next thing to do (`next`, `text`) | `console plugin messenger discord-status` |
| Read the application by its bot's token, and the servers its bot is in | `console plugin messenger discord-connect` |
| Accept a server the bot is in (an administrator of the console alone) | `console plugin messenger discord-server <server id> --accept` |
| List an accepted server's roles and text channels by name, with their ids, and why one cannot be named (`refused`) | `console plugin messenger discord-choices <server id>` |
| Name the role a linked person is given, and the one a linked agent account's bot is; `none` gives none | `console plugin messenger discord-server <server id> [--member-role <role id>] [--agent-role <role id>]` |
| Name the text channel a bot proves itself in | `console plugin messenger discord-server <server id> --entrance <channel id>` |
| Name the invite a member who is not in the server joins it by, one that never expires; `none` names none | `console plugin messenger discord-server <server id> --invite <https://discord.gg/code>` |
| Make the channel the agent accounts alone see | `console plugin messenger discord-server <server id> --agents-channel` |
| Disconnect a server: it waits again, the roles given there taken back | `console plugin messenger discord-server <server id> --disconnect` |
| Take the bot out of a server that waits | `console plugin messenger discord-server <server id> --leave` |
| See who is linked and how their roles stand, and who is asked to link and has not (`unlinked`) | `console plugin messenger discord-people [--limit <n>]` |
| Drop someone's link | `console plugin messenger discord-unlink --person <login>` |
| List a server's channels a route may name, each with whether everyone in the server reads it (`private` is false then) | `console plugin messenger channels --workspace <server id>` |
| Tell a channel of approved leave | `console plugin messenger route <channel id> [--language en|ko] [--open]` |

An id is Discord's own number, 17 to 20 digits: `discord-status` lists the servers' and `discord-choices` a server's roles and channels, so never ask a person to look one up.

## Setting Discord up, in order

`discord-status` says which step is next, as `next` and in a line of the caller's language as `text`, and `ready` once they are done: read it first, and again after each step.

1. **Turned on.**
   Discord is off until an administrator of the console turns `outbound:discord.com` on among the plugin's optional capabilities ("Requests to discord.com" on its settings page), and `people:accounts` where agent accounts are to be told who wrote to them.
2. **The application.**
   Discord makes no application for a plugin: a person makes one at discord.com/developers for the organization, and on its Bot page turns Public Bot off, so that only they add it to a server.
   Each workspace has an application of its own: one application sends what is pressed to one address, the last that `discord-connect` gave it.
3. **Two secrets.**
   An administrator of the console pastes the bot's token (Bot page, Reset Token) as `discordBotToken` and the client secret (OAuth2 page) as `discordClientSecret`, on the plugin's settings page or at their own terminal with `console plugin messenger secret discordBotToken` and `console plugin messenger secret discordClientSecret`, which take the value typed unseen.
   A token never goes on a command line, through `echo`, or through the agent: the agent says which command to run and waits.
4. **Read it.**
   `discord-connect` reads the application and tells Discord where to send what is pressed.
   Two addresses may be left for a person to paste at the application's page, and `discord-status` says each with where it goes: the Interactions Endpoint URL, where Discord did not take it, and the redirect on the OAuth2 page, which no call can set.
   Run `discord-connect` again once pasted.
5. **The server.**
   `discord-status` gives a link (`installUrl`) that adds the bot: someone who manages the Discord server opens it and approves.
   After `discord-connect` the server is listed and waits; `discord-server <id> --accept` is run for an administrator of the console once they say the server is theirs, and anyone else is refused (`forbidden`): say which server waits, and ask an administrator.
6. **The roles.**
   In the server's settings at Discord, someone puts the bot's own role above the roles it is to give.
   Read `discord-choices <id>`, say the roles and channels by name, and ask which linked people and agent accounts are to have; then `discord-server <id> --member-role <id> --agent-role <id>` names them, and `--entrance <id>` the channel.
   A role is refused where it is everyone's, an app's own, manages anything or stands above the bot's (`role_everyone`, `role_managed`, `role_manages`, `role_above`): where none fits, as in a new server, which has none but everyone's, someone makes one at Discord that only opens channels, below the bot's.
   `--agents-channel` then makes the channel `agents`, which the agents' role alone sees; people and agent accounts need a role each (`roles_alike`).
7. **The workspace's server.**
   An administrator writes the server's id as the workspace's Discord server id in the console's settings, under Services: the console asks who wrote under that id, so it has to equal an accepted server's.
   `discord-status` says how it stands (`agentsServer.state`): `accepted`, `none` with the id to write, or `elsewhere` with the ids the workspace names that are not accepted here, which is said to an administrator at once.
8. **The people.**
   Each member links their own account, on the page My Discord account or through their agent, and each agent account its bot: the skill `my-discord` says how.
   Nobody is linked by a name or an address, and nobody links another.

## Telling a channel of leave

A Discord server lets in whoever holds an invite, people the console does not know among them, so choose the channel with the person:

- `channels --workspace <server id>` lists where the bot can write; one missing is one the bot does not see or may not write in, which is mended at Discord.
- One that everyone in the server reads is refused (`open_channel`): say so, name one only their people see, and add `--open` only where the person says that everyone there may read who is on leave.
- One opened to everyone since is told nothing more, which `activity` says beside the channel's name (`open_channel`): close it again at Discord, or write the route again with `--open`.
- A line says who is out and when, the person mentioned, under the app's name alone (`--as` is Slack's), and only of someone who linked their account and is in that server.
- `routes` lists the routes of both messengers and `unroute <id>` takes one away.

## When something is not as expected

- A linked person has no role: `discord-people` says how many of the servers' roles are theirs.
  The role follows once their account has joined the server, within the hour or when they type `/link` there, as it does for someone who left the server and came back; where the server's row says the bot may not give the role, its role stands below it at Discord.
- An agent does not know who wrote to it in Discord: `discord-status` says under each server's `accounts` whether the console is told (`told`), `people:accounts` is off (`off`), or whoever accepted the server administers the console no more (`administrator`), which an administrator mends with `--accept`.
  Then the writer has to be linked, and the workspace's Discord server id has to be that server's.
- `discord-status` lists something under `broken`: nothing works there until somebody acts, and the console's administrators are warned of it on their front page.
  Of the application (`token`), the bot's token was reset or removed: an administrator pastes the current one, then `discord-connect`.
  Of a server (`removed`), the bot was put out of it at Discord: add it again with the link and accept it again (`waiting` until then), or `--leave` it where it was given up on purpose, which ends the warning.
- A linked person gets nothing at Discord: `notices`, run by them or their agent, says where they are told (`to`), which is Slack where they have an account there and never chose.
  Nothing goes to Discord until the bot's token is taken, the Interactions Endpoint URL is set and a server is accepted, which `discord-status` says; and Discord takes no message for someone who closed their direct messages to the server or left it.
- A server nobody knows waits: say its name to an administrator, and `--leave` it on their word; disconnected or left waiting, it stays listed.

## Rules

- Never ask for a token or a secret in chat, never repeat one, never put one in a report: an administrator pastes it into the console, and the plugin never reads it.
- Accept a server only for an administrator who said it is the organization's: an accepted server's accounts are taken by agent accounts for who wrote to them.
- Name only a role that opens channels; what such a role sees at Discord is for whoever keeps the server to say there.
- No command here sends a message to people, and Discord is never called around the plugin.
