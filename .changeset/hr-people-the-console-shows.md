---
"@skillcdn/console-plugin-hr": minor
---

Breaking: built for console 0.6.3 or later. A member is shown nobody the console keeps from them. On a console that keeps its people apart (its people visibility is `shared_projects`), `everyone`, on the calendar and for the balances with their history, is now everyone the console shows that member, and the calendar's `team` those of the team it shows them, where both read every member of the workspace before: the calendar no longer needs narrowing to `team` or `hr` on such a console, and one narrowed for that reason may be opened again with `console plugin hr configure --calendar-visibility everyone`. A manager still sees the people below them and HR everyone, and who decides a request is named to whoever the request is for, as before.

What changed in an answer: `balance`, `ledger` and `requests` for a person the console does not show the caller are refused (`not_visible`), and `request-view` answers such a request as if there were none; whoever reads a request only because the balances were opened to everyone reads, of its line, the people the console shows them, and of a balance its person's manager where it shows them the manager. Through the `api`, a `personId` in a call made for a person is one the console shows that person, any other being `unknown_person`. `config` answers `peopleApart`. Nothing changes on a console that shows everyone to everyone.

HR is told whom everyone is where the console keeps its people apart: on the Setup page, in the answers of `setup` and `configure`, and, since an announcement for everyone still reaches every member there, customers and outside participants among them, in the editor and in the answer of a publication.
