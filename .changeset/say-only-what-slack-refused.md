---
"@skillcdn/console-plugin-messenger": patch
---

A call to Slack that the console ended before Slack answered is no longer said to be Slack's refusal, or an expired token. Console 0.8 gives a call ten seconds in all, so such an end is likelier than it was.

- Before, an hourly renewal that ended so left "The app configuration token has expired and could not be renewed" on the Connection page, asking an administrator to paste a token that was still good. The manifest's writing left "Slack said unknown_error", a workspace's check "Slack said plugin.timeout", and the matching the console's own words.
- Now each is logged with the console's code (`plugin.timeout`, `plugin.rate_limited`, `plugin.failed`) and done again at the job's next run, and the page says only what Slack refused. Slack asking the renewal to wait says nothing of the token either.
- The word that the token has expired is taken back once the token is renewed: a note an earlier version left there goes with the next hourly run that renews it.

Nothing to change on installing it.
