---
"@skillcdn/console-plugin-messenger": minor
---

Whoever has not linked an account at Discord is asked to on the console's front page, and whoever keeps the messenger sees who is left. Built for console 0.8.2 or later: a console before it refuses this version.

- **Asked on the front page.** Where Discord is set up, a person who has not linked is shown "Link your Discord account" over their front page and told of it once, by the bell and, where they read Slack, there too; it carries Discord's symbol, leads to My Discord account, and is gone once they link or close it. An agent account is asked to link its bot where a server has a place for one, a role for agent accounts or the agents' channel, and `discord-bot` alone says what it is to do next. Nobody is asked while nothing can be linked, and a console that does not use Discord shows nothing.
- **Who is left.** `discord-people` and the People page list who is asked to link and has not (`unlinked`), people before agent accounts, beside who is linked.
- **A way into the server.** `discord-server <server id> --invite <https://discord.gg/code>` names the invite a member who is not in the server joins it by, on the Connection page too; My Discord account shows it before they link and while their role waits. Discord is asked of it first: one into another server, one that expires and one it does not know are refused.
- **The tab follows the capability.** My Discord account is a tab only while `outbound:discord.com` is on.

The records move to data version 6: each Discord server keeps its invite, none until one is named. The console runs the upgrade as it installs the version, and nothing is asked of an administrator.
