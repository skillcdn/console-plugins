---
"@skillcdn/console-plugin-messenger": patch
---

Where HR waits for an administrator's consent to its new version, the Connection page and `status` say that HR is off, and a request sent from Slack is answered with where to make it instead. Console 0.8 refuses a call on such a plugin as `plugin.needs_consent`, where consoles before said `plugin.disabled`; read as the messenger was, the page would have said that HR is on.
