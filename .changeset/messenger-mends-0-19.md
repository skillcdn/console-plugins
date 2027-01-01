---
"@skillcdn/console-plugin-messenger": patch
---

What 0.19.0 left of a member who was erased is removed too, and nothing of it waits on Discord.

- **More is removed.** Besides their accounts and what they chose: the messages that asked them a decision, in Slack and at Discord, what a Discord channel was told about their account, a bot's proof still open, its message taken down, and their Slack account among the members of every leave conversation kept, their own and those they were asked in. 0.19.0 left these until they aged out, up to 400 days.
- **Discord no longer decides it.** 0.19.0 took the roles at Discord first, so a Discord that did not answer kept everything of the member, for good after five tries. Now everything else goes first. Where Discord does not answer, only the roles to take back are kept, under no name, and the console tries again; where Discord refuses a role, it is tried again every hour for a month, each try a line in the log.
- **Every hour, whoever the console no longer has is forgotten**, for an erasure whose event failed or never came: only on the console's own answer that no such member is there. Of a member erased while 0.19.0 was on, the messages that asked them a decision go this way; their Slack account in a leave conversation's members ages out with the conversation, 400 days after its last change.

What stays is the member's id where the console itself names someone who was there by it, and what was written in Slack and at Discord. Nothing is upgraded and nothing new is asked of an administrator.
