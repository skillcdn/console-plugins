---
"@skillcdn/console-plugin-messenger": minor
---

The console's administrators are warned on their front page when a connection to Slack or Discord broke, and told of it once by the bell.

- **What counts.** A Slack workspace whose bot token is missing or refused, or that removed the app; the Discord application whose bot token is missing or refused; an accepted Discord server the bot was put out of. A call that is to wait, one that was not answered, and a role or a command gone wrong are none: they stay on the Connection page.
- **Where it leads.** Each opens the Connection page on that connection, which now says over everything else what broke, since when, and the way back: install again, accept, paste the token, add the bot. It says no more that setting up is done while one is broken. `status` and `discord-status` list the same under `broken`.
- **When it ends.** Once the connection works again, or once whoever keeps the messenger gives it up with `disconnect --workspace <id>` or `discord-server <id> --leave`. Broken again, it is said again, to whoever closed the last one too.

`status` no longer says that a workspace took the app away as the app's own `problem`: it is under `broken`, by workspace.
