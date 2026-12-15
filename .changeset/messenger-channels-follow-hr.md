---
"@skillcdn/console-plugin-messenger": minor
---

A channel is now told of approved leave only where HR's calendar shows leave to everyone. Anyone of the workspace may join a channel, so leave that HR keeps to a team, or to HR and managers, is no longer told there.

- The person and whoever decides still read it in their conversation, as before.
- `activity` says `approved_unshown`, and HR's Setup page says it beside who sees who is out.
- This needs HR 0.10.0 or later, which says whether its calendar shows leave to everyone. With an older HR, no channel is told.

A channel line no longer says who recorded the leave for the person, which HR's calendar shows nobody.

A channel shared with another organization in Slack, or being shared with one, can no longer be a route:
- `route` refuses it (`shared_channel`), and `channels` no longer lists it.
- Each channel is asked about again before it is told. One shared since its route was written is passed over, and `activity` names it.
