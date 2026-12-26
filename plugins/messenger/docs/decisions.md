# Decisions

A page of the messenger's design, whose rows are in the [README](../README.md#the-design): a decision asked in Slack in a message sent at once, its question, body, options, files and pictures, its answer from the message by an option or in one's own words, and the message drawn again once it is answered.
Read it before you change what a decision's message shows, `pictures.ts`, the collection `asked`, or what the endpoint `slack` does with a press of such a message; HR's decisions, answered from a request's thread, are on [routes and leave](routes-and-leave.md#approve-or-reject-from-slack).
The same decision asked at Discord, what is another there and how it is answered: [discord messages](discord-messages.md).

## A decision that waits, asked in a message sent at once

Part of the row "Send on to a member what the console told them of", whose section says whom it is sent to, how every message reads and the tests ([notices](notices.md#send-on-to-a-member-what-the-console-told-them-of)).

A decision that waits is read once for its whole question, its body, its options and its files (`decisions.get`), which a message sent at once asks in full:

- The question whole.
- Its body under it, its Markdown in Slack's markup (bold, italics, struck, code and quotes as Slack draws them, a heading in bold, a list with its bullets, a task item as a white square or a check mark, both Slack's emoji, a table a row a line, a picture by its name,
  a link only to an http(s) address, every word escaped so that nothing written is a mention, a broadcast or a link of Slack's), up to 2,900 characters, Slack's bound of a section, cut at the end of a line with the console's page to read the rest on.
- A button for each option, two to ten, never someone's own answer, the options listed in full where a button cuts one to Slack's 75 characters, a button for an answer in one's own words.
- Under them, in one line, every file put on it by name and the console's page.
- And its pictures, as the next part says.

One with fewer than two options to press is told with its body and no button; one answered already or not to be read is told as before.
The day's message carries no button.

### Its pictures

Its pictures, PNG, JPEG, GIF or WebP by their own first bytes, whatever their type says, where an administrator turned on `outbound:files.slack.com` and the workspace's installation gives `files:write`, each read with `decisions.file` as the preview the console draws of it, 1600 pixels on its longer side at most,
where it draws one, else as itself ([ADR-0028](../../../docs/adr/messenger-messages.md)), and handed to Slack (`files.getUploadURLExternal`, under the file's name ending as the bytes are, the bytes to the address it gives on `files.slack.com` and no other, `files.completeUploadExternal`) within what is left of the hook's time:

- A PNG, a JPEG or a GIF shown in the message itself, from a copy in the workspace completed into no conversation, made once for every reader there before the message goes, as an image block under the file's name, in place of the line of the body that is that picture alone, else after the body, and named no more in the line of files ([ADR-0027](../../../docs/adr/messenger-messages.md)).
- A WebP, which an image block does not show, and every picture where Slack still refuses the message with them after asking again one, two and four seconds later, as it does while it reads a copy just made, or once the hook's time runs short (`invalid_blocks`,
  the message then sent again without them, [ADR-0029](../../../docs/adr/messenger-messages.md)), sent after it in the same conversation in a message of their own, the pictures alone with no words, once the event is kept as sent, so that a hook ended part way sends no message twice.
- A picture not sent staying named in the message, and one that could not be copied not tried again after it.

The pictures that came with a comment, a verdict or a run's closing words go the same way, from the preview alone: [notices](notices.md#the-pictures-of-a-comment-a-verdict-and-a-runs-closing-words).

Of the copies and the waits:

- The copies are made before the message, so a hook ended while they are made has sent nothing yet: it is tried again and makes them again, and a copy of the first try stays in the workspace, shared nowhere, where nobody sees it.
- Once the hook's time runs short it waits no longer: the message goes at once without its pictures, and nothing follows it in that hook.
- The first reader in a workspace waits for the copy.
  Where Slack refused it to the end, the message to a second reader there shows none and waits for none.
- The log's line of a message sent without them, "a decision's pictures were not shown in its message", says Slack's code and after how many tries.

### Once it is answered

Each message that asks one, buttons or none, is kept in `asked` (the decision, its reader, the workspace, the conversation and the moment, and the copies of the pictures it shows) until the decision is answered, on the console, in Slack or by anyone else, when `console:decision.answered` draws each again in its reader's language as a press draws it,
the answer said as theirs, as another's, mentioned where they have an account in the workspace, or as no one's where the console names nobody, and puts its record away, a workspace taken away or a message Slack will not change left as it is ([ADR-0030](../../../docs/adr/messenger-messages.md)).

- The answer is said in the words of the option it names: the console answers the option's id (`answer.option`), and its label is read among the decision's own options, where the console keeps an answer in someone's own words as one more option, marked `own`.
  An answer that names none of them is never said by its id: nothing is drawn, the message and its record stay, and a press says to the presser alone that the decision is answered.
- A repeat delivery of that event finds no record and draws nothing.
- A message Slack will not change is one Slack refuses to: it is left as it is and its record put away, and a press draws it then.
  One put off, Slack asking to wait or the console ending the call before Slack answered (`plugin.timeout`, `plugin.rate_limited`, `plugin.failed`), keeps its record, and the delivery fails, so that the console delivers the event again and that try draws it and those after it, and none drawn already.
- A message whose decision is addressed away from its reader (`console:decision.addressed`) keeps its buttons until the decision is answered: a press meanwhile is refused by the console and said to the presser alone.
- A decision taken back has no event, so its message keeps its buttons until its record is forgotten.

Tests: with the row's, on [notices](notices.md#send-on-to-a-member-what-the-console-told-them-of).

## Answer from Slack a decision told at once

Who starts it: a matched person, with a button of the message that told them of it.

### By an option

The endpoint `slack`:

- The value the press carries read as a decision's id and an option's, nothing else.
- The decision read again (`decisions.get`) for that option.
- `decisions.answer` for the person, by the option's key where its raiser gave one and by its label otherwise, on their plate alone, which the console holds.
- The message drawn again in its place, all of it but its buttons: their answer above the question, its body, the pictures it showed, from the copies its record in `asked` keeps, its files and the line to the notifications page ([ADR-0030](../../../docs/adr/messenger-messages.md)), through the address the press carried, Slack's own and no other.

A decision answered already, on the console or by someone else, has its message drawn so with that answer, said as whose it is, and is answered by nobody; one gone, not theirs or without that option, or a message that cannot be drawn, is told to the presser alone, and answered by nobody (the console's ADR-0213: people are asked where they are, and answer at once).

### In their own words

Or in their own words:

- The button `answer-own` after the options, its value the decision's id alone, opens a form (`views.open`, with the press's trigger) that asks the question, an answer of one line, 120 characters at most, the console's bound of an option,
  and a note if they like, the message's conversation and moment kept in the form (`private_metadata`), and on a decision answered already draws the message again with that answer, as an option's press does.
- Submitted, the decision read again, `decisions.answer` with `own` and the note for the presser, on their plate alone, and the message drawn again with their answer as an option's press draws it (`chat.update`, a submission carrying no address to answer through).

A decision answered already, gone or not theirs, an answer too long or of nothing, is said in the form, within Slack's three seconds, and answered by nobody.

Tests: "an option of a decision told at once"; "an answer in one's own words".
