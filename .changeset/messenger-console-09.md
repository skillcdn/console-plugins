---
"@skillcdn/console-plugin-messenger": minor
---

Breaking: built for console 0.9.0 or later. The manifest's `console` is now `>=0.9.0 <0.10.0`.

- A console of the 0.9 line refuses a plugin built for the 0.8 line, so the messenger 0.18 stops on it as `failed`. Put this version into the same image as console 0.9.0, with HR 0.12.0, the HR it reads; nothing is upgraded, and nothing new is asked of an administrator.
- A console before 0.9.0 refuses this version: the console and its plugins move in one release.
- What the console itself finds broken, about to end or mended is sent on in the console's own words, with the way to the page where it is seen to: an agent account not heard from or at its usage limit, a sign-in or a token that ends, a directory not read, a plugin that does not work, a bound that is near. So is an agent account that was stopped, runs again or goes on with work that was cut, and, new, one that needs a hand to move or moved. The console waits it out, so the messenger's own half hour is gone, and one happening is one message.
- Administrators are told who came in, a kind of its own (`joined`) that each may turn off, as are a project one was put in (`added`) and notes that wait on the skills one keeps (`skills`). Whoever turned `workspace` off keeps it off: it is now how the whole workspace stands, not the check of who is in alone.
- When an administrator erases a member for good, what the messenger keeps of them is removed, and the roles they were given at Discord are taken.
