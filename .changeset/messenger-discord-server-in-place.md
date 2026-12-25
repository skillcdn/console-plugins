---
"@skillcdn/console-plugin-messenger": patch
---

`discord-server` and `discord-choices` take the server's id in place, as the skill `discord`, the design and the words of `discord-status` write it: `console plugin messenger discord-server <server id> --accept`.
0.16 took it by `--server` alone and refused the line as written (`plugin.invalid_args`, "one word too many"), so an agent that followed the skill was stopped once at accepting a server and once at naming its roles.
`--server <server id>` is taken still.
