# Decisions: the messenger's messages

What a message of the messenger says and carries: in whose name it is posted, who is mentioned, what a channel is told of leave, a decision's answers, its pictures and how it is drawn again.
The plugin itself, its workspaces, whose an account is and who is told of what are in [messenger.md](messenger.md).
How these pages are kept is in [README.md](README.md).

## ADR-0009: A message about a person's own action is posted in their name, under the app's mark

A message about what a person did themselves, leave requested or cancelled, is posted with their name and picture, under the mark Slack puts on what an app wrote, with the one bot token of the workspace.
Nobody authorizes the app for themselves, no notice is given, and nothing is turned off per person.
Leave that someone else recorded for a person is still that person's message, and an edit keeps the name a message was posted under.
Where no account matches the person, the message is the app's and names them in its text; a person is matched to an account by email alone, never by a name (ADR-0021).
Why: a channel that reads as people is read at a glance, where a feed of a bot is not; the mark, and the console's record that the plugin acted for the person, are the whole distinction.
Rejected: each person authorizing the app, a step per person that is never completed by all and a token per person to keep; the app's own name always, the feed of a bot; a notice at linking and a switch per person, a setting for a distinction the mark already makes.
Spec: [messenger's routes-and-leave.md](../../plugins/messenger/docs/routes-and-leave.md), "Tell a request's thread"; [notices.md](../../plugins/messenger/docs/notices.md), "How a message reads".

## ADR-0024: A person a message names is mentioned where they have an account in its workspace

Wherever a message names a person, they are mentioned where they have an account in the workspace the message is in, and named by the console's name where they have none there.
That is whoever did what it tells, the reviewer and the workers a change names, and whoever a comment calls, where the console says it does and nowhere else in what a person wrote;
in every direct message, a request's conversation and its thread, and a channel told of leave.
A message at Discord mentions, under its first line (ADR-0036), its reader and whoever is in a server of theirs, and says everyone else by name.
A mention tells whoever it names where they read the conversation, which was chosen: nobody in a direct message that is another's, and the person mentioned in a request's conversation and a channel.
An agent account is named and never mentioned where a mention would reach it, and where blocks are not read a notification says the name, never a mention's markup.
Why: a mention reads as the person Slack knows, by the name people use there and a click from their profile, where a plain name is text; the console wakes an agent account itself, and a mention would wake it again.
Discord's app writes the mention of an account it has not met as a number, and a server two accounts are both in is where it meets one.
Rejected: mentioning in direct messages alone, where it tells nobody, since a conversation and a channel read people as people too; a setting on each route for it, a choice nobody asked for;
names looked for in a comment's words here, a second reading of whom an `@` calls beside the console's; everyone who linked an account mentioned at Discord, a number to some of whoever reads it.
Spec: [messenger's routes-and-leave.md](../../plugins/messenger/docs/routes-and-leave.md), "Tell a request's thread"; [notices.md](../../plugins/messenger/docs/notices.md), "How a message reads"; [discord-messages.md](../../plugins/messenger/docs/discord-messages.md), "How a message reads at Discord".

## ADR-0036: A message at Discord says what it is about as text of its own, and the rest in cards

A message at Discord is a text of its own, what it is about in plain words and everyone in it by name, then cards (embeds) with the rest, then its buttons, the ways to the console among them.
What a person wrote in that text is kept from being a mark of Discord's by spaces nobody sees, and escaped in the cards alone.
A message sent before as components alone is drawn again as that, which Discord lets none leave.
Why: a phone's notification shows a message's own text and nothing else of it, each character as it was typed; so a message without one is announced as nothing, and a link, a bold word or a backslash in it is read as its characters.
Discord hands over the names of the accounts in a conversation alone, its reader and the bot, so that a mention of anyone else is a number there.
Rejected: components alone, which place every word and picture but have no text; the title a link in the text, whose address the notification spells out; the text sent first and the rest edited in, which marks every message as edited; the text escaped as the cards are, since the notification shows each backslash; a mention in it, as said.
Spec: [messenger's discord-messages.md](../../plugins/messenger/docs/discord-messages.md), "How a message reads at Discord".

## ADR-0020, ADR-0026: A channel is told of leave only what HR shows everyone, by HR's own settings

What colleagues read of a leave is HR's to decide wherever they read it: HR's view of a request says whether its calendar shows the leave to everyone and whether colleagues may read its kind, and the messenger takes no setting of its own for either.
A channel is told of approved leave only where the calendar shows it to everyone, never where HR keeps it to a team or to HR, or does not say.
A channel line says who is out and when, the kind only where colleagues may read it, and never the reason or who recorded the leave.
A channel shared with another organization in Slack is no route, and each channel is asked again before it is told.
The conversation of the person and whoever decides keeps what both know.
Why: whoever keeps the messenger chooses the channels and need not be of HR, anyone of a workspace may join a channel, and no setting of the console speaks of another organization's people; a plugin that tells of another's data asks the producer what may be said.
Rejected: a choice on the route or in the messenger's settings, by which whoever keeps the messenger decides what HR decided; never saying the kind, which takes it from an organization that shows it to everyone; telling a channel under a team's calendar, since no channel can be held to a team;
telling where an older HR does not say, which tells what HR may keep.
Spec: [messenger's routes-and-leave.md](../../plugins/messenger/docs/routes-and-leave.md), "Tell the channels of approved leave"; [hr's contract.md](../../plugins/hr/docs/contract.md), "Calls"; [conventions.md](../guide/conventions.md), "Who reads what".

## ADR-0037: At Discord a request has no thread, and an open channel is told only where someone said so

What HR says of one request goes at Discord to each person alone: a decision to whoever answers it, what became of the request to whoever asked, each in a direct message.
A route to a channel that everyone in the server reads is refused until whoever writes it says that they may all read it, and the channel is asked again before each telling, so that one opened since is told nothing.
Why: a Slack workspace is an organization's own, where a Discord server lets in whoever holds an invite, and whoever keeps it reads every channel and private thread in it; a leave and its reason are the person's and their deciders'.
Rejected: a private thread for each request, which the server's administrators read; a group conversation, which a bot opens for nobody; an open channel told with a warning beside it, since what a channel was told is not taken back;
refusing an open channel whatever is said, which leaves a server that is the organization's alone without the channel its people read.
Spec: [messenger's routes-and-leave.md](../../plugins/messenger/docs/routes-and-leave.md), "Say which kinds go to which channel", "Tell whoever asked, at Discord" and "Tell the channels of approved leave".

## ADR-0023: A message that asks a decision carries its answers, and no button that turns its kind off

A message of a member's own work carries a button that turns off, for Slack, what let it through, answered within the press (ADR-0011), and a link to the page that chooses.
A message that asks a decision with its options carries the link and no such button: its buttons are its answers alone, and its kind is turned off on the page or through the member's agent.
Why: in one row with the answers, a press meant for an answer turns off every decision to come; decisions are what waits on the person, and keeping them is the safer side of a press missed.
Rejected: the button on no message, since turning off what is noisy is what it is for and a task's message has that one button; the button in an overflow menu of the message, a control of its own beside the answers for the click the page gives.
Spec: [messenger's decisions.md](../../plugins/messenger/docs/decisions.md), "A decision that waits, asked in a message sent at once".

## ADR-0027, ADR-0029: A message's pictures are shown in it, from a copy shared in no conversation

A PNG, JPEG or GIF of a decision, or of words a message says, is shown in that message, from a copy made in the reader's workspace before the message goes: completed into no conversation with the bot's token, one copy a workspace, and named by an image block of the message.
Where Slack refuses the message while it still reads a copy just made, the message asks again after a wait, a few times within the hook's time, and only then goes without its pictures.
What the message cannot show follows it as files: a WebP, which an image block does not take, and every picture Slack went on refusing.
Why: pictures that follow a message read as two messages, the question in one and the picture its body speaks of in the other; Slack refuses a message that names a copy until it has read the copy, which its documentation does not say.
Rejected: uploading into the conversation with the decision's blocks on the file's own message, where Slack documents text alone; a picture's public address in an image block, which makes it public to anyone with the link; asking Slack whether the copy is read, a scope for which each workspace installs the app again;
a fixed wait before every such message, a guess; the pictures added to the message once read, two calls and a notification before them.
Open: whether whoever reads the message sees a copy shared in no conversation, which only a real workspace shows.
Spec: [messenger's decisions.md](../../plugins/messenger/docs/decisions.md), "Its pictures"; [notices.md](../../plugins/messenger/docs/notices.md), "The pictures of a comment, a verdict and a run's closing words".

## ADR-0028: A picture is sent to Slack as the preview the console draws

Each picture is read from the console as the preview it draws ([the console's ADR-0287](https://github.com/skillcdn/console/blob/main/docs/adr/documents-and-files.md)), at the size that keeps a screenshot's words readable when Slack opens it large, and a decision's as the file itself where the console draws none.
Of a comment's picture or a run's the preview is all the console hands a plugin, so one it draws none of is named and not sent.
What is read is taken for a picture by its own first bytes, whatever its type says, and Slack is given the file's name ending as the bytes are.
The plugin decodes no picture.
Why: a photograph is megabytes at a size no reader sees in a message, held in the plugin's host and uploaded within a hook's time; the console decodes within bounds it reads off the picture's header, in a thread of its own.
Rejected: decoding and shrinking in the plugin, a codec in every plugin that shows a picture and an untrusted picture decoded in a host nothing bounds, where the codecs tried call `fetch`, which the host refuses, or carry a decoder with a known overflow;
a larger preview, more pixels of which a reader sees none in a message; the size the console's own pages show, too small for a screenshot's words.
Spec: [messenger's decisions.md](../../plugins/messenger/docs/decisions.md), "Its pictures"; [notices.md](../../plugins/messenger/docs/notices.md), "The pictures of a comment, a verdict and a run's closing words".

## ADR-0030: A decision's message is drawn again whole once it is answered, wherever that was

Once a decision is answered, wherever and by whomever, every message that asked it is drawn again whole and without its buttons: the answer and whose it is above the question, then its body, the pictures it showed from the same copies, and its files.
For that the messenger keeps each message that asks a decision until the answer, a record a message, read by an administrator alone: the decision, whom it asks, where the message is, and the copies it shows.
The hook on the answer's event draws the messages and puts their records away; a press on a decision answered already draws its message so too, reading the record and writing nothing (ADR-0011).
Why: a message drawn again as its answer alone takes from whoever answered what they answered, and one left as it was keeps buttons that answer nothing; the event of an answer says nothing of where a message is, and a hook has no press to read that from.
Rejected: reading the copies from the message Slack echoes with a press, which Slack does not document and a hook does not have; the conversation and the moment in the buttons' values, which a hook cannot read either; uploading the pictures again for each reader on each answer.
Open: a decision taken back, for which the console has no event, or addressed away from its reader: the message keeps its buttons until the answer, or until its record is forgotten.
Spec: [messenger's decisions.md](../../plugins/messenger/docs/decisions.md), "Once it is answered".
