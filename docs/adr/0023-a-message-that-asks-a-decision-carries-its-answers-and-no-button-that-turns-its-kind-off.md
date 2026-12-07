# ADR-0023: A message that asks a decision carries its answers, and no button that turns its kind off

- Status: Accepted
- Date: 2026-12-07
- Amends [ADR-0015](0015-what-a-person-is-told-of-their-own-work-is-theirs-to-choose-on-the-console-and-through-their-agent.md), point 3, under which each message carries a button that turns its kind off.

## Context

A decision told at once asks its whole question in the message: its body under it, a button for each option, the console's page for an answer in one's own words, and the page that chooses what reaches one in Slack. The button that turns the kind off came last, beside the answers, in the same row of buttons. The message read crowded, and a press meant for an answer could turn off every decision to come.

## Decision

1. **A message that asks a decision with its options carries no button that turns its kind off.** Its buttons are its answers alone. The link to the page that chooses what reaches one in Slack stays under them, and the kind is turned off there or with `notify`.
2. **Every other message keeps the button**: a task's, an agent account's, a decision of one's own answered, and a decision told without options to press (answered already, with fewer than two options, or not to be read).
3. **A message sent with the button before still turns the kind off when pressed**, as it did.

## Consequences

- Turning decisions off takes the page, or `notify`, in place of a press in the message: they are what waits on the person's answer, and keeping them is the safer side of a press missed.
- Rejected: dropping the button from every message (a task's message has the one button, and turning off what is noisy is what it is for); moving it into an overflow menu of the message (a control of its own beside the answers, for the same click the page gives).
