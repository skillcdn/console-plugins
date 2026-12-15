---
"@skillcdn/console-plugin-messenger": minor
---

Built for console 0.7. The manifest's `console` is now `>=0.7.0 <0.8.0`.

- A console of the 0.7 line refuses a plugin built for the 0.6 line, so the messenger 0.10 stopped on it as `failed`. Install this version before or with the move to console 0.7.0, with HR 0.10.0; nothing is upgraded.
- HR is read up to 0.10.
- Console 0.7.0 tells administrators when who is in can no longer be checked (the kind `workspace`). The console hands no plugin that event, so the messenger does not offer it on My Slack notifications; the console's own list tells it.
