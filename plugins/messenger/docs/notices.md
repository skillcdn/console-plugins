# Notices

A page of the messenger's design, whose rows are in the [README](../README.md#the-design): what the console told a member of, sent on to them in a direct message, by its kind, at once or in the day's message, what each member chooses of it, and where a project is told.
In which messenger, and how a message reads at Discord, is on [discord messages](discord-messages.md); what this page says of Slack's markup and of its files is Slack's.
Read it before you change `notices.ts`, the hooks on the boards' events, the job `day`, `notify`, `notices`, `project-notices` or the page My messenger notifications; a decision's message is on [decisions](decisions.md).

## Send on to a member what the console told them of

Who starts it: the console, on the boards' events of the projects the messenger is placed on, and on events of no project that it tells members of: what a plugin has to say to them, that notes wait on the skills they keep, and what the console tells itself.

### Whom it is sent to

The hooks `console:task.created`, `console:task.updated`, `console:task.moved`, `console:task.commented`, `console:task.archived`, `console:run.ended`, `console:decision.raised`, `console:decision.addressed`,
`console:decision.answered`, `console:project.member_added`, `console:agent.state_changed`, `console:agent.move_changed`, `console:plugin.notified`, `console:workspace.notes_waiting` and `console:workspace.notified`, each handed whom the console told of the event and under which kind (`data.told`, with `notifications:read`):

- The list read as data, each entry held to its shape and to a kind the messenger has words for, a hundred at most, nobody where an event carries none.
- A kind the messenger has no words for, one a later console tells under, read as what the event itself says where that is true whoever reads it: a task changed, moved, commented or put away is sent on as that, and turned off as that.
  A task given and a decision say what their reader is to the thing, which such a kind does not, so those are sent on to nobody.
  What the console tells itself says all of it in its own words, and is sent on under `agent` where it is one of the two events of an agent account, else under `workspace`.
- The event sent on to each of them and to nobody else, never to one the console woke itself (`woken`), an agent account, and not what the member chose not to be sent.

Who is told is not worked out here: no owner, worker, decider or manager is read for it, and whoever made the change, a project turned off and a task's bell are the console's, already in the list ([ADR-0017](../../../docs/adr/messenger.md)).

### What happened, by the kind

What happened is said by the kind each was told under:

- A task given, or ready to begin, and in a message sent at once its priority where it is not normal, its due day and its state in a line, with the first four lines of its description, 400 characters at most.
- Up for their review, with the first lines of the closing words of the run that put it there (`runs.get`, the event's first words where it cannot be read), or out of it (passed, sent back to work on, or to another state, named; the verdict's words, as a comment's; the console's ADR-0215).
- Moved (its states, as `Ready → In review`).
- Changed (the fields the event names, by their names, and in a message sent at once, where the console says what each was and became, `changes`:
  the title, the priority, the start and due days, the category, the reviewer and the workers as `before → after`, the workers by name, and the description's lines that changed as a diff in a block of code, `-` taken out and `+` put in, eight lines and 1,000 characters at most, fewer where `&`, `<` and `>` escaped for Slack would run past the block, then how many more, with the console's page).
- Commented (in a message sent at once the comment's first lines in Slack's markup, six lines and 600 characters at most, cut at a line with the console's page, read whole with `comments.get` by the id the event names, the first line the event quotes where it cannot be read).
- A comment that names them, on whatever task, and the words of a verdict that do (`mentioned`, the console's ADR-0338): said as a comment is, its words under it, and counted on its own in the day's message.
- Or put away.
- A run of theirs the console ended, not heard from, as the part below says.
- A decision waiting, also where the console tells it under the member's agent accounts, which is an agent account's decision for whom it reports to.
- A decision of theirs answered, the option quoted, and the answerer's note under it in a message sent at once.
- A project they were put in, by its name, and by whom, under `added`.
- That notes wait on the skills they keep, under `skills`: said once, and the way to them by the name the console gives their page, a line in Slack and a button at Discord.
- What a plugin has to say to them, as the part below says.
- What the console tells itself, as the part after it says.

The day's message says none of what a message sent at once says beyond the line.

The task is read once for its name (`tasks.get`).
What a message sent at once asks of a decision that waits, and how it is drawn again once the decision is answered, is on [decisions](decisions.md#a-decision-that-waits-asked-in-a-message-sent-at-once).
HR's decisions are left to their request's thread in Slack, and asked as any other of whoever is told at Discord, an answer's decision read for the plugin that raised it (`decisions.get`), since the event names whoever carried the answer.

### A run the console ended

A run of theirs the console ended, not heard from (`console:run.ended` with the reason `unheard` and no actor, which the console tells the run's member alone, under `ready`, the console's ADR-0299):

- That the console ended it, for how many whole hours it went unheard, from its last word to its end and an hour at least, as the console counts them (`runs.get`;
  "too long" where the run cannot be read, its moments are none or the wrong way round, or they come to more than 9,999 hours), that what it reported and handed in is kept, and, of a task that is ready as it is read, that taking it again goes on with it,
  which is not said of one taken by another, up for review or done since, where a take would end another's run or be refused, nor in a day's message of one the reader was told moved, went up for review or was put away after.
- In a message sent at once the task's priority, due day and state as it stands now, without its description.
- Nothing of it under any other kind, and an end of a run the console were to tell under `ready` for another reason said as a task ready to begin.

### What a plugin has to say

A notice of a plugin's, the messenger's own among them, that the console told members of (`console:plugin.notified`, under `plugin`, the console's ADR-0337):

- The notice by its name, in the reader's language where the plugin wrote it in that, else in English, else as it has it, and the plugin by its key, which is all the console says of it.
- Its name the link to the page of the plugin the notice is seen to on, or to the front page, where one that is only read stands.
- Never the values it was shown with, which are each member's own and are not in the event.
- The event read as data: a notice that is no object or has no name in any language, and a plugin whose key is none, tell nobody, which the log says where the console told someone (`no_words`).
  A name longer than any is cut and never refused; a page that is no key leads to the front page, so that an address holds a key and nothing else.

### What the console tells itself

What the console finds broken, about to end or mended, and who came in (`console:workspace.notified`), told under `agent`, `workspace` or `joined`, once it lasted, and once more when it is over.
And that an agent account was stopped, runs again after that or goes on with work that was cut (`console:agent.state_changed`), needs a hand to move, or moved (`console:agent.move_changed`), told under `agent`.
The console waits it out, says it and picks who can see to it; the messenger waits for nothing more, counts nothing and has no words for it:

- Its name first, its sentence under it, and the way to the page where it is seen to by the console's own word for it, a line in Slack and a button at Discord.
- Each in the reader's language where the console wrote it in that, else in English, else as it has it; cleaned, cut and escaped as any text is, a sentence at 1,000 characters.
- A page is a path of the console's own, put after its address: what is none, or leads to another address, makes no link.
- The event read as data, and refused for as little as can be, since nothing of a notice but its name is needed to tell it.
  A word too long is cut; a sentence or a way's word that is left out or of another shape is none, and the way is then said in the messenger's own word; its own languages are read wherever they stand, and twenty of the others.
  One that names no thing (`key`, `item`) is a thing of its own in the day's message, written over nothing.
  One whose `key`, `state` or `tone` the messenger never heard of is sent on like any other.
- A notice that is no object or has no name in any language tells nobody, nor does an event without one, as every other state of an agent account is.
  Where the console told someone of it all the same, the log keeps that nothing could be said (`skipped`, `no_words`), as it does of a project with no name, so that nobody is passed over in silence.

In the day's message each such thing is said once, as it stands last, so that one mended says so and no more; news of it (`state`), which nothing ends, is said beside that, the last of its event.

### The pictures of a comment, a verdict and a run's closing words

A message sent at once shows the pictures that came with the words it says, where an administrator turned on `outbound:files.slack.com` and the workspace's installation gives `files:write`, copied and shown as a decision's are ([decisions](decisions.md#its-pictures)):

- A comment's, and those of a verdict's words, which are a comment: the pictures among its files, as `comments.get` lists them, each read with `comments.file`.
- Those of a run's closing words: the pictures among what the run handed in that the words place, as an image or a link, by the console's own `placesFile`, each read with `runs.file`, which answers one the words place and no other.
- Ten at most, of a list read as data and no further than the console lets one grow, ten files of a comment and fifty things a run handed in, an entry of another shape or with an id that is none left out.
- Each read as the preview the console draws, 1600 pixels on its longer side at most, and never as the file itself, which the console hands no plugin: a GIF, a WebP and any other it answers nothing of stay named in the words, and nothing of them is sent.
- Each shown in place of the line of the words that is that picture alone, else after the words, as where its line is past the lines the message says, and before the console's page to read the rest on.
- Where Slack refuses the message with them to the end, the message as it reads without them and the pictures after it in a message of their own.

Without the capability, in a workspace whose installation does not give `files:write`, and of a comment or a run the plugin may not read, the message reads as it does with no picture shown: each by its name, and nothing read or sent for it.
A task's description names its pictures, as the day's message names every one.
The log says whose pictures a line is of: "a comment's pictures were not shown in its message", "a run's pictures were not sent".

### How a message reads

In a direct message in their language, or for someone the console knows no language of in the workspace's where an administrator set one, else the app's, read at a glance:

- What happened first, in a few words in bold, then who did it, mentioned where they have an account in the message's workspace, which tells them nothing in a message that is not theirs, else by name ([ADR-0024](../../../docs/adr/messenger-messages.md)).
  So is whoever else it names: the reviewer and the workers of a change, and whom the words of a comment or a verdict call with `@`, by where the console says they do (`mentions`: the words are held to stand there, and a name in code or in a link's words stays as it was written).
  At Discord those in a server of the reader's are mentioned so, and under the first line ([discord messages](discord-messages.md#how-a-message-reads-at-discord)).
- Under it the thing by its name, a task's key and number before its title, which is the link to it on the console (a task's page, a decision's own address, which reaches them).
- Under that a comment's words, an answer's option or an agent account's own, quoted.

No sentence puts a name before a particle, so the Korean reads as written.
Where blocks are not read, a notification, the same in one sentence, what happened first.

Where Slack tells them ([discord messages](discord-messages.md#which-messenger-tells-a-member)), in the workspace the project is told in where they have an account there, else the default, else another they have one in.
A message sent at once has a link to the page, and a button that turns off what let it through, but on a decision asked with its options, whose buttons are its answers alone ([ADR-0023](../../../docs/adr/messenger-messages.md)).
Each event sent once, by its id in `deliveries`, kept by whom it was sent to, so that a retry tells nobody twice.

Tests: `notices.test.ts`, "a task's events", "a run the console ended", "decisions and agent accounts", "a comment that names its reader", "a kind the messenger has no words for", "what a plugin has to say to members", "what the console tells itself", "a project someone was put in, and notes that wait", "what a message sent at once says beyond its line", "a decision's files and pictures",
"the pictures of a comment, a verdict and a run's closing words"; `slack/markdown.test.ts`; `discord/direct.test.ts`, "what the console says by itself, told at Discord".

## Send the day's message

Who starts it: the console, every five minutes, the least a job may run at, since a person's time is to the minute and a job's runs are not held to the clock.

The job `day`:

- For each person who chose one, within five minutes of their time of the workspace's zone and once for that day (a time later than the job's last run of a day reached early the next), a run that finds nobody due writing nothing, what was kept since, a thing at a time:
  each task, decision, agent account or thing the console tells of itself once, with everything that happened to it (given to the person said once however often, the states its moves went through from where it stood first, the fields changed, the comments counted and the last two quoted),
  what waits on the person first, a decision, then an agent account or the workspace, then a task given to them, ready for them, up for their verdict or back from one, or put up for review, and a decision of theirs answered, then the rest, the latest first within each.
- Twenty things at most and the rest as a count, each a block of its own so that none is cut.
- A line kept by 0.4, which has its sentence alone, said as it was, and one kept before data version 4 read by the kind it names.
- Then the lines archived, and a day with nothing waiting counted as sent, so that a line kept after the day's time waits for the next.
- Those of someone who chose since to be told at once sent at the next run.

Tests: "the message of the day".

## Choose what of it reaches one

Who starts it: every member (`defaultRole`), on My messenger notifications or through their agent.

- The command `notify`, which reads back what is kept out and says of a kind turned on here that it is off in the console:
  - a kind of the console's not sent on, or sent on again, by the console's names;
  - `followed`, the tasks whose bell they turned on themselves, which tell them of everything on them whatever their kinds, kept out or sent on by that one word;
  - in which messenger, `slack` or `discord`, where they have an account in both ([discord messages](discord-messages.md#which-messenger-tells-a-member));
  - at once or daily and when, as `HH:MM` of the workspace's zone;
  - the defaults again: everything, as it happens, in Slack where they have an account in both.
- The query `notices`, with the console's own settings of the caller read in their call (`ctx.console.notifications.settings`: the kinds, the projects turned off, whether their own agents count; none where the console does not say) and whether they are an agent account, to which nothing is sent.
- Each the caller's own, as a person or through their agent, refused to the console itself.
- Whoever never chose is sent everything the console tells them, as it happens, which for a person who chose nothing in the console is their agent accounts, the decisions addressed to them, the tasks up for their verdict, with the verdict on their own, a comment that names them, what a plugin has to say to them, a project they were put in, notes on the skills they keep and,
  for an administrator, how the workspace stands and who came in.
- The page shows the choices of what the console tells an administrator alone, `workspace` and `joined`, to an administrator (`administrator` of the query), and a save by anyone else leaves it as it stands.
- A message's button, answered within the press, turning off for the presser what let it through, which a decision asked with its options does not carry, one sent with it before still turning it off.

What a member is told at all, a project turned off and whether their own agents count are the console's settings, which the page leads to and nothing here changes:
a kind that is off there is shown as off, dimmed, and not to be chosen here, what was chosen of it kept for when it is on again ([ADR-0017](../../../docs/adr/messenger.md)); a record of before data version 4 is read as it stands, the kinds its member turned off still off.

Tests: "notify and notices"; "a choice kept before data version 4"; "the button of a message".

## See where a project is told

Who starts it: every member, through their agent.

The query `project-notices`: the workspace the project is told in and whether it is the default, and no more; no page says it ([ADR-0018](../../../docs/adr/messenger.md)).

Tests: "notify and notices".
