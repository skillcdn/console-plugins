# Kinds of leave, holidays and the configuration

A page of HR's design, whose map is the [README](../README.md#the-design): what HR sets up for the workspace before anyone requests leave, a country's start, the kinds of leave with the rules each is taken by, the holidays, and the configuration, and where an organization's own rule goes.
Read it before you change `setup`, `type`, `types`, the holiday commands or a calendar, `configure` or `config`.
Its tests are in `src/server/leave/settings.test.ts` (`setup`, the configuration, the policies, the kinds and the holidays as their commands write them and read them back) and `src/server/leave/holidays.test.ts` (the calendars).

## Set leave up for a country

The kinds of leave, a default policy from a preset, the holidays of this year and the next.

Who starts it: HR, once, with the three questions of the Setup page or the command.

The command `setup`, which also names the calendar the daily job writes the year ahead from, and answers with what the preset chose that organizations set differently, the time zone and the line among it, for HR to compare with their rule.

Tests: `setup` writes the kinds, the policy and the holidays; runs again changing nothing; says what the preset chose; says so when the workspace keeps UTC; is HR's alone.

## Keep the kinds of leave

Named by language, one language being enough, each with how it is requested and how its approved leave is cancelled.

The command `type`, which reads the rules back in sentences; the query `types`, each kind with the same sentences in the caller's language (`summary`).

Tests: written with names; annual leave stays on the policy's balance; names malformed refused; a new kind is cancelled at once by the deadline its requests keep, or until the day before where they keep none, then by a decision; at once up to no days refused; the rule of cancelling written and read back.

## How a kind of leave is taken

How far ahead, a request past that, approval as written, the part of a day.

The fields:

- `notice` (none, days before, by a time the day before, by a time the same day, in the workspace's time zone)
- `late` (refused but to HR, allowed and marked, or written by a manager or HR alone; with no notice, it is the rule of days gone by)
- `autoApprove` (never, always, which takes a late request too, or up to a number of days and in time)
- `unit` (day, half, quarter)

Tests: each notice to the minute; each rule of a late request; HR not bound, a manager bound under `refuse`; approved as written up to a number of days; each unit, and a part the kind does not take refused; `type` reads the kind back in a sentence, what a late request, or one for days gone by, meets under each way of approving included.

## Keep the holidays

A country's from a built-in calendar, the organization's own by hand.

The commands `generate-holidays` and `holiday`, the query `holidays`.

The public holidays: Korea's as the Regulation on Public Holidays has them in 2026, with Labour Day and Constitution Day since 2026-05-01 and the substitute-holiday rules, the lunar dates from a table of years the code names (2025 to 2028; another year is refused until added); the US federal ones from their rules, observed on the nearest weekday.
What the law said besides is with [the presets](balances.md#what-the-law-said-as-the-presets-have-it).

Tests: written and removed; a year the table lacks refused; a calendar unnamed refused.

## Keep the configuration

The line, how far back a request may lie, who sees what, the working days, the holiday calendar.

Who starts it: HR, on the Setup page or with `configure`.

One record of the collection `config`, read by `hr`, its versions kept, the query `config`, which also says the workspace's time zone and language and whether anyone set them, and whether the console keeps its people apart (`peopleApart`, from its `peopleVisibility`); the defaults until it is written.
Where it does, the Setup page, `setup` and a `configure` that leaves something open to everyone say whom everyone then is.

Tests: the defaults, then what was given; the working days in order; HR's alone; whom everyone is said where the console keeps its people apart, and not where it shows everyone.

## Make it yours

Most of what an organization wants is a policy, a preset and the fields it overrides, and a line with its exceptions, on the Setup page or with `console plugin hr policy` and `configure`.
A rule no field expresses is a change to `src/server/leave/rules.ts` or `approval.ts`, proven in the tests beside them; a country's calendar is a generator in `src/server/leave/holidays.ts`; a preset is an entry of `src/server/leave/presets.ts` with its `about` saying what law or practice it follows; a kind of leave a workspace should start with is a line of `src/server/leave/types.ts`.
A fork publishes under its own scope, as [docs/guide/releasing.md](../../../docs/guide/releasing.md) says.
