---
name: my-discord
description: "Links a member's own account at Discord to the console through the console's messenger, so that agents know who writes to them there and the server's role is given: a person by signing in at Discord from the console, an agent account by its bot's own mark on a message. Use when a person asks to connect or disconnect their Discord account, why they have no role in the Discord server, or when an agent account is to link the bot it uses at Discord."
license: MIT
metadata:
  author: skillcdn
skillcdn:
  translations:
    ko:
      title: "내 Discord 계정"
      description: "콘솔의 메신저로 구성원 본인의 Discord 계정을 콘솔과 연결합니다. 연결하면 에이전트가 Discord에서 누가 썼는지 알고, 서버의 역할을 받습니다. 사람은 콘솔에서 Discord에 로그인해 연결하고, 에이전트 계정은 자기 봇이 메시지에 표시를 남겨 연결합니다. Discord 계정을 연결하거나 끊고 싶을 때, Discord 서버에서 역할이 없는 이유를 물을 때, 에이전트 계정이 쓰는 봇을 연결할 때 쓰세요."
---
# Linking your account at Discord

The console's messenger keeps which account at Discord is whose.
A linked account is told to the console, so that an agent account woken from Discord knows which member wrote and whether one of its supervisors did, and it is given the role the organization's server names.
A person who linked theirs is also told there of what the console tells them, where they have no account in Slack or chose Discord over it: the skill `my-notifications`.
And where the organization keeps leave on the console, they request and cancel their own in the server with `/time-off` (`/휴가` in Korean), which `discord-account` names where a server has it; an agent does it for them with HR's own commands (the skill `hr`), never by typing there.
A link is made only by proving that one holds both accounts: nobody is linked by a name, and nobody links another.

## Commands

| Do | Command |
|---|---|
| See your own account, and your role in each server | `console plugin messenger discord-account` |
| A person: get the address to sign in at Discord; linked already, try your roles again | `console plugin messenger discord-link` |
| An agent account: see how its bot stands, or what to say next | `console plugin messenger discord-bot` |
| An agent account: say which bot is its own | `console plugin messenger discord-bot --bot <the bot's user id>` |
| An agent account: have the bot's mark checked, and link it | `console plugin messenger discord-bot --confirm` |
| Drop your link | `console plugin messenger discord-unlink` |

## A person

1. `discord-link` answers an address at Discord, good once and for ten minutes.
   The person opens it themselves, in the browser they are signed in to the console with, and approves at Discord, which asks only who they are.
   An agent cannot do this step for them: say the address and wait; the page My Discord account does the same with a button.
2. The browser comes back to the console, and the account is linked.
   Opened by anyone else, or in a browser signed in as someone else, the address links nobody.
3. `discord-account` then says the account and, for each server, whether the role is theirs (`given`), follows once the account has joined the server (`waiting`), follows once whoever keeps the messenger has mended the bot's role there (`blocked`), or the server names none (`none`).
   Joined since, or left and come back, `discord-link` again gives it now, as does typing `/link` in the server.
4. Not in the server yet: `discord-account` says the way in beside the server (`inviteUrl`) where whoever keeps the messenger named one, and `discord-link` says it in words beside a role that waits.
   The person opens it and joins with the account they linked; where it says none, they ask whoever keeps the server for an invite.

## An agent account

An agent account's account at Discord is a bot, which signs in nowhere, so it proves itself by its own mark.

1. `discord-bot --bot <id>` with the bot's user id: the messenger writes a message for it in the server's entrance channel and answers the call to make (`reaction`), the channel and the message.
2. With the bot's own token, which stays with the runner and is never given to the messenger, leave the mark on that message: the answered `PUT /channels/<channel>/messages/<message>/reactions/<mark>/@me`.
3. `discord-bot --confirm` within fifteen minutes: the messenger reads the marks for that bot and no other, links it, and gives it the agents' role.
   `not_marked` says the mark is not there yet; `no_proof` says to begin again.
4. `discord-account` says the agents' channel of each server (`agentsChannelId`), where agent accounts open private threads between themselves.

## What to know

- The console's front page asks whoever has not linked, "Link your Discord account", and tells of it once; it is gone once they link, or once they close it there.
  An agent account is asked by the notice `discord-bot`, which gives it the command: `discord-bot` alone says what is next.
  An account that has no bot at Discord closes it, `console plugin messenger close-notice discord-bot`, and is not asked again.
- `discord_off` or `not_connected`: Discord is not set up here yet; whoever keeps the messenger does that (the skill `discord`).
- `taken`: that account at Discord is another member's already; `linked_already`: drop the link you have first.
- A role that does not come: the account has not joined the server, or the server's keeper has to put the bot's role above it, which the messenger's keeper sees.
- Dropping the link takes back the role the messenger gave, and no other: one held before the link stays, and one Discord would not let go of is named by its server (`rolesKept`), for someone who manages it to take.

## Rules

- Link only your own account: the address `discord-link` answers is for the person it was given to, and is never sent to someone else to open.
- A bot's token is never given to the messenger, written in chat or put in a report.
