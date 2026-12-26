---
"@skillcdn/console-plugin-messenger": minor
---

Approved leave can be told in a Discord channel, and whoever asked for leave is told at Discord what became of it.

- **Channels.** The Routes page lists the channels of each accepted Discord server beside Slack's, and `route <channel id>` takes one, the agents' channel aside. The line says who is out and when and mentions the person, by the same rules as in Slack, and is struck through once the leave is cancelled. It is told only of someone who linked their account and is in that server.
- **A channel everyone reads is asked about.** A Discord server may hold people the console does not know, so a channel that everyone in it reads is refused until whoever adds the route says that they may read who is on leave (a box on the page, `--open` on the command). A channel opened to everyone later is told nothing until then, and Activity says so.
- **What became of a request.** A member told at Discord hears that their leave was approved, rejected with its note, sent back or cancelled, and that a step of it was approved, with who decided, and nothing of what they did themselves, which it knows of a cancellation from HR 0.11.4. It follows their choice for answers to what they asked, at once or in the day's message. In Slack the request's thread says it, as before.

The bot must see a channel and may write in it: allow it to at Discord where a channel is missing from the list. Nothing is told anywhere until a route is added.
