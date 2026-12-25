---
"@skillcdn/console-plugin-messenger": minor
---

Breaking: built for console 0.8.1 or later, which the manifest's `console` now says (`>=0.8.1 <0.9.0`).

- A bot token kept from before it was kept per workspace is found by the code a console of 0.8.1 refuses a call with where its secret holds no value (`plugin.secret_unset`), and moved under its workspace as before. A console of 0.8.0 said the same in words, which this version no longer reads: install it on a console of 0.8.1.
- An agent account's face on the plugin's pages is the soft square the console's own pages show, where it was round.

Nothing to change on installing it, on a console of 0.8.1.
