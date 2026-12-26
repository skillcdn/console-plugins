---
"@skillcdn/console-plugin-messenger": patch
---

Each Slack workspace is asked every hour whether it still has the app, also while the app's configuration token cannot be renewed. Before, the hour stopped there, and a workspace that had taken the app away stood as connected, with nothing reaching it, until an administrator pasted a new token.
