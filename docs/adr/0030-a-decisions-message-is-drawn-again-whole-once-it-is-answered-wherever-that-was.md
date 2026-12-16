# ADR-0030: A decision's message is drawn again whole once it is answered, wherever that was

- Status: Accepted; supersedes ADR-0027's consequence that a message answered from Slack is drawn again with no picture
- Date: 2026-12-16

## Context

A decision told at once is a direct message: its question, its body, its pictures, its files and a button for each option ([ADR-0023](0023-a-message-that-asks-a-decision-carries-its-answers-and-no-button-that-turns-its-kind-off.md), [ADR-0027](0027-a-decisions-pictures-are-shown-in-its-message-from-a-copy-shared-in-no-conversation.md)). Up to messenger 0.13.0, a press of an option answered it and drew the message again as two lines, the answer and the question. That redraw was written before a decision's message had a body. Since then it took away the body, the pictures and the files, so whoever answered could no longer read what they had answered.

A decision answered anywhere else left the message as it was, its buttons live: on the console, by another of its deciders, or in Slack by the same person in another workspace. A press then answered nothing and said so to the presser alone. Whoever answered on the console found the question still waiting in Slack.

The console tells the messenger of `console:decision.answered` for the projects it is placed on ([ADR-0017](0017-the-console-decides-who-is-told-and-the-messenger-sends-on-what-it-told-of-which-each-member-chooses-what-reaches-them.md)), so no change of the console's is needed. But the event says nothing of where a message is, and `chat.update` needs the conversation and the moment. A press carries them, and a hook has none. A picture the message shows is named by its copy's id in Slack, which the decision does not hold.

## Decision

1. **The message is drawn again whole, with no buttons.** The answer comes first, in bold, above the question, which links to the decision. Under it come the body, the pictures it showed from the same copies, the line of its files and the line to the page that chooses what reaches one in Slack. Nothing is uploaded again.
2. **Each message that asks a decision is kept until the decision is answered**, in the collection `asked`, one record a message. A record holds the decision, whom the message asks, the workspace, the conversation and the moment. It also holds the copies the message shows, each by the decision's file and Slack's id. An administrator alone reads these records. They have no history and are forgotten after 90 days.
3. **On `console:decision.answered`, every message kept for the decision is drawn again**, each in its reader's language, and its record is put away. The answer is said as whose it is:
   - the reader's own: "내 답", "Your answer";
   - another's: that person is mentioned where they have an account in the workspace, else named;
   - no one's, where the console names nobody.

   A message in a workspace taken away, or one Slack will not change, stays as it is, and its record is put away all the same.
4. **A press on a decision answered already draws the message again with that answer.** Before, the presser alone was told. The button for an answer in one's own words does the same, and opens no form. Where the message cannot be drawn, the presser alone is told, as before.
5. **A press reads the record, for the copies, and writes nothing.** A Slack request is answered within itself ([ADR-0011](0011-an-incoming-request-from-a-messenger-is-answered-within-the-request-alone-and-what-others-read-is-the-hooks-and-the-jobs.md)). The hook of the answer puts the record away.

## Consequences

- Whoever answers on the console finds the buttons gone in Slack once the hook has run. Whoever answers in Slack can still read what they answered.
- The messenger keeps who was asked which decision, and where, while it waits. An administrator alone reads it, as with `threads`, and it is put away with the answer.
- A repeat delivery of the event finds no record and draws nothing.
- Two cases stay as before. A message whose decision is addressed away from its reader (`console:decision.addressed`) keeps its buttons until the decision is answered; a press meanwhile is refused by the console and said to the presser alone. A decision taken back has no event, so its message keeps its buttons until its record is forgotten.
- Rejected:
  - Reading the copies from the message Slack echoes with a press (`payload.message.blocks`). Slack does not document that it echoes an image block's `slack_file` as it was sent, and the hook has no press.
  - Writing the conversation and the moment into the buttons' values. The hook has no button to read them from.
  - Drawing the message again without the copies, by uploading its pictures again. That would cost an upload for each reader on each answer.
