---
"@skillcdn/console-plugin-messenger": minor
---

A message about a comment, a verdict given with words or a run that ended with closing words shows the pictures that came with those words, where it only named them (`[Picture: name]`).

- Where an administrator turned on `outbound:files.slack.com` and the workspace's installation gives `files:write`, as for a decision's pictures, each picture is in the message itself: in place of the line of the words that is that picture alone, else under the words. Ten at most are shown.
- A comment's pictures are those among its files, and a verdict's words are a comment; a run's are the files it handed in that its closing words place. Each is sent as the preview the console draws, a PNG or a JPEG of 1600 pixels on its longer side at most: a GIF, a WebP and any other the console draws no preview of stay named, and nothing of them is sent.
- Where Slack will not show them in the message, the message goes as before and the pictures follow it, as a decision's do.
- A task's description and the day's message name their pictures as before.
- Fixed: a picture of a decision whose line was where a long body is cut was shown nowhere. It is shown under the body.

To get them, turn on `outbound:files.slack.com`, let the deployment reach `files.slack.com`, and install the app again in each workspace whose row on the Connection page asks for it (`files:write`). An install that shows a decision's pictures has all three already and has nothing to change. With the capability off every message reads as before, and no record changes shape.
