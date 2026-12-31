# Accounts

A page of the messenger's design, whose rows are in the [README](../README.md#the-design): people matched to their Slack accounts by email, what the console is told of a match, who is matched, and what is removed of a member who was erased.
Read it before you change `match`, `people`, the job `match`, the hooks on a person's events, `accounts.ts` or the People page.

## Match people to their Slack accounts by email

Who starts it: the console, within the hour of a workspace's installation, then every day; the messenger role, with `match`.

The job `match`, the command `match`:

- In each workspace, or the one named, one person by login among everyone of the workspace for the messenger role, which keeps the matching for every project (`arg.person({ anyone: true })`, the console's ADR-0185), the directory against `users.list`, two hundred a page,
  bots, the deleted and the accounts of another organization in Slack left out (one a channel is shared with, whose addresses nobody here governs; an account is the workspace's own, or of the Enterprise organization it is part of), a link per person and workspace.
- One person by `users.lookupByEmail` in each workspace on the hooks `console:person.email_changed`, `console:person.reactivated` and `console:person.deactivated`.

Tests: `matching.test.ts`.

## Tell the console whose each Slack account is

Where an administrator turned `people:accounts` on.

Who starts it: the console, with every matching, every hour, and when a workspace is taken away.

`accounts.ts`, of a workspace an administrator of the console answers for, having accepted it (of one connected before that was kept, having given out the link it was installed through):

- Each live link said with `ctx.console.accounts.put`, the person, the workspace and the account by Slack's ids, as `slack`.
- A link dropped taken back.
- Every hour, and after matching everyone, what the console keeps of each workspace brought to its live links, so that one it was not told of is said and one that is gone is taken back.
- Everything said of a workspace taken back when the workspace is taken away, or where whoever accepted it administers the console no more, by the hourly pass at the latest, also where the capability was off meanwhile.

Only a link the matching wrote is said, from the address Slack keeps for the account against the console's for the person: no name, message, argument or page reaches it.
`status` and the Connection page say of each workspace whether its accounts are told, and an administrator accepts one there with the same press or command, `workspace <id> --accept`, which tells them at once.
A refusal of the console's is logged by its code and stops no matching.
An agent account's wake from Slack then says which member wrote, and whether a supervisor of the account did.

Tests: `accounts.test.ts`.

## See who is matched

Who starts it: the messenger role.

The query `people`: matched in a workspace (each account with its workspace), no email in the console, no account with it in any, not checked yet; narrowed to a workspace.

Tests: "people".

## Remove what is kept of a member who was erased

Who starts it: the console, as an administrator erases a member for good (`console:person.erased`).

What is kept under their id is removed with its versions: their accounts in Slack and at Discord, what they chose, what waits for their day, and a sign-in at Discord left half way.
The roles their account at Discord was given are taken first, while the link still says which.

Tests: `discord/links.test.ts`, "a member who was erased".
