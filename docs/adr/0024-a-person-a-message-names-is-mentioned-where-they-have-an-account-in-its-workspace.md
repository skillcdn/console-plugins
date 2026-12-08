# ADR-0024: A person a message names is mentioned where they have an account in its workspace

- Status: Accepted
- Date: 2026-12-08
- Adds to [ADR-0009](0009-a-message-about-a-persons-own-action-is-shown-as-theirs-under-the-apps-mark-and-as-the-plugins-where-nobody-matches.md), which matched people to their accounts by email, and to [ADR-0017](0017-the-console-decides-who-is-told-and-the-messenger-sends-on-what-it-told-of-which-each-member-chooses-what-reaches-them.md), point 5, which left how a message is carried to the messenger.

## Context

The messenger names people by the console's name for them: who did what a member is told of, who asks leave, who recorded it for them, who approved, rejected or sent it back, whose leave a channel is told of. Only those asked to decide in a request's conversation were mentioned. In Slack a mention reads as the person Slack knows, by the name people there use, a click away from their profile, and a plain name reads as text. The matching already says which account is whose in each workspace.

## Decision

1. **A person a message names is mentioned where they have an account in the workspace the message is in**, and named as before where they have none there: no account matched, or one in another workspace only, whose mention that workspace would not read.
2. **Everywhere a person is named**: a direct message of a member's own work and the day's message, a request's conversation and its thread, a direct message asking a decider, and a channel told of approved leave, struck through when it is cancelled.
3. **A mention tells whoever reads the conversation.** In a direct message the person mentioned is not there, and nothing reaches them. In a request's conversation and a channel it does: who approved is told when the thread says so, and a person whose leave a channel is told of is told with it. That was chosen.
4. **Where blocks are not read, a notification says the name**, never the mention's markup.
5. **An agent account is mentioned only in a direct message of a member's own work**, where it is not; in a request's conversation and a channel it is named, since the console wakes it itself and a mention could wake it again in Slack.
6. **A line of the day's message keeps who did it by the console's id beside the name**, an optional field, so that the message mentions them when it is sent; a line kept before names them.

## Consequences

- Slack writes the name it knows, which may differ from the console's.
- Someone approving leave is told of their own approval in the thread, and someone whose leave is approved is told of it in each channel a route names, a message more for each.
- Rejected: mentioning only in direct messages, where nobody is told (the conversation and the channel read people as people too, and the person decided they should); one setting per route for it (a choice nobody asked for yet).
