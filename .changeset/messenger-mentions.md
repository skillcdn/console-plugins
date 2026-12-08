---
"@skillcdn/console-plugin-messenger": minor
---

A person a message names is now mentioned where they have an account in the workspace the message is in, so that Slack shows them by the name people there know, a click away from their profile; someone with no account there is named as before.

- In a direct message of a member's own work and in the day's message, who did it is mentioned. They are not in that conversation, so nothing reaches them.
- In a leave request's conversation, who asks, who recorded it for them, who is asked and who approved, rejected or sent it back are mentioned, and Slack tells them. A direct message asking a decider mentions whose leave it is.
- In a channel a route tells of approved leave, the person on leave is mentioned, and Slack tells them each time their leave is told there or struck through.
- Where Slack shows no blocks, a notification says the name. An agent account is never mentioned in a conversation or a channel.

A line of the day's message keeps who did it by the console's id as well, an optional field, so the data version stays: a line kept before names them.
