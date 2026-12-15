---
"@skillcdn/console-plugin-hr": minor
---

Built for console 0.7. The manifest's `console` is now `>=0.7.0 <0.8.0`.

- A console of the 0.7 line refuses a plugin built for the 0.6 line, so HR 0.9 stopped on it as `failed`. Install this version before or with the move to console 0.7.0, and HR runs again with its records as they were; nothing is upgraded.
- A console before 0.7.0 refuses this version: move the console first.
