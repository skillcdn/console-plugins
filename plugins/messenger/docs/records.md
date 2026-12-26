# Records, roles and capabilities

A page of the messenger's design, which stands beside the rows of the [README](../README.md#the-design): the collections, what goes through each door the data leaves by, the roles, the capabilities, the board, the settings and the pages; Discord's are on [discord](discord.md#records-doors-and-settings).
Read it before you change a collection, `dataVersion`, a role, a capability, a setting, a page or a notice of the manifest, or open a door wider; whom each door is open to is in the README's [Who reads what](../README.md#who-reads-what).

## Collections

Data version 6.
The console's record routes answer them to an administrator, and a member's own choice and what waits for them to that member; whoever keeps the messenger reads the queries ([Who reads what](../README.md#who-reads-what)).

- `apps`, one record: the app's id and client id, the language of the names the app shows, the app's name and its bot's as chosen, the icon chosen, the one Slack took last and why Slack did not take it, whether its manifest holds the shortcut and that manifest's digest, the installation links good now (state, until when, who asked), the last problem, when the configuration token was renewed.
- `connections`, one per workspace the app was installed in: the workspace's id and name, the bot user and its handle, `pending` until accepted, `connected` or `removed`, whether it is the default, the projects told there by the console's ids, who gave out the link, who installed it in Slack and who accepted it, since when it is broken where it is, its last problem, its last matching's counts;
  indexed by workspace and state.
- `routes`: the kind, the workspace, the channel's id and name, the language, `person` or `app`;
  indexed by kind, channel and workspace.
- `links`: a person's account in a workspace, the name it goes by there and its picture's address;
  owned by the person, indexed by person, member and workspace, no history.
- `threads`: what was written about one thing a producer told, the workspace and the conversation, the request's message, each step with the decision it asks and its messages each in its workspace, a direct message with the language it asked in (from data version 5; the thread's before), the channel posts;
  indexed by thing, state and workspace, no history, forgotten 400 days after its last change.
- `deliveries`: a line per event the messenger had someone to send to, or one that follows an agent account, sent, skipped or failed with what happened and the id of what it was about, and, while one that failed part way is tried again, what it told already, whom it was sent on to or that its line was said in a request's thread, so that the retry tells nothing twice;
  indexed by event id, time and outcome, no history, forgotten after 30 days.
- `preferences`: what a member chose of what reaches them in a messenger, what of the console's notifications is not sent on (its kinds by its names, and `followed`), in which messenger where they chose one (`to`), at once or daily and when, the day the last day's message went, and nothing of who is told, which is the console's;
  one per person, theirs and read by them alone, indexed by person and cadence, no history.
- `waiting`: a line of a person's message of the day, the kind it was told as, its sentence in their language and its address, and what happened in parts no language is in
  (the thing, who did it, by name and by the console's id, the states, the fields, what was said, the moment an agent account's usage limit resets and the window it stands in, why a task is ready again where the console ended its run and for how many hours that went unheard), by which the day's message puts a thing's lines together, optional so that a line kept by 0.4 is read as it is;
  theirs and read by them alone; indexed by person and time, no history, forgotten after 3 days.
- `silences`: an agent account the console does not hear from, since when, when that was told and when it was heard from again, and whom the console told of it, who are whom the job tells, put away once that is told or nothing is left to tell;
  indexed by the account, no history, forgotten 30 days after its last change.
- `limits`: an agent account its usage limit stopped, as it was said: since when, the moment it was said to reset, when the account ran again and whom the console told of that, who are whom the job tells, put away once its return is told or it stops otherwise;
  indexed by the account, no history, forgotten 30 days after its last change.
- `asked`: a message that asks a decision, sent at once, until the decision is answered: the decision, the person it asks, the workspace, the conversation and the moment, and the copies of the pictures it shows, by the decision's file and Slack's id, ten at most;
  indexed by decision, no history, forgotten 90 days after it was written.

## What goes through each door, and why

The doors, and whom each is open to, are the table of the README ([Who reads what](../README.md#who-reads-what)), which `src/server/readers.test.ts` reads there.
Whoever keeps the messenger keeps it for every project it is on, those they may not see among them, and need not be of HR: so the role reads how the messenger runs, and nothing of what it carries.
What goes through each, and why, in the table's order:

- Records of `apps`: the app, and the states of the installation links good now, which let whoever has one install it; `status` answers what the role needs.
- Records of `connections`: who connected each workspace and who installed it; `status` answers what the role needs, the projects told there by id, which says nothing of one the keeper may not see, and by name those they may.
- Records of `routes`: the query `routes` answers them, Discord's among them.
- Records of `links`: who has which Slack account; the query `people` answers what the role needs.
- What the console is told of an account, with `people:accounts`: which Slack account, by Slack's ids for the workspace and the account, is which member's: the console answers an agent account who wrote a message that woke it, and records each change as an event of the workspace under the messenger's name; no name, picture or address goes with it.
- Records of `threads`: who asked for leave, who decides it and how it ended, which HR shows to them and to HR.
- Records of `deliveries`: which task or decision an event was of, and whom one that failed had reached; `activity` answers neither.
- Records of `preferences`: what a member chose not to be sent, and where they are told, is theirs.
- Records of `waiting`: the words of what waits for a member's day.
- Records of `silences`: which agent accounts are unheard, and whom the console told of it.
- Records of `limits`: which agent accounts a usage limit stopped, and whom the console told of it.
- Records of `asked`: which decision was asked of whom, and where its message is in Slack, until it is answered.
- Words given to `connect`: what everyone in Slack sees of the app; the messenger has no board project, so that an administrator and whoever ran a command read its event.
- A person named by login: whom one matching is for, which the console resolves (`arg.person({ anyone: true })`, the console's ADR-0185):
  among everyone for whoever holds `messenger` by a grant of their own, a team's or a private project's, or as an administrator, since the role matches the whole directory and the query `people` names it whole; in their own view for anyone else, `messenger` granted to everyone among them.
  It answers whether that person is matched, and nothing of their account.
- The query `activity`: when, of which kind, how it went and why, of every project.
- The queries `status`, `people`, `routes`, `channels`: the connection; the members by name, who is matched and why the others are not, no address among it; the routes; the channels the app sees, in Slack and at Discord.
- The queries `notices`, `project-notices`: one's own choice, and what one chose to be told of in the console, which nobody else's call reads; the workspace a project one may see is told in.
- The events: the messenger emits none.
- A direct message: what the console told them, and what of the thing they read on the console: a task's changes, the names of whoever was put on it or taken off, its description's changed lines and its first lines, its priority, due day and state, a comment's or a verdict's first lines, a run's closing words, for how many hours a run of theirs the console ended went unheard, an answer's note;
  of a decision that waits, its whole question, its body as far as a message holds it, its options and its files by name, and once answered, the answer and whose it is, which the console shows whoever may read the decision;
  whoever it names mentioned by their account, in the workspace the message is in or at Discord where they are in a server of the reader's, each of whom may see the other there;
  and where `outbound:files.slack.com` is on, the pictures put on a decision and those that came with a comment, a verdict or a run's closing words, each as the console's preview of it, a decision's as the file itself where the console draws none,
  shown in the message from a copy Slack keeps in the workspace and shares in no conversation, or, a decision's WebP and any Slack would not show there, after it as files of the conversation.
- A request's conversation in Slack: the request, its reason and what was answered; to whom the line asks outside the conversation, the same in a direct message of their own.
- A channel of a route: who is out and when, only where HR's calendar shows leave to everyone; the kind only where HR shows it to colleagues; never the reason or who recorded it.
  At Discord one that everyone in the server reads, whoever the console does not know among them, only where whoever wrote the route said so, asked again before each telling.

## Roles

- `messenger` (Messenger / 메신저 담당), granted by an administrator, who holds it as every role: the connections, the routes, the people and what was sent; a workspace that installed the app, and a Discord server the bot is in, is accepted by an administrator alone ([ADR-0025](../../../docs/adr/messenger.md)).
- `member` (Member / 구성원), the `defaultRole` every member holds: My messenger notifications, `notify`, `notices` and `project-notices`, and My Discord account, `discord-link`, `discord-unlink`, `discord-bot` and `discord-account`, each about the caller alone.

What people do in Slack and at Discord reaches the console as theirs through the console's call for a person.

## Capabilities

Each as the administrator reads it:

| Capability | What the messenger does with it |
|---|---|
| `people:read` | Names people in messages and on its pages. |
| `people:read:all` | Reads everyone from a job or a hook, and hears when someone joins, leaves, comes back or has their email changed, to keep each person's account matched. |
| `people:read:email` | Reads each person's work email to match them to their Slack account; an address goes to Slack alone, to look one person up. |
| `people:act` | Acts for a person who pressed something in Slack or at Discord: requests or cancels their own leave in HR, and answers a decision on their plate, from HR's thread or from the message that told them of it, recorded as theirs through the messenger. |
| `projects:read` | Names the projects on its pages, to say which Slack workspace each is told in. |
| `board:read` | Reads the tasks and decisions of the projects it is placed on, to say in a message what it is about: a task's title, what changed of it and the first lines of its description, a comment's and a verdict's first lines, the closing words of a run and for how long one the console ended went unheard, a decision's question, its body, its options, its files and its answer leave the console in a message to someone the console told of it. |
| `events:console` | Hears HR enabled, disabled or upgraded, the people events, and the boards' events of the projects it is placed on and an agent account standing otherwise, to send them on. |
| `notifications:read` | Reads, with each of those events, whom the console told of it and under which kind, to send it on to them in their messenger and to nobody else, two events of the workspace's among them, that members were told of a plugin's notice and how who is in is checked; and of whoever opens My messenger notifications, or asks `notices` or `notify`, what they chose to be told of in the console, to show what is off there. |
| `events:plugins` | Hears HR's leave events, to tell them in Slack and at Discord. |
| `jobs` | Renews Slack's configuration token, keeps the app's manifest and checks each workspace every hour; sends each person's message of the day within five minutes of their time, and tells of an agent account unheard for half an hour, or running again after that or after its usage limit; matches people every day. |
| `endpoints` | Takes what Slack sends when someone presses a shortcut or a button, verified with the signing secret, and what Discord sends when someone types a command or presses a button, verified with the application's key; and the return of the app's installation and of a sign-in at Discord. |
| `outbound:slack.com` | Calls Slack's Web API with the tokens the console holds: makes and updates the app, renews its token, lists members and channels, opens conversations and forms, posts and edits messages. |
| `outbound:hooks.slack.com` | Answers the person who pressed a button, through the address Slack gave that press. |
| `outbound:files.slack.com`, optional | Shows the pictures put on a decision in the message that asks it, and those that came with a comment, a verdict or a run's closing words in the message that says them, to whom the console told of it, in their direct message, from a copy Slack keeps in the workspace and shares in no conversation. |
| `outbound:discord.com`, optional | Calls Discord's API with the bot's token the console holds, for everything on [discord](discord.md), and asks Discord once whose a person's sign-in is. Sends a member told at Discord what the console told them of, its pictures with it, and a channel of an accepted server what a route sends there. Off, nothing of Discord is asked and nobody is told there. |
| `people:accounts`, optional | Tells the console which Slack account is which member's, as the matching by work email found it, in the workspaces an administrator of the console accepted. An agent account's wake from Slack says by it which member wrote and whether one of its supervisors did, whose own word there it takes as an instruction: turn it on where the Slack workspace's addresses are held as surely as a sign-in to the console. Off, the messenger says nothing and works as before. |
| `plugins:hr`, optional | Reads HR's kinds of leave, a person's balance and their own upcoming leave, and requests or cancels leave for the person who used the form; with HR's role `hr` granted to it (the manifest's `grants`), reads each request whole, its line and its reason, for its thread, for whoever asked and for the channels. |

- `people:accounts` says an account at Discord too, as its proof wrote it ([discord accounts](discord-accounts.md#tell-the-console-whose-each-discord-account-is)).
- `outbound:files.slack.com`: a decision's WebP, which a message cannot show, and a picture Slack would not show in it, come after it, where Slack keeps them as files of that conversation.
  Each workspace then installs the app again to give it `files:write`, which the Connection page says.
  Off, the message names them and the console shows them.

## Board

None: the messenger raises no decision and writes no task.
It is placed on the projects whose people are sent what the console tells them, all of them unless an administrator names some when enabling it, and has no page on any ([ADR-0018](../../../docs/adr/messenger.md)).

## Settings

Five secrets, each sealed for `slack.com` alone:

- `slackConfigToken` and `slackConfigRefreshToken`, the app configuration token and its refresh token, which an administrator pastes once and the plugin renews.
- `slackClientSecret` and `slackSigningSecret`, sealed by the console when the plugin makes the app, the signing secret one that verifies and signs nothing.
- `slackBotToken`, kept per workspace (`keyed: { max: 50 }`, the workspace's id the key), sealed at each installation, forgotten when a workspace is taken away.

One app, and so one of each of the others, whatever the workspaces.

## Pages

Under Operations:

- Connection (the steps that connect Slack, the workspaces with their default and the way to take each away, the projects told in another than the default where there are several, how the app stands, HR, a test; under them Discord's part), Routes, People and Activity, each for the role `messenger`.
- My messenger notifications, for every member: which of what the console tells them reaches them in a messenger, in which of the two where they have an account in both, at once or daily and when, the accounts they are told by, and the way to the console's own settings of what they are told at all; where Discord is on and theirs is not linked, the way to link it.
- My Discord account, for every member while `outbound:discord.com` is on (`capability`): their account linked, their role in each server, the way into one they are not in, the command their leave is asked for with where a server has it, and the way to choose whether they are told there.

No page on a project, and no widget.

## Notices

Three, whose words say where each leads:

- `disconnected`, for the console's administrators, one for each connection that broke, which leads to the Connection page: [connection](connection.md#tell-the-administrators-of-a-connection-that-broke).
- `discord-account` and `discord-bot`, for the role `member` and kept to `outbound:discord.com`: the first leads a person to My Discord account, the second gives an agent account the command `discord-bot`; when each stands, and for whom it is over: [discord accounts](discord-accounts.md#ask-whoever-has-not-linked).
