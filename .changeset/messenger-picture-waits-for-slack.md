---
"@skillcdn/console-plugin-messenger": patch
---

A decision's picture is now shown in the message that asks it, as 0.12.0 meant, where before it followed the message in one of its own.

Slack takes a moment to read a picture just given to it, and until then refuses a message that shows it. The message sent at once was refused every time, so it went without the picture, and the picture followed it. The message now asks Slack again after one, two and four seconds. Only where Slack still refuses it then, or the hook's time runs short, does it go without its pictures, which follow it as before.

A decision with a picture reaches its first reader a second or a few later than one without. Nothing to change on installing it: no new capability, scope or setting, and no reinstall of the app in Slack.
