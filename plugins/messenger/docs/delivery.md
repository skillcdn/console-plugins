# Delivery

A page of the messenger's design, whose rows are in the [README](../README.md#the-design): what every hook that sends holds to, and the log whoever keeps the messenger reads of what was sent.
Read it before you change how a hook keeps an event in `deliveries`, what it does when Slack asks to wait, the query `activity` or the Activity page.

## A delivery is at least once

Each hook keeps the event's id in `deliveries` and passes over one it has told, and reads the thread before it writes, so that a step asked or a channel told is not asked or told again.
A try that fails part way, Slack asking to wait or the console ending a call, keeps what it told for the try that follows: on the thread, a step once it is asked there, each direct message of it as it is sent and each channel's post as it is made; and on its failed line (`told`) whom a notice was sent on to, or that a leave event's line was said in its request's thread.
The try that follows asks directly those of a step the first did not reach, finding each one asked by the conversation Slack opens with them, and nobody twice; a step closed is asked of nobody.
The messages of a decision answered are drawn again so too: each one drawn has its record in `asked`, or in `discord-asked`, put away, and the try that follows draws those left ([decisions](decisions.md#once-it-is-answered)).
Slack or Discord asking to wait is told to the console as `retryAfterMs`, so that the hook's next try waits that long.
A decision's address is never written where someone it does not reach reads it, since a group conversation holds the requester too and a channel holds everyone: the buttons answer, and the link is to each reader's own decisions on the console.

## See what was sent

Passed over or failed, and why.

Who starts it: the messenger role.

The query `activity`, a line for each event the messenger had someone to send to, of every project it is on, kept a month:
when, of which kind, how it went and why, how many it was sent on to, and never which project, what it was about or whom it was for, since whoever keeps the messenger may not see them all ([ADR-0019](../../../docs/adr/plugins.md)); an event that was for nobody leaves no line of a board's, and an agent account's is not listed.

Tests: "the log of what was sent", "what stands in the way".
