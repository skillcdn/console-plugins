---
"@skillcdn/console-plugin-messenger": minor
---

Slack's commands and queries have new names: whoever typed or scripted the old ones uses the new ones from this release.
Nothing is upgraded and nothing new is asked of an administrator.
The plugin's pages and its own skills already use the new names, and an old name is refused as one the plugin does not have.

Breaking: the commands and queries that are Slack's alone carry its name.

- the command `connect` is `slack-connect`
- the command `install` is `slack-install`
- the command `disconnect` is `slack-disconnect`
- the command `workspace` is `slack-workspace`
- the command `match` is `slack-match`
- the command `test` is `slack-test`
- the query `status` is `slack-status`
- the query `people` is `slack-people`

Their arguments, their answers and who may run them are as they were.
What serves every messenger keeps its name: `route`, `unroute`, `routes`, `channels`, `notify`, `notices`, `project-notices` and `activity`.
This is the last change of its kind made without an announcement: from this release on what the plugin keeps goes as [what a release of a plugin keeps](https://github.com/skillcdn/console-plugins/blob/main/docs/stability.md) says, announced a line of the console ahead.

Why: each messenger's commands now carry its name, as Discord's already did, so that `connect` no longer leaves open which messenger is connected.
