---
"@skillcdn/console-plugin-messenger": patch
---

A `connect` that succeeds takes what the app said went wrong last off the Connection page and out of `status`. Before, an app already made kept the word until the next hourly run or the next installation: it went on saying that its configuration token had expired and could not be renewed, though `connect` had just written its manifest with the token pasted since. A `connect` Slack refuses leaves the word as it is. Nothing to change on installing it.
