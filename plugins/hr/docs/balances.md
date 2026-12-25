# Balances, policies and the ledger

A page of HR's design, whose map is the [README](../README.md#the-design): the policies and their presets, how a balance is counted from the ledger, the lines HR writes by hand, and what the daily job writes as time goes by.
Read it before you change a policy's fields or a preset, the settlement, `balance`, `ledger`, `adjust`, `recount`, `reverse`, `accrue`, `export` or the daily job.
Its tests are in `src/server/leave/ledger.test.ts` (the commands that write the ledger, what a policy caps and carries over, a history entered late, the export), `src/server/leave/jobs.test.ts` (the daily job), `src/server/leave/rules.test.ts` (the periods, the tiers, the credits each policy owes and what is in time) and `src/server/leave/balance.test.ts` (the settlement of a ledger).

## Keep the policies

From a preset, field by field.

The command `policy`, the queries `policies` and `presets`.
A policy keeps a name HR gave it, one text, else the preset's in the reader's language.

Tests: a policy from a preset with overrides, made the default; malformed tiers, an impossible carry-over, a bad key refused; the name and the sentence in the reader's language; read back with its first period and its first year; HR's alone.

## A policy, field by field

- `basis` (periods from the hire anniversary, or from a fixed month and day)
- `earning` (the period's days are for the year served before it, as Korea has it, or for the year ahead)
- `firstPeriod` (what the first fixed period start before the first anniversary grants: prorated by the days served or ahead, the base in full, or nothing)
- `firstYearMonthly` with `monthlyUntil` and `monthlyMax` (one day per completed month in the first year, usable until the first anniversary or the period's end)
- `tiers` (completed years → days)
- `tenureAt` (the tier read at the period's start or its end, the latter giving the extra day in the year the anniversary falls)
- `accrual` (upfront at the period's start, monthly, semimonthly, every two weeks, or by hand)
- `cap` (the balance an accrual stops at)
- `carryOver` with `carryOverDays` and `carryOverMonths` (nothing, everything, or up to a number, usable for some months)
- `advanceDays` (how far below zero a person may go)
- `countDays` (working days, or every day)
- `rounding` (a prorated figure exact, or up to the half or the whole day)
- `reminderDays` (days before expiry HR is reminded, as a task)
- `payoutUnused` (unused days at expiry recorded as a payout owed or as expired)

The presets (`src/server/leave/presets.ts`) are `kr-statutory`, `kr-fiscal-year`, `us-accrual`, `us-frontloaded`, `fixed` and `manual`; `console plugin hr presets` prints every field each sets.

## What the law said, as the presets have it

Korea:

- 15 days after a year with 80% attendance, one day per full month in the first year up to 11, one more every two years from the third year up to 25 (art. 60);
- the first year's days lapse at the first anniversary (since 2020-03-31);
- the year's days arise the day after the year is completed, so a person who leaves on the anniversary's eve gets the first year's monthly days alone (Supreme Court 2021다227100; the Ministry's reading since 2021-12-16), which `creditsDue` keeps;
- the use-promotion notices six and two months before expiry (art. 61), which the reminders time;
- unused days owed as pay unless promoted.

The fiscal-year basis is practice, not statute: it must leave no one worse off than the hire-date basis, and the difference is settled at termination, by HR.
An amendment promulgated 2026-06-09 (Act 21784) lets a worker take leave in units of time from 2027-06-10, half days at least and up to five days a year under the draft decree: the kinds here take half and quarter days where HR allows it, and hours are a later feature.
Workplaces under five people are outside article 60 as of 2026; the attendance rate the plugin cannot know is HR's to apply by adjustment.

United States: no federal vacation mandate; state sick-leave laws accrue by hours worked, which attendance will bring; California and like states forbid use-it-or-lose-it and owe unused vacation at termination, so `us-accrual` carries everything over under a cap.

What it said of the public holidays is with [the holidays](kinds-and-holidays.md#keep-the-holidays).

## How a balance is counted

- Every credit (a grant, an accrual, days carried over, a positive adjustment) is a bucket with the last day it may be used.
- Every use takes from the bucket expiring soonest that is valid on the leave's first day.
- A cancelled leave's `use` and its `reverse` cancel each other, and so do a line reversed by HR or by `recount` and the `reverse` that names it.
- An expiry or a payout closes the bucket it names, and takes what is left of it: a use or an adjustment written afterwards for a day before the expiry took those days first, so that the line counts for less than it says, in the balance's figures, the ledger and the export alike, which is what happens when a person's past leave is entered after they were enrolled.

What is available on a day is the buckets valid that day less what was taken and what waits.
The figures of a period come to what is available: what the period before left and still holds (`carriedIn`, with the days carried over), plus what was granted and adjusted, less what was used, what waits and what expired or was paid out.
A request for a period to come is checked against that period's grant before it is written, under a policy that gives the period's days upfront.
The ledger is append-only: a mistake is corrected by another line, and the versions of the other records keep who changed what.
The settlement is `src/server/leave/balance.ts`, and the rules of periods, tenure, tiers and credits are `src/server/leave/rules.ts`, both pure and both tested on their own.

## Read a balance

Granted, used, waiting, expiring, available, by kind, for the period.

Who starts it: the person; their manager; HR; where the configuration opens it to everyone, whoever the console shows that person.

The query `balance`, with `--buckets` every credit and what is left of it, and the day the person was hired and the last day HR set for them to themselves, those above them and HR alone.

Tests: own, a manager's, HR's; a colleague it is opened to reads the figures and neither day; refused beyond the configuration; nothing for a person not enrolled; the credits only when asked.

## Read one's own ledger

The query `ledger`, the newest twenty unless told otherwise, each line as it is read with the days left after it (`after`), a day's lines in the order they happened, a reversal after what it undoes, an expiry or a payout by what it took and left out where it took nothing.

Tests: under the balance's rule; the newest lines, and no field beyond what is read; `after` through a cancelled request.

## Give or take days by hand

The command `adjust`, a line of the `ledger`.

Tests: credits and debits in quarters, with the expiry; refuses zero, a payout that gives, a grant that takes, a kind without a balance; is HR's alone, for anyone but themselves, whose own are another HR's or an administrator's (`own_record`).

## Bring a person's lines to the policy

The command `recount`: the lines the policy wrote and no longer owes, a grant it now owes otherwise, and the expiries and payouts that closed them, each reversed by a line of its own; then what the policy owes, written.

Tests: reverses what the policy no longer owes and writes what it owes, once; the balance as the policy now has it; HR's alone, for someone enrolled.

## Undo a line written by hand

The command `reverse`, a `reverse` line naming the line it undoes, with HR's note; a request's lines go with `cancel`, the policy's with `recount`.

Tests: undoes once; refuses the policy's lines, a request's, one that does not exist, and anyone but HR, and HR a line of their own balance; the ledger says the line was reversed.

## Write what time brings

The days due, the expiries, the carry-overs; leave off for leavers; reminders.

Who starts it: the console, daily at 03:00 in the workspace's time zone; HR by hand.

The job `daily` and the command `accrue`, idempotent by refs and marks; tasks on the board project for days about to expire, a period to grant by hand, a leaver to settle; the catch-up for a deactivation the hooks missed.
A reminder is written from the day it is due through the sixth after it, for a run that was missed, and says how many days are left as it is written.
The job alone, before it writes what is due, finishes the requests an answer or a call left half done: [an answer the hook did not hear, and approved leave that took no days](requests.md#approve-or-reject).
A task the board refuses, its project archived or the console not answering, whether the job or a hook asked for it, waits as a record of `chores`: the job writes it at the start of its next run, once, and asks the board again each day until it takes it, for the thirty days a chore is kept.

Tests: writes what is due and nothing twice; turns off a person deactivated in the console and asks HR to settle, unless the hook did; reminds once, from the day a reminder is due through the sixth after, with the days left as it is written;
asks for a manual period; writes next year's holidays; goes on where the board refuses a task, and writes a leaver's once the board takes it, whether the job or the hook found that they left;
settles an answer the hook never heard, to the end of the line, to its next step and for a cancellation, each once though run twice; leaves an answer to the hook for an hour, to the millisecond; changes nothing where the decision still waits or the console does not show it;
goes on where the console does not answer a decision's read or the store refuses a write, of the request or of the days, finishes the other requests and that one at the next run, nothing said twice;
takes the days of approved leave that took none, by a decision in its decider's name and as it was written in its writer's, not within the hour, six days after its last day and not seven.

## The year as a file

The query `export`, CSV of the ledger or the requests, a text a spreadsheet would take for a formula written as text.

Tests: the header and a line per record; a formula kept as text; HR's alone.
