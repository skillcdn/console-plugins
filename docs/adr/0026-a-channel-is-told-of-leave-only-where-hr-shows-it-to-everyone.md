# ADR-0026: A channel is told of leave only where HR shows it to everyone

- Status: Accepted
- Date: 2026-12-09
- Adds to [ADR-0020](0020-what-a-channel-is-told-of-leave-follows-hrs-own-settings.md), whose decision it carries from the kind to the leave itself.

## Context

ADR-0020 made what colleagues read of a leave HR's to decide, and HR's view of a request said whether they may read the kind. It did not say whether they may read the leave at all. HR keeps the calendar to everyone, to a person's team, or to HR and managers (`calendarVisibility`). The messenger told a route's channel of approved leave whatever HR kept it to, though anyone of the workspace may join a channel, and the keeper who chooses it need not be of HR.

A channel line also said who recorded the leave for the person, which the calendar shows nobody. And a channel may be shared with another organization in Slack, whose people read it and whom no setting of the console speaks of.

## Decision

1. **HR's view of a request says whether its calendar shows the leave to everyone** (`shownToAll`). **The messenger tells a channel only then**: not where HR keeps leave to a team or to HR, and not where an older HR does not say. No channel can be held to a team, so a team's calendar is told in none.
2. **A channel line says who is out and when**, the kind where `typeShown` allows, and nothing of who recorded it or why.
3. **A channel shared with another organization in Slack, or being shared, is no route.** It is refused when the route is written and left out of the channels listed. Each channel is asked again before it is told, and one shared since is passed over, which the activity log says.

## Consequences

- An organization that keeps leave to a team, or to HR, has no channel told of it. The person and whoever decides still read it in their conversation. HR changes this, not the keeper, and HR's Setup page says so beside the setting.
- One more call to Slack for each channel told, `conversations.info`, which its limits allow many times over.
- A messenger reading an HR before 0.9.1 tells no channel. The two are released together.
- Rejected:
  - Telling a channel under a team's calendar, which would hand HR's line to whoever chose the channel.
  - A setting of the messenger's for it, which ADR-0020 rejected for the kind.
  - Telling where an older HR does not say, which tells what HR may keep.
