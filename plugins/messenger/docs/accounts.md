# Accounts

A page of the messenger's design, whose rows are in the [README](../README.md#the-design): people matched to their Slack accounts by email, what the console is told of a match, who is matched, and what is removed of a member who was erased.
Read it before you change `slack-match`, `slack-people`, the job `match`, the hooks on a person's events, `accounts.ts`, `erased.ts` or the People page.

## Match people to their Slack accounts by email

Who starts it: the console, within the hour of a workspace's installation, then every day; the messenger role, with `slack-match`.

The job `match`, the command `slack-match`:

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
`slack-status` and the Connection page say of each workspace whether its accounts are told, and an administrator accepts one there with the same press or command, `slack-workspace <id> --accept`, which tells them at once.
A refusal of the console's is logged by its code and stops no matching.
An agent account's wake from Slack then says which member wrote, and whether a supervisor of the account did.

Tests: `accounts.test.ts`.

## See who is matched

Who starts it: the messenger role.

The query `slack-people`: matched in a workspace (each account with its workspace), no email in the console, no account with it in any, not checked yet; narrowed to a workspace.
The page says what each state means for whoever has no account, and what mends it, once over the list and only where someone stands in it, so that a row is a person beside their account or the word for why they have none, and a phone shows it whole.

Tests: "people".

## Remove what is kept of a member who was erased

Who starts it: the console, as an administrator erases a member for good (`console:person.erased`, which names them by their id alone); and the console every hour, with the job `keep`, for whoever it has no more.

`erased.ts` removes for good, with their versions, the records kept under the member's id, put away or not:

- What they chose (`preferences`), what waited for their day (`waiting`), the messages that asked them a decision (`asked`, `discord-asked`), and a sign-in at Discord left half way (`discord-states`).
- Their accounts in Slack (`links`), each first taken off the members of every conversation kept of that workspace (`threads`), their own requests' and those they were asked in.
- At Discord what a channel was told about their account (`discord-posts`), a bot's proof (`discord-proofs`), its message taken down where it is still open, and their link (`discord-links`).

Everything that asks nothing of Discord goes first, and the roles their link gave are taken back last.
Their links to an account are replaced, before anything is asked of Discord, by what is left of them: the member's id, the account's id and the roles the plugin gave, each once, put away and under no name.
A link put away before counts too: it is put away whatever Discord answered as its roles were taken back, so they are asked of once more.
Where Discord does not answer, the hook ends as failed with that alone kept, and the console tries it again; where Discord refuses a role, it stays kept and is tried again every hour, for a month at most, each try a line in the log that names nobody.
Where `outbound:discord.com` is off nothing can be asked: the link is removed, the log says that its roles were not taken back, and they are the server's keeper's to clear.
An account another member holds by now keeps its roles and what was posted about it.
Nothing is said to the console of a member it has no more: it removes what it was told of their accounts itself.

What stays, and why:

- The member's id where it is the console's own way to name someone who was there: who a leave thread is about and whom its steps asked (`threads`, 400 days), whom an event that failed part way had reached (`deliveries`, 30 days), who gave out a link, accepted a workspace or a server or connected Discord (`connections`, `apps`, `discord-servers`, `discord-apps`).
- Who installed the app in a Slack workspace, by their Slack id (`connections`): it is said of the workspace, and an installer is not matched to a member.
- A line of someone else's day that names them as who did something, by name (`waiting`): forgotten within three days, as every line is.
- What was written in Slack and at Discord: the messenger takes back no message of a conversation.

The hourly pass is for an event that failed five times, which the console does not send again, and for one that never came.
It looks at whose `links`, `preferences`, `asked`, `discord-asked` and `discord-links` are kept, asks the console of each it does not list, twenty an hour and each by themselves since the list is bounded, and forgets only whom the console answers that nobody is there:
a read that fails forgets nobody, is a line in the log, and is tried the next hour, and a list that names nobody says nothing of anybody.
One whom the console or Discord did not answer for keeps nobody after them waiting: the hour's share is gone through to its end.

Tests: `erased.test.ts`.
