---
"@skillcdn/console-plugin-hr": minor
---

Breaking: built for console 0.9.0 or later. The manifest's `console` is now `>=0.9.0 <0.10.0`.

- A console of the 0.9 line refuses a plugin built for the 0.8 line, so HR 0.11 stops on it as `failed`. Put this version into the same image as console 0.9.0, and HR runs on with its records as they were; nothing is upgraded, and nothing new is asked of an administrator.
- A console before 0.9.0 refuses this version: the console and its plugins move in one release.
- When an administrator erases a member for good, HR removes their record with its versions, and what of its marks and waiting tasks says their name. Their leave and its ledger stay, under their id alone.
