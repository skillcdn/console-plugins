# ADR-0029: A message that shows a picture asks Slack again while Slack reads the copy

- Status: Accepted; adds to ADR-0027
- Date: 2026-12-16

## Context

A decision's PNG, JPEG or GIF is shown in the message that asks it ([ADR-0027](0027-a-decisions-pictures-are-shown-in-its-message-from-a-copy-shared-in-no-conversation.md)). The picture is copied to the workspace just before the message, with `files.completeUploadExternal` and no conversation. The message's image block names the copy. Where Slack refuses the message with it (`invalid_blocks`), the message goes again without it, and the picture follows as a file.

The first decision with a picture that a live workspace was sent with messenger 0.12.0 came the second way: the message named the picture, and the picture followed it. Slack reads a file for a moment after `files.completeUploadExternal` answers. Until then it refuses a message whose image block names the file, as `invalid_blocks`, saying the file is invalid. Others who show an uploaded file in a message report the same, for about half a second. Slack's documentation says nothing of it. The messenger sent the message within milliseconds of the copy, so it took the way meant for a copy Slack never shows every time.

## Decision

1. **Where Slack refuses a message that shows a copy, the message waits and asks again**: after one second, then two, then four, seven seconds in all. Only where Slack still refuses it then does the message go without its pictures, which follow it as ADR-0027 says.
2. **It waits no longer once the hook's time runs short.** The message then goes without its pictures at once, and nothing follows it in that hook.
3. **The first reader in a workspace waits for it.** A copy is made once a workspace, so a second reader's message finds it read. Where the copy was refused to the end, a second reader is sent none and waits for none.

## Consequences

- A decision with a picture reaches its first reader a second or a few later than one without.
- A copy Slack never shows costs seven seconds of the hook's thirty and four refused calls before its message goes without it, once a workspace for each decision.
- The log line "a decision's pictures were not shown in its message" says after how many tries.
- Whether a reader sees a copy shared in no conversation, which ADR-0027 left to be measured, is measured on the next live decision with a picture.
- Rejected:
  - Asking `files.info` until the copy is read. It needs the scope `files:read`, so each workspace installs the app again. Others found the fields it answers filled before Slack shows the file.
  - Waiting a fixed time before every message that shows a copy. That guesses, and is too long most of the time and too short some of it.
  - Sending the message without its pictures and adding them with `chat.update` once read. Every such message would take two calls, its notification would come before its pictures, and the update would wait out the same refusal.
