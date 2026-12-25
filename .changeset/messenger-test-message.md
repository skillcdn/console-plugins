---
"@skillcdn/console-plugin-messenger": patch
---

The message `test` sends says that it is a test, where it said the messenger was connected, and the skill says when to send one: when a workspace is first connected or when a person asks. A check after the console or a plugin was updated is `status` and `activity`, which send nothing, so that an update no longer tells people in Slack that the messenger is connected.
