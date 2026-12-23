---
"@skillcdn/console-plugin-messenger": minor
---

Breaking: built for console 0.8. The manifest's `console` is now `>=0.8.0 <0.9.0`.

- A console of the 0.8 line refuses a plugin built for the 0.7 line, so the messenger 0.14 stops on it as `failed`. Put this version into the same image as console 0.8.0, with HR 0.11.0; nothing is upgraded, and nothing new is asked of an administrator.
- A console before 0.8.0 refuses this version: the console and its plugins move in one release.
- HR is read up to 0.11.
