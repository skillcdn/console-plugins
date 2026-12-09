---
"@skillcdn/console-plugin-messenger": minor
---

Breaking: only an administrator of the console now accepts a Slack workspace that installed the app through a link, on the Connection page or with `workspace <id> --accept`.

Once a workspace is accepted, an account there with the email address of one of the console's people is that person to the messenger. It requests and cancels their leave, answers the decisions on their plate and receives their direct messages. Whoever keeps the messenger need not administer the console, and could so far accept a workspace of their own making.

- Whoever keeps the messenger and administers nothing is refused (`administrator_only`).
- For them, `status` and the Connection page say the workspace waits for an administrator. The page shows no Accept button.
- Everything else stays theirs: the app, the links, taking a workspace away, the default, and the projects told in each.
- A workspace accepted before this version stays connected.
- An administrator who accepts a waiting workspace answers for its accounts too, as an administrator's acceptance did before.
