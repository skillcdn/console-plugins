---
name: my-notifications
description: "Chooses which of what the console tells a person reaches them in Slack or at Discord too, through the console's messenger: each kind of notification sent on or not, the tasks they turned on, in which of the two, at once or in one message a day. Use when a person asks to get or stop Slack or Discord messages about their tasks, decisions or agent accounts, to get them in the other messenger or once a day, or why a message about their work did not reach them."
license: MIT
metadata:
  author: skillcdn
skillcdn:
  translations:
    ko:
      title: "내 메신저 알림"
      description: "콘솔의 메신저로, 콘솔이 알려 주는 것 가운데 무엇을 Slack이나 Discord로도 받을지 정합니다. 알림 종류마다 받거나 받지 않고, 직접 활성화한 작업을 받을지 정하고, 두 메신저 중 한 곳에서 그때그때 또는 하루 한 번 받습니다. 내 작업, 결정, 에이전트 계정 소식을 메신저로 받거나 끄고 싶을 때, 다른 메신저로 옮기거나 하루 한 번 모아 받고 싶을 때, 내 일의 메시지가 왜 안 왔는지 물을 때 쓰세요."
---
# Choosing what reaches you in a messenger

Two places hold what a person is told, and each is of one thing:

- **The console decides what you are told at all.**
  Its own settings say which kinds of notification you get, which projects tell you nothing, and whether what your own agents did counts; a task's bell turns one task on or off.
  What it tells you is listed under the bell on its pages.
  That is `console notify`, `console task follow <number>` and `console task mute <number>`, and none of it is the messenger's.
- **The messenger sends that on**, in a direct message in Slack or at Discord, and lets you say what of it is not sent, where the rest goes and when.
  That is this skill.

So a kind that is off in the console reaches nobody in a messenger, whatever is chosen here; and a kind that is on there is sent on unless it is turned off here.
You are told in one messenger, never in both: in the one you have an account in, in Slack where you have both, or at Discord where you chose it.
A person who chose nothing in the console is told of their agent accounts, the decisions addressed to them and the tasks up for their verdict, with the verdict on their own;
an administrator also of how the workspace stands and who came in.

## Commands

| Do | Command |
|---|---|
| See what reaches you in a messenger, when, and where | `console plugin messenger notices` |
| Stop a kind, or send it on again | `console plugin messenger notify [--off <kind>]... [--on <kind>]...` |
| Be told at Discord instead of in Slack, or in Slack again, with an account in both | `console plugin messenger notify --to discord` · `console plugin messenger notify --to slack` |
| Get them as they happen, or in one message a day at a time | `console plugin messenger notify --cadence now` · `console plugin messenger notify --cadence daily --at 09:00` |
| Go back to everything the console tells you, as it happens, in Slack where you have both | `console plugin messenger notify --reset` |
| See which Slack workspace a project is told in | `console plugin messenger project-notices <project>` |
| Choose what you are told at all, which is the console's | `console notify [--on <kind>]... [--off <kind>]...` |

The kinds are the console's own, by its names:
`assigned` (a task given to you),
`ready` (a task you are at work on is ready to begin, or the console ended a run of yours on one, not heard from for twelve hours as a rule: what the run reported and handed in is kept, and taking the task again goes on with it while it is ready still),
`review` (a task up for your verdict, or one you work on or own back from review, passed, sent back or out of it otherwise, with the verdict's words),
`moved` (a task you own moved),
`changed` (a task of yours changed),
`mentioned` (a comment, or the words of a verdict, that names you with `@`, on whatever task),
`commented` (a comment on a task of yours),
`archived` (a task of yours put away),
`decision` (a decision waits for your answer),
`answered` (a decision you raised was answered, and at Discord what became of leave you asked for),
`agent` (an agent account that reports to you stopped or runs again; one you asked to move needs a hand, or moved; something of one, or of yours, broke, is about to end or is mended, a runner not heard from, a sign-in or a token say; or it raised a decision for you),
`plugin` (what a plugin has to say to you on the console's front page, an account to link say: its name, and the link to where it is seen to),
`added` (you were put in a project),
`skills` (notes wait on the skills you keep),
`workspace` (for an administrator: something of the workspace broke, fills up or is mended, a plugin, the directory of who is in or a bound say),
`joined` (for an administrator: someone came in).
Beside them, `followed`: the tasks whose bell you turned on yourself in the console, which tell you of everything on them whatever your kinds, and are stopped here by this one word.

## What to know

- When a person gets nothing in a messenger of a kind, read `notices`: under `console` is what the console tells them of at all, the kinds, the projects turned off (`projectsOff`) and whether what their own agents did counts (`ownAgents`), null where the console did not say, which `console notify` then does;
  `kinds` is what is sent on of it, so that a kind comes where both say true; `to` is the messenger they are told in, null meaning that nothing reaches them.
  `accounts` lists the Slack workspaces they have an account in, none usually because their address in Slack is not the one the console knows; `discord` is their account at Discord, null until they link one (the skill `my-discord`), and `discordOn` says whether the messenger writes to people there at all.
  `project-notices` says which workspace a project is told in, and a project is told only where the messenger is placed on it.
- A project turned off, and whether what one's own agents did counts, are the console's settings: `console notify`.
- An agent account is sent nothing here, and `notices` says so (`agentAccount`): the console wakes it itself for what it is told, and the messenger sends that to nobody.
  What wakes it is chosen in the console, with `console notify`.
- `notify --to` names a messenger they have an account in; another is refused (`no_account`) and nothing is changed.
  Where Discord takes no message for them, as where they closed direct messages from the server's members or left the server, the message goes to Slack if they have an account there, and else nowhere: they open their direct messages to the server, or join it again.
- The time of the day's message is `HH:MM` in the workspace's time zone, which `notices` says; the message goes within five minutes after.
- A message says what happened first, then who did it, mentioned in Slack where they have an account in that workspace (which tells them nothing, the message being yours) and by name at Discord, whose notification shows that line, and under it the task or the decision by its name, which is the link to it on the console, at Discord a button under the message.
  Sent at once, it also says what happened, briefly: what a change made each field, the lines a description changed by, the first lines of a comment, a verdict or a run's closing words, a task's priority, due day and state with the start of its description, an answer's note.
  Whom those words name is mentioned too, at Discord where they are in a server you are in.
  A decision that waits, sent at once, asks its whole question, with its body under it (as far as a message holds, the rest on the console) and its files named, a button for each option and one for an answer in your own words:
  pressing an option answers it as yours, where it is yours to answer, and the other opens a form for a line of your own and a note; the message then says your answer above the question, its buttons gone and the rest kept.
  Answered anywhere else, on the console or by someone else, it says so the same way, with whose answer it was.
  Its pictures are in it, each where its body puts it, else under the body: at Discord always, in Slack where the administrator turned that on, a WebP, which Slack does not show there, after it in a message of its own.
  So are the pictures that came with a comment, a verdict or a run's closing words, each where the words put it, else under them; a GIF or a WebP among those is said by its name.
  The day's message has no buttons and none of that.
  The day's message says each task, decision or agent account once, with everything that happened to it since the last, what waits on the person first.
- A message sent at once has a button that turns off, for both messengers, what let it through: its kind, or the tasks turned on; a decision asked with its buttons has none, and its kind is turned off on the page or with `notify`.
  The console's own list still has it; the page and `notify` send it on again.

## Rules

- Choose only what the person asked for: their messages are theirs to choose.
- Nothing here sends a message: what is sent follows from what the console told the person of.
