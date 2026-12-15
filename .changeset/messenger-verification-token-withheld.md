---
"@skillcdn/console-plugin-messenger": patch
---

When the messenger makes the Slack app, Slack answers a legacy verification token beside the app's secrets. The console now withholds it before the plugin reads the answer, and keeps it nowhere. The messenger verifies Slack with the signing secret and never used that token. An app made before is not changed.
