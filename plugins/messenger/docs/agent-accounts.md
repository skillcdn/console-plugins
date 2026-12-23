# Agent accounts

A page of the messenger's design, whose rows are in the [README](../README.md#the-design): an agent account the console does not hear from, one its usage limit stopped, and the return of either, told to whom the console told of it.
Read it before you change what `console:agent.state_changed` keeps in `silences` and `limits`, or the job `unheard`; how an agent account stands is one of the kinds sent on, on [notices](notices.md#what-happened-by-the-kind).

## Tell of an agent account long unheard

Who starts it: the console, on `console:agent.state_changed` and every five minutes.

The console says a state as it changes, and tells whom the account reports to each time, so the hook keeps each account the console says is `unheard` in `silences`, from the event's time, with whom the console told of it, whether or not Slack is connected.

The job `unheard`:

- An account unheard for half an hour told to them, once, with what to look at (its machine on and awake, its account logged in there).
- One heard from again told once it has run for ten minutes, to whom the console told of that, and its record put away.
- So that a machine that wakes for a few minutes in its sleep says nothing, an account back before anyone was told being put away unsaid and one unheard again within the ten minutes staying as told.

An account that stopped, was refused or failed meanwhile is put away, that being sent on as it comes, as is one that left; one heard from again within a usage limit already said is followed as one running again, and put away unsaid once that lasted, its return being the limit's to tell.

Each as they chose, at once or in the day's message; counted as told where the console told nobody, or they keep the kind out of Slack; a message Slack did not take tried at the next run, for whoever was not told yet.

Tests: "an agent account unheard".

## Tell of an agent account its usage limit stopped

And when it comes back.

Who starts it: the console, on `console:agent.state_changed` and every five minutes.

### What the console says

The console says such an account `failed`, with `usage_limit` for why (`detail`) and, where the product named one, the moment the limit resets (`until`), read as data: an instant still to come, or none;
and, where the product said which, the window the limit stands in (`window`, by the product's name for it, `5-hour` or `weekly`; the console's ADR-0232), read as data too: a name of at most 40 characters on one line, or none.

### What is sent at once

The hook sends it on at once to whom the console told, as how the account stands, in the plugin's words and never the console's word quoted: that it reached its usage limit, that it comes back by itself, and when the limit resets, its window named where the event names one ("its 5-hour limit", "주간 한도";
a window of one model's as it comes, "weekly fable"), the moment written by Slack to each reader in their own time zone, with the clock of the workspace's zone and the zone named where Slack writes none, as in a notification and in the sentence kept for a day's message; or that its product did not say when.

The account is kept in `limits` once that was sent, and where the console told nobody, with the moment said, so that a delivery tried again tells whoever the first try did not.

The same limit said again sends nothing, the account heard from after its machine slept or stopped again after a few minutes at work, unless it resets half an hour or more later than was said, or at a moment where none was said: that is sent, with the new moment, since whoever was told waits for the one they were given.

### Its return

The account running again is kept from the event's time, with whom the console told of it, and the job `unheard` tells them once it has run for ten minutes, once, and puts the record away; unheard meanwhile it is not known to run, and the ten minutes count anew; stopped, refused or failed otherwise it is put away, that being sent on as it comes.

So a limit met several times running is one message when it begins and one when the account is back.
A silence within a limit is told as any is, and the account's return once for both.

Each as they chose, at once or in the day's message; nothing kept while Slack is not connected; the return tried at the next run where Slack did not take it.

Tests: "an agent account stopped by its usage limit".
