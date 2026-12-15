# ADR-0027: A decision's pictures are shown in its message, from a copy shared in no conversation

- Status: Accepted
- Date: 2026-12-15

## Context

Messenger 0.11.0 sent the pictures put on a decision after the message that asks it: uploaded into the direct message as files, with a line of their own ("the pictures of the decision above"). On a real Slack workspace that reads as two messages. The question, its body and its buttons are in the first. The picture the body speaks of is in the second, under a file's header, and the body says only "[Picture: …]" where the picture stands.

Slack shows a picture in a message's blocks from a file of its own: an image block that names the file (`slack_file`), a PNG, a JPEG or a GIF. A file uploaded and completed with no conversation is shared nowhere, and only whoever uploaded it reaches it. Slack's documents ask the same token to upload it and to post the message that shows it. They do not say that a person who reads the message sees the picture, which only a real workspace shows.

## Decision

1. **A decision's PNG, JPEG or GIF is shown in the message that asks it.** Before the message goes, the picture is copied to the reader's workspace with the bot's token and completed into no conversation. The message's image block names the copy, under the file's name.
2. **A picture on a line of its own stands in place of that line.** The body's sections go around it. A picture the body puts nowhere goes after the body, and one within a line of words stays named there. The line of files under the buttons no longer names a picture the message shows.
3. **One copy for a workspace in a hook.** Several readers in one workspace are shown the same copy.
4. **What the message cannot show still follows it.** A WebP, which an image block does not take, follows the message as a file, as 0.11.0 sent every picture. So does every picture where Slack refuses the message with them (`invalid_blocks`): the message then goes again without them. Its pictures follow it once the event is kept as sent.

## Consequences

- One message for a decision with pictures, which reads as the console's page does.
- The copies come before the message, so a hook ended while they are made sends nothing yet. It is tried again and makes them again: a copy shared nowhere, left behind, which nobody sees.
- A message answered from Slack is drawn again as its question and the answer, with no picture, as before.
- Whether whoever reads the message sees a copy shared nowhere is measured on a real workspace. Where they do not, the next release goes back to sending the pictures after the message.
- Rejected:
  - Uploading into the conversation with the decision's blocks on the file's own message (`files.completeUploadExternal`'s `blocks`). Slack documents those blocks as text alone. The buttons, and the message drawn again when answered, would hang on a file's message.
  - A picture's public address in an image block (`image_url`). It would make a decision's picture public to anyone with the link.
