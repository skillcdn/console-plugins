---
"@skillcdn/console-plugin-messenger": patch
---

A Discord server that is new is set up without getting stuck at its roles.

- A role made at Discord, which starts as a copy of everyone's and so may mention everyone, is taken by `discord-server --member-role` and `--agent-role` where everyone in the server may do so too. It was refused as one that manages the server (`role_manages`). A role that manages anything is refused as before.
- Where a server has no role that can be named, the Connection page says to make one at Discord, and how, instead of showing two empty choices.
