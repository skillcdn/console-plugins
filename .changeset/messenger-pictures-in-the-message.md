---
"@skillcdn/console-plugin-messenger": minor
---

A decision's pictures now show in the Slack message that asks it, not in a second message after it, and each is sent as the smaller preview the console draws.

- A PNG, a JPEG or a GIF is copied to the workspace before the message goes. The copy is shared in no conversation, and the message shows it under the file's name.
- A picture on a line of its own in the decision's body stands where that line was. Any other picture comes under the body, before the buttons.
- The line of files under the buttons no longer names a picture the message shows.
- On console 0.7.1 or later, a PNG or a JPEG is sent as the console's preview of it, 1600 pixels on its longer side at most. A screenshot of a wide screen or a phone's photograph reaches Slack in a fraction of its bytes, and the picture as it was stays on the console, behind the message's link. A GIF is sent as it is, and so is a picture the console is too busy to draw.
- A WebP, which Slack cannot show inside a message, still comes after it in a message of its own. So does every picture where Slack refuses the message with them; the message is then sent without them, as before.

Nothing changes for an administrator: the same optional `outbound:files.slack.com` and `files:write`.

On console 0.7.0 a picture over about 340 KB does not reach Slack, which most screenshots are: the console refuses to carry it from the plugin, and the message names it with the console's link. Console 0.7.1 carries it.
