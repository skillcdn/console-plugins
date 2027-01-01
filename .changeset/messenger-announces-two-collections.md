---
"@skillcdn/console-plugin-messenger": patch
---

Deprecated: the collections `silences` and `limits` go with the release for console 0.10.
Nothing has read or written them since 0.19.0, when the console began to say itself that an agent account is not heard from or at its usage limit; they stay declared until then so that what an earlier version left in them is forgotten, a day after its last change.
Nothing takes their place, and nobody has anything to do.
