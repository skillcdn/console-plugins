---
"@skillcdn/console-plugin-messenger": minor
---

What the console tells a member reaches them at Discord too: in a direct message from the organization's bot, a decision answered with its buttons.

- **In one messenger, never in both.** A member is told in the one they have an account in, in Slack where they have both, as until now. My messenger notifications, which was My Slack notifications, asks whoever has both which of the two it is, and `notify --to slack|discord` says the same. Where Discord takes no message for someone, Slack tells them after all.
- **The same message.** What happened, the task's or the decision's link, a comment's words and the pictures, at once or in the day's message, in the reader's language. A decision is asked with a button for each option and one for an answer in their own words, and is drawn again with the answer wherever it was given. HR's decisions are asked so too of whoever is told at Discord.
- **From the first day.** Someone who linked an account at Discord and has none in Slack is told there once this version is installed, where the bot's token is taken, Discord has the endpoint's address and a server is accepted. Nobody with an account in Slack is moved.
- **What stays Slack's.** The routes to a channel, and requesting leave.

`outbound:discord.com` now also lets the pictures of a decision, a comment, a verdict and a run's closing words go to Discord with the message; `outbound:files.slack.com` stays what lets them go to Slack. `notices` answers `to`, `discord` and `discordOn` beside `accounts`. A new collection, `discord-asked`, keeps where a decision was asked until it is answered; the records' version stays 6.
