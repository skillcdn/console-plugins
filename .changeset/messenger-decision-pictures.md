---
"@skillcdn/console-plugin-messenger": minor
---

A decision told in Slack at once now names the files put on it under its message, and can send its pictures after it.

- **To send pictures,** an administrator turns on the new optional capability `outbound:files.slack.com` (Slack's upload address). Being optional, it waits for nobody: the messenger keeps running after the upgrade, and sends no picture until it is turned on.
- **Each Slack workspace then installs the app again,** with an installation link from the Connection page, so that the app may upload files (`files:write`). The app's manifest now asks for it, and the hourly job writes it to Slack. Until a workspace installs the app again, everything else works there as before, and its row on the Connection page says so.
- A PNG, JPEG, GIF or WebP, by its own bytes, comes in a message of its own right after the decision's, in the same direct message. Slack keeps it as a file of that conversation. Any other file is named, and the console shows it.
