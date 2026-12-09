---
"@skillcdn/console-plugin-hr": patch
---

A picture added to an announcement on the page no longer carries what a camera, a phone or an editor wrote beside the image, such as where and when it was taken.

Until now, the page redrew only a JPEG, or a picture wider than 1600 pixels or heavier than 2 MB. A smaller PNG or WebP, and every GIF, was sent as its file was. Now:
- Those pictures are sent without the metadata of their type. A GIF keeps how it loops and every frame.
- A picture whose layout is not what its type says is redrawn.
- A picture that cannot be redrawn is refused, rather than sent as it was.

The plugin never receives the bytes of a picture an agent attaches, so the skill `hr-announcements` now asks the agent for a picture without its location.
