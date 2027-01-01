# @skillcdn/console-plugin-hr

## 0.12.1

### Patch Changes

- [`9691358`](https://github.com/skillcdn/console-plugins/commit/9691358a43e238236d2ea60c566785c1805780be) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The package carries its `CHANGELOG.md`, so that a deployment reads what a release asks of it, and what it says first, from the package it installed.

- [`8fb418a`](https://github.com/skillcdn/console-plugins/commit/8fb418a401988d0fb0718b32457577091acab662) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The announcement editor is built with the newer releases of the libraries it is made of: `prosemirror-view` 1.46.0 (from 1.44.4), `prosemirror-model` 1.26.0 (from 1.25.13) and `prosemirror-commands` 1.7.3 (from 1.7.2). Nothing of the editor is meant to differ. It was gone through on a console 0.9.0 in Korean and in English, wide and at a phone's width: typing, Korean as an input method enters it, bold by the tool and italic by the key, a bulleted and a numbered list, a heading as typed, undo and redo, a picture added, and the draft that keeps itself.

- [`efa1052`](https://github.com/skillcdn/console-plugins/commit/efa1052f131e7075b99bffa4609864583a73da14) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The Setup page names whoever an approval line asks.
  A step that named someone who was deactivated or erased since showed the first eight characters of their id; it now says their name and that they are deactivated, or "A removed member", so that HR sees whom to take out of the line.
  On a phone a step stays inside its pane, whatever the length of the names in it.
  In Korean, the task about a line that could not be asked names the console's People page as the console does.

- [`b3955be`](https://github.com/skillcdn/console-plugins/commit/b3955be03401788dddbcdad500b59cf183e93b43) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Leave can be requested again where a name or a reason holds what the console's board does not take, and a member the console erased is named as one. 0.12.0 ran on console 0.9 without either.
  
  - On console 0.9 a request was refused with "The decision could not be raised" where the kind of leave, or a person, is named with a tab or with an emoji joined from several (a family, a flag), and where the reason held a character that does not show. The decision's title is now written with a space for the tab and with the emoji's parts, and a request that waited with such a reason reaches its next step.
  - A reason, a note, and an announcement's title, text or picture description that holds a character that does not show is refused, in the caller's language, saying which text, which character and where: `plugin.hr.hidden_character`, with the character as `data.character`. The console checks every other text of a command this way and takes these as they are, since HR hides them from the board's feed; until now such a character was kept, and read by people and agents who could not see it. What was written before stays as it is.
  - A member erased in the console was shown by their id, in requests, on the calendar, in approvals and as an announcement's writer. An answer now names them as the console does, `{ login: "removed member", name: null, erased: true }`, and the pages say "A removed member" ("삭제된 구성원"); a decision or a task written afterwards says the same.
  - An erasure HR did not hear is not left for good: every day HR asks the console of whoever it keeps a record of and the console's list leaves out, and removes the record on its answer that no such member is there.
  - In a workspace of two hundred people or more, where the console lists a plugin one page of them, nobody is called removed by the list alone: the id stands there, as before.
  - What 0.12.0 said of erasing, more exactly. HR removes the person's record, and the marks and the waiting tasks of their leaving. Their requests and ledger lines stay under the id, with the reason and the note written on them, and a decision or a task already on the board keeps the name it was written with. How long that leave is kept is not decided yet.

- [`6a76c40`](https://github.com/skillcdn/console-plugins/commit/6a76c407a673f8b788f7fe5255b15ffb1c92dff2) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The plugin is in beta, as the console it runs on is: from this release it keeps what you build on.
  
  - **What is kept**: its commands and queries with their arguments, their answers and the codes they are refused with; its contract for other plugins; the roles, settings, capabilities, endpoints, pages, widgets and skills by name; and what it holds, through every later release.
  - **How something goes**: a release announces it behind `Deprecated:`, both ways work for the rest of that line of the console, and the release for the console's next line takes it away behind `Breaking:`. Only the mend of a security fault, behind `Security:`, and what a service forces, behind `Forced:`, come sooner.
  - **What a version says**: a patch mends and adds, and is taken without reading further; a minor says first what whoever installs does first.
  - **What still changes with any release**: the words and the look of the pages and the messages, and the numbers that are tuned.
  
  [What a release of a plugin keeps](https://github.com/skillcdn/console-plugins/blob/main/docs/stability.md) is the whole of it.

## 0.12.0

### Minor Changes

- [`2882ac3`](https://github.com/skillcdn/console-plugins/commit/2882ac3302471f8585b4bb85c18aef7266ead63f) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Breaking: built for console 0.9.0 or later. The manifest's `console` is now `>=0.9.0 <0.10.0`.
  
  - A console of the 0.9 line refuses a plugin built for the 0.8 line, so HR 0.11 stops on it as `failed`. Put this version into the same image as console 0.9.0, and HR runs on with its records as they were; nothing is upgraded, and nothing new is asked of an administrator.
  - A console before 0.9.0 refuses this version: the console and its plugins move in one release.
  - When an administrator erases a member for good, HR removes their record with its versions, and what of its marks and waiting tasks says their name. Their leave and its ledger stay, under their id alone.

## 0.11.4

### Patch Changes

- [`6fc9f0b`](https://github.com/skillcdn/console-plugins/commit/6fc9f0be64ca086c927d61b7ff09b71c7f15a5d5) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A request says who cancelled it at once, its person or HR: `cancelledBy` in what `request-view` and `requests` answer, and `null` where a decision cancelled it. A plugin that tells people of leave can leave out what they did themselves; nothing on HR's own pages changes.

## 0.11.3

### Patch Changes

- [`84a012e`](https://github.com/skillcdn/console-plugins/commit/84a012e44c7cac06143d3dcdda1abb22c91523e0) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A cancellation answered in the decider's own words keeps those words where a note came with them. The request showed the note alone, so that what the decider had answered was nowhere on it; it shows the words with the note under them, as a request answered so already did.

- [`8076640`](https://github.com/skillcdn/console-plugins/commit/80766403f21dcba90582e68da323110323365382) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Leave cancelled by a decision keeps the reason its cancellation was asked with where the decider allows it without a note. The reason was erased there, though leave cancelled at once kept it; a note the decider gives stands in its place as before.

- [`54e34c7`](https://github.com/skillcdn/console-plugins/commit/54e34c722e1a3e7662d0645f539275229e9592d9) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A request is settled whatever the length of what its decider wrote. A decider who answered in their own words and added a long note, the two together over 2,000 characters, left the request waiting for good: the answer could not be written on it, the decision could not be answered again, and the daily job failed on it at every run. What they said is now kept within the request's note, cut at its end and marked `…` where it is longer, and a request left waiting this way is settled by the daily job's next run after the update.

- [`2e06d23`](https://github.com/skillcdn/console-plugins/commit/2e06d23f68ffc5eabfad75ced97f60d2461b6065) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The task that reminds HR of days about to expire says how many days are left on the day it is written. Written up to six days late, after a run that was missed, it still said the reminder's own number, "61 days from now" with 55 left.

- [`826b23d`](https://github.com/skillcdn/console-plugins/commit/826b23d33d8478ead73d2dd938eabff87fedc6c0) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The small "My leave" tile shows its bar whole on a phone. The bar stood on the bottom edge of the tile's frame, whose rounded corners cut both its ends; it stands a step above the edge now, as the last line of every small tile does.

## 0.11.2

### Patch Changes

- [`c40545d`](https://github.com/skillcdn/console-plugins/commit/c40545db5ce3edab2283f262004c5701b7955f5e) Thanks [@samo-lucid](https://github.com/samo-lucid)! - An agent account's face on the plugin's pages is the soft square the console's own pages show, where it was round.
  
  Built with console 0.8.1, whose pages hand a frame a picture with whose it is. It still runs on a console of 0.8.0, which shows an agent account by its initial.

- [`00deb6f`](https://github.com/skillcdn/console-plugins/commit/00deb6fa4abad1add61b7315085d132ef1668594) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A request no longer waits for good on a decision that was answered where the plugin did not hear it.
  
  - Before, an answer given while HR was disabled was never told to it: a console tells a plugin of what happens from the moment it is enabled. An answer whose delivery failed six times was passed over the same way. The request went on waiting, for its approval or its cancellation, on a decision nobody could answer again, until its person cancelled it and asked anew.
  - Now the daily job reads the decision of every request that waits, and settles an answer given an hour ago or more as the answer itself would have: the next step of the line, the leave approved with its days taken, rejected or returned, the cancellation allowed or the leave kept, each with its event. An answer younger than an hour is left to its delivery and to the next run.
  - Approved leave that took no days, where the store stopped answering between the request and the ledger and nothing tried again, has its days taken by the same job, which says `leave-approved` then. The job looks at leave approved an hour ago or more that is still to come or was over six days ago at most; leave approved longer after its last day is not looked at.
  
  Nothing to change on installing it: the first run of the daily job after it, at 03:00 in the workspace's time zone, settles what waits, and a plugin that reads HR's events hears them then, up to a day after the answer. The events and their content are the same.

- [`37cd790`](https://github.com/skillcdn/console-plugins/commit/37cd79043af0f4f85329961b0f91f9accf2c688c) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The license texts and notices of the code the bundles hold now stand in `dist/THIRD-PARTY-NOTICES.txt` of the package, beside the bundles, where they stood in `THIRD-PARTY-NOTICES.txt` at its root. The plugin's build writes the file, with `writeNotices` of console 0.8.1, as a plugin begun from the console's template does; it names the same packages, each with its license text and its notice, the console's among them. Nothing changes in what the plugin does or in the consoles it runs on, and there is nothing to change on installing it.

## 0.11.1

### Patch Changes

- [`c6f32c9`](https://github.com/skillcdn/console-plugins/commit/c6f32c95d9c12a5f4b9a623a9479e436961913fa) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The package now carries `THIRD-PARTY-NOTICES.txt`: the name, the version, the license and the license and notice texts of every package its bundles hold code of, the console's among them, which is under the Apache License 2.0 from 0.8.0 and asks that its license and its notice go with every copy. Versions before this one bundled that code and shipped neither. Nothing changes in what the plugin does, and there is nothing to change on installing it.

- [`812550c`](https://github.com/skillcdn/console-plugins/commit/812550cfc6884c6b70ab8479671dcbebf88cb525) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Leave cancelled at once gives its days back even where the write of them failed once.
  
  - Before, `cancel` wrote the request as cancelled and then the line that gives the days back. Where that second write failed, the store not answering for a moment, the leave read cancelled while its days stayed taken, and asking again was refused: "The request is closed."
  - Now `console plugin hr cancel <id>` asked again, by the person or by HR, writes the line that was missing, says `leave-cancelled` and answers as a cancellation does. Where the days are back already it is refused as before. However often it is asked, and where two ask at once, the days come back once and the event is said once.
  - One gap stays as it was: a call that fails after the days are back and before the event is said leaves `leave-cancelled` unsaid, and asking again says nothing, since it could say it twice. The events of `hr` are the same, with the same content.
  
  Nothing to change on installing it. Leave that an earlier version left cancelled with its days still taken is mended the same way: `console plugin hr cancel <id>` once more, by its person or by HR, gives the days back. Such a request reads cancelled while `console plugin hr ledger --person <login>` shows the days it took and no line that gives them back.

- [`f098027`](https://github.com/skillcdn/console-plugins/commit/f0980278d769b2b32fef73b8e199c346dc1eab04) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A task for HR that the board refuses is no longer lost.
  
  - Before, when someone left the console while HR's board project was archived, or while the console did not answer, their leave was turned off and the task that asks HR to settle their unused days was only logged: nothing asked again, that day or after it. The task that asks HR to mend a line whose approver the console refused, written as a later step's decision is raised, was lost the same way.
  - Now such a task waits, and the daily job writes it at the start of its next run, once, asking the board again each day until the board takes it. A reminder of days about to expire and a period to grant by hand wait the same way. A task waits thirty days at most: one the board refused for that long is given up.
  
  Nothing to change on installing it. It reaches nobody who left before this version: where a leaver's leave was turned off while the board refused, nothing recorded that a task was owed, and none is written now. `console plugin hr people` lists everyone with their status; for someone who left and whose task HR never had, read `console plugin hr balance --person <login>` and settle the days left with `console plugin hr adjust`, as the task would have asked.

- [`cbc5982`](https://github.com/skillcdn/console-plugins/commit/cbc5982433c391e9158a94b9925b48f317c706ed) Thanks [@samo-lucid](https://github.com/samo-lucid)! - HR reads the workspace's time zone and the day its week begins on, and whom the console addressed a decision to, as a console of 0.8 always gives them. What it did where a console left them out, UTC, Monday and the first decider alone, is gone with the consoles that did. Nothing changes in what the plugin does, and there is nothing to change on installing it.

- [`1974146`](https://github.com/skillcdn/console-plugins/commit/1974146528f429996d9854120f5d2f34e3b9512a) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The README is now the map of the plugin's design, a row for each thing it does, and the pages its rows name ship with the package, in `docs/`: what each row does, what it refuses and the tests that hold it. What the README said before is all there, on the page of its subject. The skills and the rules beside them are written a sentence to a line, with no word changed. Nothing changes in what the plugin does, and there is nothing to change on installing it.

- [`f8b7d1f`](https://github.com/skillcdn/console-plugins/commit/f8b7d1febc928728f6ec4b5842d54d1c79bd11ee) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Leave approved by a decision takes its days even where the write of them failed once.
  
  - Before, the answer to the last decision of a line wrote the request as approved and then the days into the ledger. Where that second write failed, the store not answering for a moment, the console delivered the answer again and the plugin, finding the request approved, did nothing: the leave stood approved, the balance whole, and `leave-approved` was never said. `recount` did not mend it.
  - Now a delivery that finds the request approved by that decision takes the days where they are not taken, and says `leave-approved` as it does. However often the answer is delivered, and where two deliveries run at once, the days are taken once and the event said once.
  - One gap stays as it was: a delivery that fails after the days are taken and before the event is said leaves `leave-approved` unsaid. No later delivery says it, since it could not tell that from an event already said and would say it twice. The events of `hr` are the same, with the same content.
  
  Nothing to change on installing it. Leave that an earlier version left approved without its days stays as it is, since the console no longer delivers that answer, and so does leave whose every delivery failed, which the console gives up after five more tries: the request reads approved and `console plugin hr ledger --person <login>` has no line for it. HR mends one by cancelling it and recording it again, which takes the days: `console plugin hr cancel <id>`, then `console plugin hr request <from> [<to>] --person <login> --approved`.

## 0.11.0

### Minor Changes

- [`5a30fc5`](https://github.com/skillcdn/console-plugins/commit/5a30fc51604b03bc1880458e631b524c603d19a8) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Breaking: built for console 0.8. The manifest's `console` is now `>=0.8.0 <0.9.0`.
  
  - A console of the 0.8 line refuses a plugin built for the 0.7 line, so HR 0.10 stops on it as `failed`. Put this version into the same image as console 0.8.0, and HR runs on with its records as they were; nothing is upgraded, and nothing new is asked of an administrator.
  - A console before 0.8.0 refuses this version: the console and its plugins move in one release.

## 0.10.1

### Patch Changes

- [`7134264`](https://github.com/skillcdn/console-plugins/commit/71342644c0ded578adceb401de1697d295aee615) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The announcement editor takes the editor's newer fixes (prosemirror-view 1.44.4, prosemirror-transform 1.13.0): the selection is no longer set again at the edge of a run of text, which could break off Korean or other composed input and a selection made by touch; a double or a triple click is told by the browser's own count; a click in the margin beside a picture, or on a block wider than the one it is in, puts the cursor where it was made; a selection being dragged no longer jumps when the text changes under it; and pasting HTML whose first element has an unusual name no longer stops the editor. Nothing to do on install.

## 0.10.0

### Minor Changes

- [`47c2188`](https://github.com/skillcdn/console-plugins/commit/47c218826a21fc8493d8f3d0bf4fb14e2d0a73c6) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Built for console 0.7. The manifest's `console` is now `>=0.7.0 <0.8.0`.
  
  - A console of the 0.7 line refuses a plugin built for the 0.6 line, so HR 0.9 stopped on it as `failed`. Install this version before or with the move to console 0.7.0, and HR runs again with its records as they were; nothing is upgraded.
  - A console before 0.7.0 refuses this version: move the console first.
  - Every picture added to an announcement, on the page or by an agent, is kept without what a camera, a phone or an editor wrote beside the image, such as where and when it was taken: console 0.7.0 does it for every file handed to it.

### Patch Changes

- [`b09dcfb`](https://github.com/skillcdn/console-plugins/commit/b09dcfb2aad6b4b94d5e5b984bb61215de88b13f) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Where HR opened the balances to everyone, a colleague who reads someone's balance with `balance --person` now reads the figures alone, and no longer the day that person was hired or the last day HR set for them, which told a leaver's last day before anyone was told of it. The person, whoever stands above them and HR read both as before; no page shows a colleague's balance, so nothing changes on the pages.

- [`a67d291`](https://github.com/skillcdn/console-plugins/commit/a67d291c70007b1a7e5b6da5a42348aff50ee755) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The Setup page now says, beside who sees who is out, that leave is told where anyone may read it, as a messenger's channel, only when everyone sees it.

- [`9ccbe16`](https://github.com/skillcdn/console-plugins/commit/9ccbe16f3c10be35b5ba7e6e7d68b2de3b32ccf8) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Someone named only in an exception of the line now records leave for others only where that exception holds: its kinds, its length, late requests where it says so, and the people of its teams.
  
  Until now they could record any leave for those people. They could also use the request, or its preview, to read things of the person they would not decide, such as their last day, leave already on the same days, or whether leave is kept for them at all. Asked for anything else, they are now refused as anyone who stands in no line is, with nothing said of the person.

- [`237fbe3`](https://github.com/skillcdn/console-plugins/commit/237fbe336c349e1cc7a8478741474e1018d498a3) Thanks [@samo-lucid](https://github.com/samo-lucid)! - HR no longer keeps their own leave. Doing any of the following to one's own record is now refused (`own_record`), and another HR or an administrator of the console does it:
  - giving or taking days of one's own balance with `adjust`;
  - reversing a line of it with `reverse`;
  - writing one's own record with `enroll`, the hire day and the policy among it;
  - writing one's own last day with `offboard`;
  - cancelling one's own approved leave past its kind's rule.
  
  HR's own approved leave is now cancelled by its kind's rule, as anyone's is, and a request's view says so.
  
  An administrator of the console, who answers for everything and may grant HR to anyone, keeps their own as before. So in an organization whose one HR person administers the console, nothing changes.

- [`d39ecf7`](https://github.com/skillcdn/console-plugins/commit/d39ecf73003c22929a8f940882f8624bb7d789b4) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Two requests of leave made at the same moment no longer take the same days, or more days than the balance holds. Each passed its checks before the other was written, so that a person, or their agent, sending many at once could book one day twice or, where a kind is approved as it is written, go below zero. A request is now checked again once written, against the requests written before it, and the later of two that overlap, or that the balance holds only one of, steps back and is refused as it would have been one after the other, leaving no request, no decision and no day taken behind.

- [`a3399e9`](https://github.com/skillcdn/console-plugins/commit/a3399e9deb594a36b453bb6e033414e4d4d7d3b7) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Leave is asked for within bounds that a loop cannot pass:
  - A request starts at most two years (730 days) after today (`too_far_ahead`).
  - One person's leave is asked for at most thirty times within a day, by them or for them, cancelled requests counted (`too_many_requests`). Of several made at once, those past the thirtieth step back.
  
  HR is held to neither. Until now, asking and cancelling again and again, by hand or by an agent, wrote a request and raised a decision each time, until the plugin's records were full and every decider's plate was flooded.

- [`0ee9121`](https://github.com/skillcdn/console-plugins/commit/0ee9121045f0e4ef7d5ff564bf4a120110fe41a4) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A request's view, from the query `request-view` and the `api`, now says whether HR's calendar shows the leave to everyone (`shownToAll`), beside whether it shows the kind (`typeShown`). A plugin that tells colleagues of leave where anyone may read it, as the messenger tells a Slack channel, now tells it only where HR shows leave to everyone, and not where HR keeps it to a team or to HR.

## 0.9.0

### Minor Changes

- [`c261358`](https://github.com/skillcdn/console-plugins/commit/c261358a61b071f1cf3379bf120a1eddfb5aedea) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Breaking: built for console 0.6.6 or later. While HR's board project is archived, the console refuses what HR writes there under its own code, `project.archived`, from 0.6.6 on, and HR reads that code alone: a request or a cancellation is refused with `board_archived` in HR's words, as before, until an administrator restores the project. Console 0.6.5 said the same in other words, which HR no longer reads, so this version is installed on a console of 0.6.6 or later. Install the messenger's next version with it: the messenger reads HR 0.9 from that version on.

### Patch Changes

- [`78050e9`](https://github.com/skillcdn/console-plugins/commit/78050e9d6a0544bf4d6aa62473df3c8d72dca04d) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The announcement editor takes the editor's newer fixes (prosemirror-view 1.44.1, prosemirror-history 1.5.3): in Safari, Enter that confirms Korean or other composed input no longer arrives before the input it confirms; a tap on a touchscreen places the cursor again; a click or a double-click between two paragraphs puts the cursor where it was made, with no invalid selection; the cursor no longer flashes at the start of the text when the editor is clicked into; and undo keeps the selection where it was. Nothing to do on install.

## 0.8.1

### Patch Changes

- [`e809f19`](https://github.com/skillcdn/console-plugins/commit/e809f19de1e693e8e50193160959ef478bbe6dcb) Thanks [@samo-lucid](https://github.com/samo-lucid)! - While HR's board project is archived, which a console allows from 0.6.5, a request for leave, and a cancellation that asks a decision, are refused at once in HR's words and the caller's language, `plugin.hr.board_archived`: the board project is archived, so no decision can be raised there until an administrator restores it. HR tried every decider up the line before, each refused alike, and answered with the console's own words in English. Nothing changes while the project is in use, and on a console before 0.6.5, which archives no project.

- [`7711c1d`](https://github.com/skillcdn/console-plugins/commit/7711c1defd8e60ab284e9d5f407ef0577d1a1cd4) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The announcement editor is built with prosemirror-view 1.44.0, whose fixes are of where the mouse puts the cursor: on Safari, a click in the editor before it has the focus, where its cursor already stands, no longer sends the cursor to the start of the text; a click by the point where a line wraps puts the cursor on the line that was clicked. What is written, saved and read back is the same.

## 0.8.0

### Minor Changes

- [`fabcb0c`](https://github.com/skillcdn/console-plugins/commit/fabcb0cf3f6eb8475e3581bf2453599361faa5f3) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Breaking: built for console 0.6.4 or later. Whoever keeps leave names anyone of the workspace by login. On a console that keeps its people apart (its people visibility is `shared_projects`), a holder of `hr` who is no administrator was shown everyone on the People page but refused, as `no person <login> you may see`, whoever they shared no project with: by `enroll`, `adjust`, `accrue`, `offboard`, `recount`, `request --person`, and the `balance`, `ledger`, `requests` and `preview` of a person, the press on the People page included. Console 0.6.4 resolves such a login among everyone for whoever holds `hr` by a grant to them, to a team they are in or to the members of a private project that lists them, and for an administrator, and HR now asks it to (`arg.person({ anyone: true })`). A member and a manager name whom they may see, as before, and `hr` granted to everyone opens nobody's view. Nothing changes on a console that shows everyone to everyone.

### Patch Changes

- [`b511512`](https://github.com/skillcdn/console-plugins/commit/b51151262209950ef0623ff452dad5ca6291680d) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The announcement editor: Backspace right after `- `, `1. `, `> ` or `## ` has turned a line into a list, a quote or a heading gives back what was typed on the last line too, where it emptied the line. A new announcement's title takes the focus only while the press that opened the editor still counts, so that the frame's policy no longer leaves a refusal in the browser's console when the editor loads slowly.

## 0.7.0

### Minor Changes

- [`00cd1c3`](https://github.com/skillcdn/console-plugins/commit/00cd1c31ec57e5720e91f7cb30ab8acb44d456ec) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Breaking: built for console 0.6.3 or later. A member is shown nobody the console keeps from them. On a console that keeps its people apart (its people visibility is `shared_projects`), `everyone`, on the calendar and for the balances with their history, is now everyone the console shows that member, and the calendar's `team` those of the team it shows them, where both read every member of the workspace before: the calendar no longer needs narrowing to `team` or `hr` on such a console, and one narrowed for that reason may be opened again with `console plugin hr configure --calendar-visibility everyone`. A manager still sees the people below them and HR everyone, and who decides a request is named to whoever the request is for, as before.
  
  What changed in an answer: `balance`, `ledger` and `requests` for a person the console does not show the caller are refused (`not_visible`), and `request-view` answers such a request as if there were none; whoever reads a request only because the balances were opened to everyone reads, of its line, the people the console shows them, and of a balance its person's manager where it shows them the manager. Through the `api`, a `personId` in a call made for a person is one the console shows that person, any other being `unknown_person`. `config` answers `peopleApart`. Nothing changes on a console that shows everyone to everyone.
  
  HR is told whom everyone is where the console keeps its people apart: on the Setup page, in the answers of `setup` and `configure`, and, since an announcement for everyone still reaches every member there, customers and outside participants among them, in the editor and in the answer of a publication.

### Patch Changes

- [`68c2688`](https://github.com/skillcdn/console-plugins/commit/68c2688cc566a2782a9496bede7ca72208ac19ed) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The announcement editor is built with newer versions of its libraries (prosemirror-view 1.43.1, prosemirror-history 1.5.2, prosemirror-inputrules 1.7.0, prosemirror-schema-list 1.6.1). Selecting with the mouse is now the library's own work and not the browser's: seen in Chromium, a double-click selects the word without the space after it, so a link put on it ends at the word. After an undo or a redo the cursor stands by what changed, where an earlier selection came back before. What is written, saved and read back is the same.

## 0.6.0

### Minor Changes

- [`94814e8`](https://github.com/skillcdn/console-plugins/commit/94814e8bc8cb44c2e5c7db7f34b88b2b7b1f0382) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The project made for HR has a mark of its own: the icon pack's `people` on green. The form that enables the plugin begins the project to make with it, beside the icons and the colours to choose from, and `console plugin hr enable --board new` sends it as named. A project that exists, chosen at enabling or made before, keeps its own mark: change it in the project's settings.
  
  The manifest names the mark in `board.defaults`, which a console reads from 0.6.1 and an older one refuses, so this version runs on console 0.6.1 or later, before 0.7.0.

- [`592f8f1`](https://github.com/skillcdn/console-plugins/commit/592f8f1a2d77bea845303eb283236fb5a5ff0032) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Breaking: HR's events name nobody. The console answers the events a plugin emits to whoever holds any role of it, and everyone holds HR's `member`: so a member could read from them that a colleague's leave was asked for, rejected or cancelled and that HR changed their balance, whatever HR's settings say of who sees what. An event carries the id of one record now, or nothing.
  
  - **The events:** `personId` and `by` are gone from every one; `policy-changed`, `type-changed`, `config-changed` and `person-changed` carry nothing. A plugin that hears them reads the rest through HR's calls, under its own roles. The messenger has always read `requestId` alone.
  - **A draft of an announcement is told of to nobody:** no event says one is written, changed or thrown away.
  - **What a person writes stays out of the board project's feed.** A command leaves an event with its arguments, which whoever sees the board project reads: the reason of a request and of a cancellation, HR's notes on a person and on an adjustment, and an announcement's title and text are `[hidden]` in it now.
  - **The calendar** no longer answers `requestId` with an entry, and the records of `types` are read by HR alone (`console plugin hr records types`); everyone reads the kinds offered with `console plugin hr types`.
  - **The People page says who reads a note:** HR alone for the note of a person's record, and the person and whoever may see their balance for an adjustment's.
  
  Events written before this version stay as they were: those a plugin emitted for ninety days, those in the board project's feed for good. The README's "Who reads what" says who reads each part of what HR keeps.

### Patch Changes

- [`9db2c83`](https://github.com/skillcdn/console-plugins/commit/9db2c8385512d03bf4b917acfba08125ba320f01) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The announcement editor's tools wear the console's icons. The bulleted and the numbered list, the quote, the divider, the link, the picture, undo and redo are glyphs of the console's icon pack, drawn and coloured as every icon of the console is, where the editor drew eight of its own in another weight.

- [`bc7eb9b`](https://github.com/skillcdn/console-plugins/commit/bc7eb9bce9820d53682d135ef7b89f6373fcfbab) Thanks [@samo-lucid](https://github.com/samo-lucid)! - HR's setting that shows the kind of leave on the calendar, off unless HR turns it on, reaches whatever tells colleagues of leave. A request's view answers `typeShown`, whether they may read the kind, so that a plugin that tells them, as the messenger tells a Slack channel, says it only where they may. The Setup page says so, under Work and visibility.

## 0.5.1

### Patch Changes

- [`d0101b1`](https://github.com/skillcdn/console-plugins/commit/d0101b1645d4cdd6bcd0a603086c4570e99ebac8) Thanks [@samo-lucid](https://github.com/samo-lucid)! - What a look at every page found, in both languages and at a phone's width: the request form keeps its rows together however tall the kind's rules beside it are, where two days chosen spread them apart; the terms beside the balances set each name over its value, so that a policy's sentence reads in three lines and not eight; a title written in Korean keeps its words whole on a page in English; a day on a line of the history of days is never broken across two lines; on a phone, a holiday's way to remove it stays on its row, its kind under its name; the week of Who is out keeps its last day's border whole at the frame's edge; and the search field of People says what it finds in words that fit a phone.

## 0.5.0

### Minor Changes

- [`008c31b`](https://github.com/skillcdn/console-plugins/commit/008c31bb0bb72960c27b16da9470b7d3ec063c41) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Breaking: built for console 0.6.0 or later, and for no console of the 0.5 line. Console 0.6.0 begins a line of its own and takes no plugin built for the one before, so HR 0.4 is listed as failed on it ("the plugin is built for a console >=0.5.0 <0.6.0"), its pages and commands gone until this version is installed; and a console of the 0.5 line refuses this one alike. Install it in the release that moves the console. Nothing of what HR keeps, does or answers other plugins changed: its records stay at data version 3, and the messenger 0.6 reads it as it read 0.4.

### Patch Changes

- [`a033dc9`](https://github.com/skillcdn/console-plugins/commit/a033dc97d5b54dba94d3e132fc63e61663e19b3f) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A Korean sentence that carries a name writes its particle in the one form the name takes, as the console's own Korean does beside it: "휴가 종류 sick을 저장했습니다", "규정 kr-fiscal-year를 저장했습니다", "메신저를 통해 신청", where both forms stood, "을(를)". A sentence that took a name as its topic says it another way: "김민수가 2026-12-31에 퇴직합니다", "병가에는 사유를 적어야 합니다".

## 0.4.2

### Patch Changes

- [`94d5cac`](https://github.com/skillcdn/console-plugins/commit/94d5cacf92562312493fec19772ee11f7d109538) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Built against console 0.5.3, and it runs on the consoles it ran on before. What 0.5.3 changes is the console's own: a job runs every period it declares, so that the messenger's day's message goes within five minutes of its time where a console before sent it up to six after; and the front page of someone who has arranged nothing shows each widget at the size it starts at, as HR's are declared already (Announcements large, My leave and Who is out medium, Approvals small). HR's editor of announcements takes the latest fixes of the library it is built on.

## 0.4.1

### Patch Changes

- [`9fedf5f`](https://github.com/skillcdn/console-plugins/commit/9fedf5fdecf25526a135a2b0452401d2c73ff366) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Built against console 0.5.2: a page says its height to the console as it is drawn, rounded up, so that its frame is never a pixel shorter than the page. It runs on the consoles it ran on before.

- [`860ea56`](https://github.com/skillcdn/console-plugins/commit/860ea566bbf0ba9fcbed86736640b7fd66d8d9ae) Thanks [@samo-lucid](https://github.com/samo-lucid)! - In Korean, the preset that grants nothing says HR is reminded by a 작업, the word the console calls a task by from 0.5.2.

- [`d3e1130`](https://github.com/skillcdn/console-plugins/commit/d3e1130b1872236af7a0c44ecae8cd6e7b25bd4f) Thanks [@samo-mozzi](https://github.com/samo-mozzi)! - The bar of days draws the days used in the blue a chart's series is drawn in, and the days left in a wash of the same blue, where it took the accent: one blue with the console's progress bars and charts. The days waiting keep the yellow mark.

- [`4ae88cb`](https://github.com/skillcdn/console-plugins/commit/4ae88cb31a84f7133d187633ff9f40ce07535566) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A long title in a list of rows ends in an ellipsis inside its pane. On the Overview, an announcement whose title was longer than the pane ran out of it, took its marks and its date out of sight, and made the page wider than its frame, at a phone's width above all.

- [`833f75c`](https://github.com/skillcdn/console-plugins/commit/833f75cbb5c97c050a430992d425c8a055f4e919) Thanks [@samo-mozzi](https://github.com/samo-mozzi)! - The pages write a day and a moment as the console does, in every language: the month in short and the day, the hour and the minute after a moment's, and the year only where it is not this one, so that a request reads "Nov 26 ~ Nov 27" and a day of next year keeps its year; the front page's announcements no longer write one day with its year and the next without. The cards of the Announcements page, of Approvals and of Setup's leave types and leave policies stand on the page itself, as the console's own lists of cards do, with no pane around them: a section's title stays as a heading over its cards, with its button beside it, and a form that takes the cards' place is a pane. The buttons beside a heading on Setup (add an exception, new type, new policy) and the one that opens the decision on each card of Approvals are quiet ones, which leaves the filled button to a form's own save and to the page's one act. The title of the latest announcement on the front page is the size of a section's title rather than a headline's.

- [`b91af7c`](https://github.com/skillcdn/console-plugins/commit/b91af7c09cb4c746e374b9487991e85aa593adcc) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A kind of leave kept before each kind had its own rule of cancelling (data version 2) is read with the rule the workspace's one setting meant, as the upgrade to data version 3 writes it, and the rule is written with the kind's next change. On a deployment whose upgrade did not run, the kinds' list, the request form and a request's view failed until HR gave every kind all six cancelling arguments by hand. A console from 0.5.0 runs the upgrade, and nothing changes there.

- [`ea97be7`](https://github.com/skillcdn/console-plugins/commit/ea97be7704146ebc50daf265ee007a3966929a74) Thanks [@samo-lucid](https://github.com/samo-lucid)! - On a phone, the search field above Announcements and People keeps its width in the row of filters, which scrolls sideways there as the console's own does. It shrank to an empty box, with no room to see what was typed.

## 0.4.0

### Minor Changes

- [`6ee90cf`](https://github.com/skillcdn/console-plugins/commit/6ee90cfd18c1dfe099e39d074fa4b0389a4fec69) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Breaking: built for console 0.5.0 or later; upgrade the console first. A console before 0.5.0 refused every upgrade a plugin's records needed, so that a deployment which installed 0.3 over 0.2 kept its records at data version 2, each kind of leave without its own rule of cancelling. On 0.5.0 the upgrade to data version 3 runs when the deployment starts, and writes on each kind the rule the configuration held. Read each kind's rule on the Setup page afterwards; `console plugins` names a plugin whose records are still behind its code.

## 0.3.1

### Patch Changes

- [`f6b5dd6`](https://github.com/skillcdn/console-plugins/commit/f6b5dd66bd2dc77ce20e34f5e6e2d476bc7fad9e) Thanks [@samo-mozzi](https://github.com/samo-mozzi)! - The widgets lay themselves out for the room their frame has, whatever size and place the front page gives them: a console that composes the page edge to edge, or a person who arranges it, hands a widget boxes of any shape, which the name of a size did not describe. Every widget is now a lead, a body and a foot, side by side when the box is wide, one under the other when it is square or tall, and the lead alone when it is small. The body keeps the rows it has room for, each whole, and says how many more there are; nothing is cut and nothing scrolls. Who is out shows the week wherever a column a day has room, on a large tile as on a medium one, and the latest announcement keeps its picture beside the others on a wide tile. The size a widget is told no longer changes what it shows.

## 0.3.0

### Minor Changes

- [`5234d53`](https://github.com/skillcdn/console-plugins/commit/5234d533676f481ba89dcb54fd1267d9af2bbc5b) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Breaking: how approved leave is cancelled is each kind's to say, and the configuration's one rule goes, with `configure --cancellation`. A kind has a deadline of the notice's shape: none, some days before, a time the day before, or a time on the first day, in the workspace's zone. By it, the person cancels at once, at once up to some days and by a decision beyond them, by a decision, or not at all, HR alone; after it, through the first day, by a decision or by HR; once the first day has gone by, HR alone cancels, under every rule, since days were used. A decision goes to those the leave's first step asked, or to the person's manager where it was approved as written, and the person's own answer does not allow it. HR sets the rule on the Setup page, under Leave types, in a part of its own after the requests, or with `type <key> --cancel-notice --cancel --cancel-late`, which reads it back with the rest; a new kind, and each kind `setup` writes, is cancelled at once by the deadline its requests keep, or until 23:59 the day before where they keep none, so that no day begun is given back unseen, and by a decision after it. A request still waiting is cancelled at once, and HR cancels anything at once, as before.
  
  The upgrade, to data version 3, writes on every kind what the configuration said, so that nothing changes by it but one thing. `free` is cancelled at once until 23:59 the day before and by HR from the first day, as it was; `hr` by HR alone; `approval` by a decision, except leave whose first day has gone by, which is now HR's to cancel rather than a manager's decision. Read each kind's rule on the Setup page after upgrading, and change what the organization does otherwise: "at once until 09:00 on the day, the manager after that, HR from the next day" is `--cancel-notice sameDay --cancel-notice-time 09:00 --cancel now --cancel-late decision`.
  
  A request as the queries and the api answer it says what cancelling it would come to for its reader, `cancellation`: `now`, `decision` with `cancelDeciders`, whom the decision would ask, or `null` where they may not; `cancellable` stays. My leave says it before the cancellation is confirmed.

- [`a342bfd`](https://github.com/skillcdn/console-plugins/commit/a342bfd6b638adad99573db3b226b9953421c776) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Breaking: a manager's reach is held to what the design says. Under `--late refuse`, a request past the notice is refused to a manager writing for their people too, and HR alone writes it; `manager` leaves it to a manager or HR, as before. A plugin calling for a person stands for them as a member, since the console's `manager` follows the reporting line and is never a plugin's: through a plugin nobody reads or records the leave of the people below them, and `requests --scope team` answers HR the people below them too, `all` being everyone's. The records of the collection `people` are HR's alone through the console's routes, since they hold HR's note; a person reads what is theirs through the queries, as the pages always did. Someone named in an exception stands in the line of the people of its teams alone.
  
  Fixed: a person's own answer allowing the cancellation of their leave keeps the leave, as their own answer to its request sends it back. A configuration brought from 0.1.0 straight to this version keeps its rule of cancelling, which the upgrade lost where an exception had no teams. What a person wrote, a reason or a name, reads in a decision as words on one line, never as a line of the plugin's own, a link or emphasis. A text a spreadsheet would take for a formula is written as text in the export. A manager writing for someone sees their balance in `preview`, and in the refusal of too few days, only where the configuration shows it to them. Leave whose cancellation waits stays on the calendar. A cancellation is written before its days come back, so that two at once never give days back for leave that stands. Cancelling at once up to no days is refused, as carrying over up to none is. The ledger reads a reversal after the line it undoes, each with the balance it left. A refusal past a kind's deadline no longer says that the person could have cancelled leave HR alone cancels. The Korean of the ledger names an accrual without calling it monthly and a payout as owed. `type` reads a kind back with what a request for days gone by meets where it has no notice, and `adjust` answers with the line's id, which `reverse` takes. The descriptions of the commands, the queries and the api say their defaults and what they answer more exactly.

### Patch Changes

- [`4e8b48e`](https://github.com/skillcdn/console-plugins/commit/4e8b48e0e8482d516dd047a2d933d094f4a13490) Thanks [@samo-mozzi](https://github.com/samo-mozzi)! - The calendar sets the month in the wide column with an aside beside it, under the month where the frame is narrow: the kinds of leave as the console's legend of a calendar, a dot of each kind's colour, with how a day is drawn under them, and the month's holidays. The month's name and the way to move it, back, this month and on, stand as the console's calendar has them, and today is marked as it marks it. Each person out on a day is the console's bar of a day in their kind's colour, their face at its start, dashed while the request waits; leave whose cancellation waits is still drawn, since it stands until it is decided.

- [`17bca48`](https://github.com/skillcdn/console-plugins/commit/17bca4833db59127915b76ad3221d295b586a6ad) Thanks [@samo-mozzi](https://github.com/samo-mozzi)! - The pages look like the console's own, and their panes line up. Every pane is titled as the console titles its panes, the annual balance on the overview and each kind on My leave included. The overview sets its panes in rows, each pane beside the one it sits best with and as tall as it, so that the two columns share their edges; HR's counts are said beside the day in the head. Nothing runs across a wide page in one long row any more: requests, on Approvals, My leave and a person's page, are cards side by side, each with where it stands at its top and the way to its decision at its foot; every announcement is a card, the pinned first, and HR's drafts follow in a pane of their own, open; the overview's lists flow into columns, the exceptions of the approval line are cards, a setting's words stand next to its control, and the year's holidays read down as many columns as fit. The form that requests leave keeps a comfortable width, with what the request would come to in a column beside it, parted by a line rather than boxed, and My leave sets the person's requests beside it, exactly as tall as it and scrolling within it when they are many, and their terms in the row of their balances, a card as tall as those. A kind's card carries the kind's colour, a wash over its head, with the figures under its bar as small stats, a dot in the bar's colour before the ones it draws, and the days about to go in a pill; and the ledger reads as a bank statement does: the kind of line is chosen with chips, each day is a heading with its weekday, and under it a row per line, what it was as its title ("Annual leave granted", "Unused annual leave paid out", "Annual leave used") with the detail under it, and at the right the days it moved, signed, with the balance it left beneath, a line given back struck through; a day that hands out a period's days says a new period begins. The query `ledger` answers each line's `after`, the days left after it, for that, a day's lines in the order they happened, a reversal after what it undoes. The Korean words of the ledger and the balances say what happened in everyday terms: a kind's period is written with its years, the figures under the bar are 지급, 사용, 결재 대기 and 소멸, a line is 지급, 분할 지급, 이월, 직접 조정, 사용, 되돌림, 소멸 or 수당 정산, its columns 날짜, 내용, 일수, 사용 기한 and 설명, and the notes the plugin writes on a line (why the days came, went or were paid out) are rewritten the same way; the English is unchanged. A person's page reads their balances, requests and ledger down a wide column, with their terms and HR's forms beside it and the rarer ways folded into one pane. The filters of Announcements and People are the console's row of filters, the words first; an announcement opens in a column that starts where the panes do. A manager is shown by face and name on People; a request's time is written as every other day on the pages is; and a holiday's cell is tinted and its date red, in the console's danger, on the calendar, in every list of holidays and on the week's widget. Every colour is the console's: a kind of leave and an announcement's category take its category colours, as its badges of a category, swatches and calendar bars draw them; a request's state is its badge of a state, the steps of a line its chips, and what is said of days its tones. Nothing the plugin stores changed.

- [`5234d53`](https://github.com/skillcdn/console-plugins/commit/5234d533676f481ba89dcb54fd1267d9af2bbc5b) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The quarters of a day are named one way, on the pages, in decisions and in tasks: in Korean "오전 전반 반반차" to "오후 후반 반반차", beside "오전 반차", where the decisions said "반반차 오전 전반" and the pages "오전 전반"; in English "Early-morning quarter" to "Late-afternoon quarter", where "First quarter" read as a quarter of the morning.

- [`b266982`](https://github.com/skillcdn/console-plugins/commit/b2669824550fad6221a2998727ddd2f0e416ed94) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The request form sets the rules of the kind chosen beside it, under what the request would come to, as a table: whether the kind is paid, what it uses and its smallest part, then a row each for how far ahead it is asked, how it is approved and what a late request meets, and how approved leave is cancelled, step by step from the deadline to the first day, where one sentence ran under the kinds. On My leave, a request's cancellation opens across its whole card, what it would come to above the reason and the buttons, alike on every card, where it stood to one side or the other by the length of its sentence.

- [`5234d53`](https://github.com/skillcdn/console-plugins/commit/5234d533676f481ba89dcb54fd1267d9af2bbc5b) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Another plugin reads a person's requests: the api has `requests`, which answers as the query `requests` does, the caller's own unless a scope or a person is named, each with `cancellable` and `cancellation`. The query `types`, and the api's, answer each kind with `summary`, its rules in a sentence of the caller's language, the sentence `type` reads back to HR. The contract names `reason` (`optional`, `required` or `hidden`), `cancel` and `summary` among what `types` answers.

- [`5234d53`](https://github.com/skillcdn/console-plugins/commit/5234d533676f481ba89dcb54fd1267d9af2bbc5b) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Whoever has no language of their own, someone who never opened the console's pages, reads what the plugin writes to them, a decision or HR's task, in the workspace's language once an administrator set one on the console (`console workspace edit --language ko`), where it was English or the caller's language. Where nobody set one, nothing changes. Setup's General says which language that is, and whether anyone set it. Built for console 0.4.7 or later.

## 0.2.0

### Minor Changes

- [`83f314f`](https://github.com/skillcdn/console-plugins/commit/83f314f329db613ddb08a26cd567df2daf37efda) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Breaking: built for console 0.4.6 or later. The pages Approvals and People and the widget Approvals are a manager's and HR's: the role `manager` follows who reports to whom in the console and is granted by nobody, so that someone who manages nobody no longer sees them. A decision reaches whoever it is for and the managers above them wherever they are, and the pages open a decision at its own address. Nobody is added to the board project any more, to request leave or to approve it: a request raises its decision there whether the requester may see the project or not, and they read that decision as the one who raised it. The queries `requests` and `request-view`, and the call `request-view`, answer a decision's address as `null` where the console does not show the caller the decision, so that a page offers no address that answers not found; the ids stay. The task to mend a line that a request found broken waits in the new collection `chores` until the daily job writes it, since a call for a person writes no task on the board. `setup` says that the workspace keeps UTC only where nobody set its zone. A day the calendar does not have is the console's to refuse. A link in an announcement to the web opens in a new tab, and one to the console goes there, by the console's whole address too.

- [`83f314f`](https://github.com/skillcdn/console-plugins/commit/83f314f329db613ddb08a26cd567df2daf37efda) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Another plugin may call `hr` for a person who acted elsewhere, a messenger say: the call is that person's, in their language and within what both may do, and a request made so names the plugin it came through as `requestedVia`, on the pages, in `requests` and in `request-view`. Leave is never recorded as approved outright through another plugin. A plugin calling as itself holds the roles granted to it and is no person: it reads what those roles read, and requests, cancels and previews nothing.

- [`29a1db6`](https://github.com/skillcdn/console-plugins/commit/29a1db6838ae98bddd55a0ed186e99f5a63afa93) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The setting commands say what they saved. `setup` lists what the preset chose that organizations set differently, the year and its first period, the first year's monthly days, what is left at a period's end, how annual leave is requested and approved, the line and the time zone, for HR to compare with their rule before enrolling anyone; `policy`, `type` and `configure` read the policy, the kind and the line back in sentences, what a late request meets under each way of approving included; `enroll --leave on` says what it wrote, what is available, and where first-year monthly days came from. The skill `hr-administration` asks for the organization's rule first, sets it up in order and compares each answer with it: a rule of the whole organization is the policy's, and an adjustment is one person's.

- [`29a1db6`](https://github.com/skillcdn/console-plugins/commit/29a1db6838ae98bddd55a0ed186e99f5a63afa93) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A person's lines follow a policy that changed: `recount <login>` reverses the lines the policy wrote and no longer owes, or owes otherwise, with the expiries and payouts that closed them, each by a line of its own, and writes what the policy now owes. A line written with `adjust` is undone with `reverse <line> --note <why>`, and the ledger says which lines were reversed. Both are HR's, on a person's page too. Someone enrolled with first-year monthly days the organization does not give is set right with `policy <key> --monthly off`, then `recount <login>`, and `reverse` for each adjustment that offset those days.

- [`83f314f`](https://github.com/skillcdn/console-plugins/commit/83f314f329db613ddb08a26cd567df2daf37efda) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The console's teams. The calendar's `team` is the people of a person's teams, or those who share their manager for someone in no team. An exception of the line may hold for teams, `"teams"` in `configure --rules` and a choice on the Setup page. An announcement may be for teams, `announcement --audience <team key>,...` and a choice in the editor, and only those teams and HR read it, its line in the lists naming them; `--audience everyone` makes it everyone's again. A team is named by its key, as `console teams` lists it, and a team the console removes stays named where it was, holding for nobody, until HR takes it off. The upgrade to `dataVersion` 2 gives what exists no team.

- [`29a1db6`](https://github.com/skillcdn/console-plugins/commit/29a1db6838ae98bddd55a0ed186e99f5a63afa93) Thanks [@samo-lucid](https://github.com/samo-lucid)! - What other plugins hear of `hr` and may call is its contract, written in the README's "The contract" and held to the code by a test: the events, each with its data and the order they come in; an `api` for a plugin with `plugins:hr` (`request-view`, `types`, `balance`, `preview`, `request`, `cancel`), each the command or the query of that name under the caller's roles; and the option keys `approve` and `reject` of every decision. The query `request-view <id>` reads one request in full, for the person, those above them, its line and HR. A cancellation that waits for a decision is the event `leave-cancelling`. A request keeps whom its decision was addressed to where the console sent it on up the line, so that `requests --scope waiting`, Approvals and the overview show it to whoever it waits for: the records move to `dataVersion` 2, and the upgrade writes the field for every request.

### Patch Changes

- [`80de388`](https://github.com/skillcdn/console-plugins/commit/80de388a288ed2b5422c208875c5b3f126b20b64) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A balance adds up when a person's past leave is entered after they were enrolled. An expiry or a payout written before the use counted for the days it said, though those days had already gone: the balance showed them as expired, the ledger listed them, and the year's export gave payroll more paid days than were closed. They now count for what they took, in all three, and the ledger leaves out one that took nothing. `carriedIn` includes what the period before left and still holds, the card on the leave page shows an adjustment, and what a person may take was right before and has not changed.

- [`80de388`](https://github.com/skillcdn/console-plugins/commit/80de388a288ed2b5422c208875c5b3f126b20b64) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The words now say what the rules do. Automatic approval names that `always` takes a late request too, so that a kind whose late requests must reach a person is set to `upTo`; a policy that pays unused days says so in its summary rather than that they lapse. The days and notice times name the workspace's time zone: `config` answers it, Setup shows it, and `setup` says when the workspace keeps UTC. A day the calendar does not have, February 30, is refused by `request` and `preview`.

## 0.1.0

### Minor Changes

- [`8d4fd89`](https://github.com/skillcdn/console-plugins/commit/8d4fd89eb8706cd759213d548d95aa4f9b044d7d) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Announcements, in the first version of HR: what HR tells everyone, written with a toolbar (headings, bold, italic, underline, strikethrough, highlight, lists, quotes, dividers, links) and with pictures, as a draft of the writer's own until it is published, by category, pinned for as long as HR says, on a page of their own, a widget in four sizes and the overview. An agent does all of it through the commands, as the person it works for may. The plugin asks for the capability `files`, for the pictures.

- [`c5c20a5`](https://github.com/skillcdn/console-plugins/commit/c5c20a551b7b19958dce0ae853fe0b82e0b9db32) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The first version of HR, with leave, built for console 0.4.4 or later: requests from an agent or the page; approval by a person's manager in the console or an administrator, anyone above them holding the same authority, with further steps and exceptions by kind, length and lateness that ask the next manager up, an administrator, HR or people named; leave recorded by a manager for their people; per kind, the notice it asks, what becomes of a late request, approval as written and the part of a day it is taken in; balances from a policy (presets for Korea by hire date and by fiscal year, two US shapes, a flat number of days, or by hand) over a ledger of every change; holidays from built-in calendars for Korea and the US; a daily job that writes what is due and leaves HR tasks; what the console tells of people leaving or coming back; seven pages, four widgets and three skills, and everything said in the language of whoever reads it. Attendance and the people's records come later in the same plugin.
