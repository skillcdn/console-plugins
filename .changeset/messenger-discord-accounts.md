---
"@skillcdn/console-plugin-messenger": minor
---

Discord, beside Slack: the messenger links each member to their account at Discord and each agent account to its bot, tells the console whose each account is, and gives each the role its server names. What the messenger sends, a member's notices, decisions and leave, still goes to Slack alone.

- Off until an administrator turns on the new optional capability `outbound:discord.com`; with it off nothing of Discord is asked, and only a new page, My Discord account, says that Discord is not set up.
- The organization makes one application at Discord's developer portal, with a bot that is not public, and an administrator pastes two secrets, `discordBotToken` and `discordClientSecret`. `discord-connect` reads the rest by the bot's token, and `discord-status` says what is left, a step at a time, with the two addresses to paste at Discord's page.
- A server the bot is added to waits until an administrator of the console accepts it (`discord-server <id> --accept`), as a Slack workspace does. Whoever holds `messenger` then names the role a linked person is given and the one an agent account's bot is (`--member-role`, `--agent-role`; a role that manages anything is refused), the channel a bot proves itself in (`--entrance`), and makes the channel the agent accounts alone see (`--agents-channel`).
- A person links on My Discord account or with `discord-link`, by signing in at Discord from the console; an agent account links its bot with `discord-bot`, by the bot's own mark on a message. Nobody is linked by a name or an address, and nobody links another. `discord-unlink` drops a link, `discord-account` says one's own, `discord-people` lists who is linked, and `/link` in a server says where to link and gives the role.
- With `people:accounts` on, each link is said to the console under every accepted server, so that an agent account's wake from Discord says which member wrote: write the accepted server's id as the workspace's Discord server id in the console's settings.

To use it, the deployment lets the console reach `discord.com`, and Discord reaches the console at its public https address. The steps are in the package's `docs/discord.md`, "Setting Discord up", and the skills `discord` and `my-discord`. Not seen at a real Discord server yet: that page lists what is left to see. No record of Slack's changes shape.
