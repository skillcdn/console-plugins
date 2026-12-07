---
"@skillcdn/console-plugin-messenger": patch
---

A decision that waits for someone, sent to them at once with a button for each option, no longer carries the button that turns decisions off for Slack, so that its buttons are its answers alone and a press meant for an answer cannot turn off every decision to come. The link to My Slack notifications stays under them, where decisions are turned off as before, as `console plugin messenger notify` does. Every other message keeps its button, and one sent with it before still turns its kind off when pressed.
