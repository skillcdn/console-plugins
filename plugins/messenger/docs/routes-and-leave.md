# Routes and leave

A page of the messenger's design, whose rows are in the [README](../README.md#the-design): the routes of a plugin's events to channels in Slack and at Discord, and HR's leave: its shortcut and forms in Slack, its command and forms at Discord, the thread of a request, whoever asked told at Discord, the channels told of approved leave, and what the messenger reads of HR.
Read it before you change `route`, `unroute`, `routes`, `channels`, the Routes page, the endpoints `slack` and `discord` where they serve leave, the hooks on HR's events, `src/server/discord/channels.ts` and `leave.ts` beside it, or the module `src/server/integrations/hr/`.

## Say which kinds go to which channel

In which language, under whose name.

Who starts it: the messenger role, on the Routes page.

- The command `route`: a channel of the workspace named, which is needed where the app is in several, checked with `conversations.info` there:
  a private one the app is not in refused, and one shared with another organization in Slack, or being shared, refused (`shared_channel`) and not listed ([ADR-0026](../../../docs/adr/messenger-messages.md)); the channel reading the workspace's language unless said, else that of whoever adds the route.
- The command `unroute`, of either messenger's.
- The query `routes`: each with its messenger, its workspace or server and whether the app is installed there, or the server accepted, now.
- The query `channels`: of a workspace, or of a Discord server by its id; with none named, the default workspace's, or where Slack is connected nowhere the one server's.

A channel whose id is a number is Discord's, and the same command writes its route ([ADR-0037](../../../docs/adr/messenger-messages.md)):

- It is asked of Discord and refused where the bot sees no such text channel (`unknown_channel`), its server is none the messenger knows (`unknown_server`) or waits for an administrator (`not_accepted`), or the bot may not write in it (`channel_silent`).
- One that everyone in the server reads, by the permissions its overwrites leave to everyone's role, is refused (`open_channel`) until whoever writes the route says that they may (`--open`, or the box the page shows then), since a server lets in people the console does not know.
- It is told under the app's name alone, a bot writing under no other: `--as person` is refused (`app_only`).
- `channels` lists the text channels the bot sees and writes in, as Discord orders them, each with its category and whether everyone reads it (`private` where not), and never the agents' channel, which `route` refuses by its id too (`agents_channel`).

On the Routes page workspaces and servers are one choice, shown where there are several, and the rest of the form follows what is chosen.

Tests: `routes.test.ts`; `discord/channels.test.ts`, "a route to a channel at Discord" and "the channels of a server".

## The leave shortcut

Present while HR is.

Who starts it: the console, when HR is enabled, disabled or upgraded.

The hooks `console:plugin.enabled`, `console:plugin.disabled`, `console:plugin.upgraded`: the manifest written again, with the shortcut while HR is on in a version this plugin reads.
One global shortcut for HR, of the five an app has, named 휴가 in Korean and Time off in English, never with the word "leave", since Slack's own `/leave` leaves the channel and the `/` menu lists the two together.

At Discord it is a command of each accepted server, `/time-off`, 휴가 in Korean, and for the same reason never "leave", by which someone would think to leave the server.
It is written beside `/link` as the server is accepted, as HR is enabled, disabled or upgraded, and by the hour where it was not written, each time only where the server's commands differ (`leaveCommand` on the server).
Only while HR has a kind of leave to ask for, as its `types` answers the plugin, one enabled among them: a server lets in people the console does not know, and a command that could only refuse is none to show them.
So HR's first kind brings the command within the hour, and its last one disabled takes it away so; where HR does not answer the plugin its kinds, the command stands.
Everyone in the server sees it in the list, and whoever keeps the server says otherwise in the server's own settings of its integrations, which no bot writes.
Where Discord refuses it the server says so (`commands`), as of `/link`.

Tests: "the hourly job and HR's lifecycle"; `discord/leave.test.ts`, "the command in a server's list".

## Request leave from Slack

Who starts it: a matched person, with the shortcut.

The endpoint `slack` (a webhook, its signature verified first, five minutes of skew at most, answered in the workspace the press came from, the presser matched by their account there):

- HR's `types` and `balance` read for the person, the form opened with `views.open`, what they have left above it.
- A notice in its place for someone HR keeps no leave for, whom HR would refuse whatever the kind.
- The kind chosen first annual leave where it is offered, as HR's own form does, and choosing another drawing the form again for it with `views.update`, the days kept: its parts of a day by its unit, its reason asked, optional or left out, its rules in HR's own sentence (`summary`) under it.
- The submission HR's `request` for the person, HR's refusal said beside the field its code is about, the workspace kept on a thread with nothing written yet so that the request's thread is begun there.
- Answered within the request alone ([ADR-0011](../../../docs/adr/messenger.md)).

Tests: `interactions.test.ts`.

## Cancel one's leave from Slack

Who starts it: a matched person, with the same shortcut.

The endpoint `slack`:

- The form lists the person's leave from today on that HR says they may cancel (`requests` for them, `cancellable`), the nearest five, each with a button.
- A press pushes a form over it (`views.push`), with the leave read for them (`request-view`), what cancelling it comes to by HR's rules, at once or a decision and whose (`cancellation`, `cancelDeciders`), and a reason.
- Its submission HR's `cancel` for the person, HR's refusal said beside the reason, the pushed form saying at once what became of it, and the form below drawn again without the leave as the person closes it and goes back (`notify_on_close`, `view_closed`, `views.update`), which the three seconds of the submission would not hold.

Tests: `interactions.test.ts`, "one's upcoming leave, and its cancellation".

## Request and cancel leave from Discord

Who starts it: a person with an account linked there, with `/time-off` in an accepted server.

The endpoint `discord`, by the rules of the form in Slack and through the same calls of HR for the person; everything it answers is shown to whoever typed or pressed alone, and nothing of it is written in the server:

- The command answers what they have left, their upcoming leave with a button that cancels each of the nearest five, and a button for each kind they may request, fifteen at most, the rest on HR's page, to which it links.
  An account linked to nobody is told where to link it, and whoever HR keeps no leave for, or would refuse whatever the kind, is told that instead.
- A kind is pressed before the form opens, since a form at Discord is not drawn again as a choice in it changes: the form has the kind's rules in HR's own sentence, a first and a last day, a part of a day by the kind's unit, and a reason asked, optional or left out.
- Discord's forms have no calendar, so a day is written, the first filled with today: `2026-12-28`, `2026.12.28`, `20261228` and `2026년 12월 28일` are one day, and what names no day of a calendar is refused before HR is asked.
- What HR refuses is said with the whole reason they wrote, which they would otherwise lose, and a button that opens the form again with its days and its part.
- Once HR took it, the answer is drawn again as what became of it: approved at once, or whom it waits for.
- A cancel button opens a form with the leave and what cancelling it comes to by HR's rules, and its answer says whether it is cancelled or whose decision that waits for.
- Whoever decides, the channels and the person themselves are told of it by HR's events, wherever it was requested; a thread in Slack of a request made at Discord goes where one made on the console does ([below](#tell-a-requests-thread)).

What a button carries is read as what anyone could send: a kind, a leave, a day or a part of another shape is answered as nothing of the application's, and HR decides whose leave it is.

Tests: `discord/leave.test.ts`.

## Approve or reject from Slack

Who starts it: a matched person, with a button.

The endpoint `slack`:

- `decisions.answer` for the person, by the option's key, on their plate alone.
- A refusal told to the presser alone through the address the press carried, Slack's own and no other.

Tests: "a decision's button".

## Tell a request's thread

Who starts it: the console, on HR's events.

The hooks `plugin:hr:leave-requested` and the seven after it, in one workspace: the one the request was made in, else the first the person has an account in, the default first, else the first a decider has one in.

- A group conversation of the person and whoever the line asks (eight at most, an agent account never among them nor asked directly, since the console wakes it itself and it presses no button) with an account there, the request its first message in the person's name and picture, each step a message threaded under it with the buttons,
  those it asks outside the conversation asked directly, in the thread's workspace or else in one they have an account in, in their language, whose leave it is, its kind, its days and its reason above the buttons, and closed in that language with the request kept above how it ended, since no conversation says it there.
  A step asks ten directly at most: whoever it asks beyond them is asked by the console alone, and the delivery's line says how many (`thread:<n>`, `next_step:<n>`, `cancel_asked:<n>`), which the Activity page reads out.
- Every answer, from the board or from Slack, closes its step and is said in the thread.
- A step closed as approved, rejected or sent back with no name where HR names nobody, and a cancellation rejected said so.
- Someone the console erased, whom HR answers with `erased` and a stand-in for a login, named "a removed member" in the message's language where a message is about them, and by nobody where it says who decided: neither mentioned, asked into the conversation nor spoken for, though their account is kept a moment longer.
- Whoever a message of it names (who asks, who recorded it for them, who is asked, who approved, rejected or sent it back) mentioned where they have an account in the workspace it is in, which tells them in the conversation and nobody in a direct message, else named, and a notification saying the name ([ADR-0024](../../../docs/adr/messenger-messages.md)).
  An agent account is mentioned only in a direct message of a member's own work ([notices](notices.md#how-a-message-reads)); in a request's conversation and in a channel it is named, not mentioned, since the console wakes it itself and a mention could wake it again in Slack.
- The cancellation of leave approved as it was written, which had no conversation, opens one of the person and whoever decides it.

Tests: `thread.test.ts`, "a request", "the steps", "the end of a request", "how many a request asks in Slack"; `ui.test.ts`, "a delivery's note of a step asked".

## Tell whoever asked, at Discord

Who starts it: the console, on HR's events.

A request has no thread at Discord, where whoever keeps a server could read it ([ADR-0037](../../../docs/adr/messenger-messages.md)): a decision of it is asked in a direct message as any other is ([discord messages](discord-messages.md#which-messenger-tells-a-member)), and what became of it is said to whoever asked, in theirs, where they are told at Discord.

- A step approved with the next one asked, the leave approved, rejected, sent back or cancelled, and a cancellation rejected: each in its own words, with its kind and days, who decided it, or cancelled it for them, where HR names someone, the note of a rejection or of one sent back, and the way to their own leave on HR's page; never their own reason.
- It is an answer to what they asked, and follows their choice of those (`answered`), at once or in the day's message ([notices](notices.md#choose-what-of-it-reaches-one)).
- The console's own notice of an HR decision answered is not sent on besides, where HR answers the messenger: it says a step was answered, and nothing of a request with several.
- Nothing is said of what they did themselves, leave they cancelled at once among it (`cancelledBy`), nor of leave recorded for them that asked nobody.
- Whoever is told in Slack reads it in the request's thread, and not here.

The delivery's line counts them (`told:1`) where no channel and no thread was written to, and says `nothing_there` where nobody was to be told.

Tests: `discord/leave-told.test.ts`.

## Tell the channels of approved leave

And strike it through when cancelled.

Who starts it: the console, on HR's events.

The routes of `hr:leave-approved` of the workspaces the app is installed in, each told only of someone with an account in its workspace, and only where HR's calendar shows the leave to everyone (`shownToAll`), never where HR keeps it to a team or to HR or does not say ([ADR-0026](../../../docs/adr/messenger-messages.md)).

- Each channel asked first whether it was shared since with another organization in Slack, and passed over if so: who is out, mentioned, which tells them, and when, the kind where HR shows it to colleagues (`typeShown`, [ADR-0020](../../../docs/adr/messenger-messages.md)), and never the reason or who recorded it.
- Struck through under the same name when the leave is cancelled.
  A channel Slack will not change the post in, gone or closed to the app since, is named on the delivery's line (`cancelled_partly`), as one refused at the approval is (`approved_partly`), and the others are struck through.

A post already made stays as it was written.
One cancelled after HR's setting changed is struck through as the setting is then, its kind said or left out as HR shows it at the cancellation.

At Discord by the same rules, under the app's name:

- Told only of someone whose own account is linked there and who is in that server, whom it mentions and rings, and nobody else (`allowed_mentions`).
- The channel is asked again first: one that everyone in the server came to read since is told nothing unless the route says they may (`open_channel` on the delivery's line), and one gone, closed to the bot or of a server nobody accepts any more, the same.
- Where the bot can write nowhere, its token refused (`discord:no_token`) or Discord turned off (`discord:off`), the line names each channel that was not told, and each whose post still says someone is on leave who is not.
- Each post is kept (`discord-posts`), so that a try again posts nowhere twice, and a cancellation strikes it through, ringing nobody, though its route was taken away since; one deleted there is done with.

Tests: "the end of a request"; `discord/channels.test.ts`, "approved leave in a channel at Discord" and "cancelled leave in a channel at Discord".

## HR, as the messenger reads it

The module `src/server/integrations/hr/` is written against HR's contract ([plugins/hr/README.md](../../hr/README.md), "The contract") from 0.12.0 on (`>=0.12.0`), the first HR built for console 0.9 as the messenger is.
The range is a floor alone: HR's contract only grows while HR is built for the same line of the console, so a later HR answers all the module reads, and what it adds is left unread.
An HR before it is left alone, which the Connection page says.
It hears the eight leave events, calls `request-view` as itself and `types`, `balance`, `requests`, `request-view`, `request` and `cancel` for a person, and answers HR's decisions with the option keys `approve` and `reject`.
Where a request leaves out whether HR's calendar shows the leave to everyone (`shownToAll`) or whether colleagues may read its kind (`typeShown`), it is read as no: no channel is told, and the kind is not said.
Where more than five of a person's leave may be cancelled, the form links to HR's page of their own leave, `/plugins/hr/leave` on the console.
