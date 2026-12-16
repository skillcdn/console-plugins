# ADR-0028: A decision's picture is sent to Slack as the console's preview

- Status: Accepted; adds to ADR-0027
- Date: 2026-12-16

## Context

The messenger sends a decision's pictures to Slack ([ADR-0027](0027-a-decisions-pictures-are-shown-in-its-message-from-a-copy-shared-in-no-conversation.md)). Until now it sent each file as it was kept, up to the console's `MAX_FILE_BYTES`, 10 MiB. A phone's photograph is some megabytes. A screenshot of a wide screen is about a megabyte, at a size no reader sees in a message. Console 0.7.0 refused a body over about 340 KB as `plugin.too_many`, because it counted bytes as JSON. Console 0.7.1 counts them as bytes, up to 10 MiB (its ADR-0284).

Console 0.7.1 also draws a picture's preview (its ADR-0287). `ctx.console.decisions.file(decisionId, fileId, { preview })` takes a size from `PREVIEW_EDGES` (512, 1024, 1600, 2048) and answers a PNG or a JPEG. The preview's longer side is that size at most, and its bytes are within `previewBytesAtMost` of it. It is upright, keeps the picture's colour profile and nothing else written beside the image.

The console decodes in a thread of its own, within bounds it reads off the picture's header. It draws nothing of a GIF or a WebP, nor of a picture too large to draw, and nothing while it is busy drawing others: it answers `null`. A console before 0.7.1 answers the file itself.

## Decision

1. **Each picture is asked for as its preview at 1600 first.** That size keeps a screenshot's words readable when Slack opens it large. A photograph sent at that size is some hundreds of kilobytes.
2. **Where no preview is drawn, the file itself is read**, as before. The bytes either way are taken for a picture by their own first bytes. So a GIF is shown as it is, moving, and a WebP follows the message as a file. A PNG or a JPEG the console was too busy to draw goes whole, within the 10 MiB the console carries. So does what a console before 0.7.1 answers.
3. **Slack is given the name of the file, ending as its bytes are.** A PNG's preview may be drawn as a JPEG. Slack is told `hud.jpg` for it, and the message's title and the image's alternative text stay `hud.png`, the name the console's page shows.

## Consequences

- A picture's preview reaches Slack in 2,560,000 bytes at the most (`previewBytesAtMost(1600)`), and most in well under that. The plugin's host holds no 10 MiB file for it, and the hook spends less of its 30 seconds uploading.
- The picture in Slack is the preview. The original stays on the console, behind the link the message carries.
- A WebP still follows the message as a file. Slack does not show one in a message, and the console draws no preview of one until it takes a decoder that meets its conditions (its ADR-0287). When it does, the WebP is shown in the message with no change here.
- Rejected:
  - Decoding and shrinking pictures in the plugin. Every plugin that shows a picture would carry a codec. The ones tried did not fit: one's WebAssembly glue calls `fetch`, which `console-plugin check` refuses, and another's WebP decoder predates the fix of a known overflow (CVE-2023-4863). And an untrusted picture would be decoded in a host of 256 MB, with nothing the console bounds it by.
  - Sending each picture at 2048. That is some two thirds more pixels than 1600, and a reader sees no more of them in a message.
  - Sending each picture at 1024, the size the console's own pages show. That is too small for a screenshot's words once Slack opens the picture large.
