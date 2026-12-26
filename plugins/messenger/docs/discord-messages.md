# Discord messages

A page of the messenger's design, whose rows are in the [README](../README.md#the-design): what the console told a member of, sent to their account at Discord, which of the two messengers tells someone who has an account in both, how a message reads there, and what is pressed in it.
What a member is told, by which kind and when, is the same in either messenger and is on [notices](notices.md), what a decision's message asks on [decisions](decisions.md); the application, its servers and its endpoint are on [discord](discord.md), whose an account there is on [discord accounts](discord-accounts.md).
Read it before you change `discord/direct.ts`, `discord/message.ts`, `answers.ts`, what `discord/interactions.ts` does with a press, the collection `discord-asked`, or which messenger a message goes to.

## Which messenger tells a member

Part of the rows "Send on to a member what the console told them of", "Send the day's message" and "Tell of an agent account long unheard".

A member is told in one messenger and never in both ([ADR-0035](../../../docs/adr/messenger.md)):

- With an account in one of them, in that one.
- With an account in both, in Slack, unless they chose Discord: `notify --to discord`, or Messenger on My messenger notifications, which shows the choice to nobody else.
- What they chose stands in `preferences` (`to`), none where they never chose, and is no more than a wish: where they have no account in it any more, they are told in the other.
  A messenger they have no account in is refused as they choose it (`no_account`), and nothing is changed.

An account at Discord is the one the member proved is theirs, while the messenger can write there at all:

- `outbound:discord.com` is on, and Discord takes the bot's token.
- Discord sends what is pressed to the endpoint `discord`, without which a decision's buttons would answer nobody.
- A server is accepted, since a bot writes to nobody it shares no server with.

Otherwise the member is told as one with no account there, and `notices` and the page say so (`discordOn`, `discord`).

Where Discord takes no message for them, which it says of an account that closed its direct messages, blocked the bot or shares no server with it any more, the message goes to Slack if they have an account there, and else reached nobody (`unreached`).
Its code says so (`50007`, `50278`, `50033`, `10013`), whatever the status: the documentation gives none, and a real Discord answered `50007` with 400.
A bot that opens conversations too fast (`40003`) is none of these: the delivery fails and is tried again.
Where it takes none at all, the bot's token missing or refused, the same, but with no account in Slack the delivery fails (`discord:401`) and is tried again.
Any other refusal fails the delivery, as Slack's does ([delivery](delivery.md#a-delivery-is-at-least-once)).

HR's decisions, which HR's request asks in its own thread in Slack, are asked at Discord as any other decision is, with their options as buttons.
The thread is the request's own conversation, so that a decider with an account in both who chose Discord is in it still and is asked there too; an answer given in either is drawn in both.
What became of a request is said at Discord to whoever asked ([routes and leave](routes-and-leave.md#tell-whoever-asked-at-discord)).

Tests: `discord/direct.test.ts`, "a member told at Discord", "HR's decision" and "the message of the day at Discord"; `notices.test.ts`, "notify and notices".

## How a message reads at Discord

A message is written once, for Slack ([notices](notices.md#how-a-message-reads)), and read from there into Discord's own shape (`messageOf`), so that both say the same:

- A direct message from the application's bot (`POST /users/@me/channels`, then `POST /channels/<id>/messages`), in three parts ([ADR-0036](../../../docs/adr/messenger-messages.md)): a text of its own, the cards under it, and its buttons.
- **Its own text** (`content`) is what happened, who did it, the thing by its name and the line quoted under it.
  A phone's notification shows this and nothing else, each character as it was typed, so it is plain words: no bold, no link, everyone by name, a moment in the words that stand for it, and what a person wrote kept from being a mark by a space nobody sees.
  Only an underscore at a word's edge is escaped, which no space keeps from being one.
- **The cards** (`embeds`) hold the rest: the words that follow each other in one, a line of context as small text, a picture at the foot of the card of the words before it.
  Ten at most; past them the words go on in the last.
  While a decision waits for its answer its cards have an edge in Discord's own blue, and no other message's do.
- **The buttons** stand in rows of five: a decision's answers first, and under them the ways to the console, which open an address; in any other message all in one row.
  "Open on the console" leads where the thing's name leads in Slack, and a last line that is one link, where to choose what comes here or to read the rest, is a button too.
- In a card bold, italics, struck words, code, quotes and links are written as Discord writes them, and a moment is one Discord shows in each reader's own time zone.
  Every other word is escaped, so that nothing a person wrote is a heading, a spoiler, a list or a link of Discord's, and no link hides an address behind another.
- A link's words in a card are linked between their marks, six runs at most: Discord draws the backslash before a mark inside a link, and none outside it.
  `@everyone` and `@here` are drawn as words, and what stands under a heading stands right under it.
- A card mentions its reader, and whoever is in a server of the reader's, an agent account by its bot, and says everyone else by name ([ADR-0024](../../../docs/adr/messenger-messages.md)):
  whom a comment or a verdict calls, the reviewer and the workers a change names, and in the day's message who did each thing.
  Discord's app writes the mention of an account it has not met as a number, and a server both are in is where it meets one.
  Who is in a server is read from the roles given there (`given` of a link), so that nothing is asked of Discord; a server that names no role says nobody is in it, and there everyone but the reader is said by name.
  `allowed_mentions` allows none, so that nobody is rung.
- 2,000 characters of its own text at most, 4,096 in a card and 6,000 in all of them, Discord's bounds: the longest is cut at the end of a line, and the button to the console leads to the rest.
  The day's message says as many things as go in whole, and the rest as a count.
- The pictures of a decision, a comment, a verdict and a run's closing words are files of the message, shown where the words place them, each the preview the console draws as for Slack ([decisions](decisions.md#its-pictures)), a GIF and a WebP of a decision's among them.
  They go to `discord.com` with the message, so they ask nothing of `outbound:files.slack.com`.
  Nine megabytes at most go with one message; what does not fit, and everything where Discord refuses the message with them (400, 413), stays named in its words.

Tests: `discord/message.test.ts`; `discord/direct.test.ts`, "a decision asked at Discord".

## Answer from Discord a decision told at once

Who starts it: a member with an account linked at Discord, with a button of the message that asked them.

The endpoint `discord`, once the request is verified ([discord](discord.md#answer-what-discord-sends)):

- Whoever pressed is the member whose own account it is.
  An account linked to nobody, and an agent account's bot, answers nothing: it is told, alone, where an account is linked.
- What a button carries (`custom_id`) is read as an action, a decision's id and an option's, and nothing else.
- An option (`decide-<n>`) is answered for the member as from Slack ([decisions](decisions.md#answer-from-slack-a-decision-told-at-once)), on their plate alone, which the console holds, and the message is drawn again as the answer to the press.
- An answer in one's own words (`answer-own`) opens a form with the question, a line of 120 characters and a note; sent, it answers with them.
- A decision answered already is drawn with the answer it has, and answered by nobody.
- The button that turns a kind off (`notice-off`) turns it off for both messengers.
- A refusal is said to whoever pressed, alone.

Tests: `discord/interactions.test.ts`, "what is pressed in a message".

## A decision answered elsewhere

Each message that asks a decision is kept in `discord-asked` until `console:decision.answered`, which draws it again as in Slack ([decisions](decisions.md#once-it-is-answered)) and puts its record away:

- Only while the account it went to is its reader's still: one they dropped or changed for another learns nothing more.
- 0.17.0 sent its messages as components alone, which Discord lets none leave: such a one is drawn again as that (`componentsMessage`), told by its flags as one of its buttons is pressed, and else by Discord's refusal (400) of any other shape.
- A message Discord refuses to change is left as it is, and a press draws it then; one it asks to wait for, or that nobody answered, keeps its record and fails the delivery, so that the next try draws it.
- Its pictures stay, being its own files.

Tests: `discord/direct.test.ts`, "a decision asked at Discord" and "a call the console ends".
