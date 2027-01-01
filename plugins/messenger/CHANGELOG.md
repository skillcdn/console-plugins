# @skillcdn/console-plugin-messenger

## 0.20.1

### Patch Changes

- [`4fc94b6`](https://github.com/skillcdn/console-plugins/commit/4fc94b6665e965ffeef4b5aeafeb81966a5154f7) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Where Discord or HR's api is not turned on for the messenger, the Connection page and `discord-status` name what an administrator turns on as the console's settings page does, "Requests to discord.com" and "Plugin hr", with the code a command takes beside it.
  The guide to setting Discord up says that each workspace has a Discord application of its own.

## 0.20.0

### Minor Changes

- [`0a55771`](https://github.com/skillcdn/console-plugins/commit/0a55771f1bb78abd2419ed7c73c2ae76ae2169c2) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Slack's commands and queries have new names: whoever typed or scripted the old ones uses the new ones from this release.
  Nothing is upgraded and nothing new is asked of an administrator.
  The plugin's pages and its own skills already use the new names, and an old name is refused as one the plugin does not have.
  
  Breaking: the commands and queries that are Slack's alone carry its name.
  
  - the command `connect` is `slack-connect`
  - the command `install` is `slack-install`
  - the command `disconnect` is `slack-disconnect`
  - the command `workspace` is `slack-workspace`
  - the command `match` is `slack-match`
  - the command `test` is `slack-test`
  - the query `status` is `slack-status`
  - the query `people` is `slack-people`
  
  Their arguments, their answers and who may run them are as they were.
  What serves every messenger keeps its name: `route`, `unroute`, `routes`, `channels`, `notify`, `notices`, `project-notices` and `activity`.
  This is the last change of its kind made without an announcement: from this release on what the plugin keeps goes as [what a release of a plugin keeps](https://github.com/skillcdn/console-plugins/blob/main/docs/stability.md) says, announced a line of the console ahead.
  
  Why: each messenger's commands now carry its name, as Discord's already did, so that `connect` no longer leaves open which messenger is connected.

### Patch Changes

- [`9691358`](https://github.com/skillcdn/console-plugins/commit/9691358a43e238236d2ea60c566785c1805780be) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The package carries its `CHANGELOG.md`, so that a deployment reads what a release asks of it, and what it says first, from the package it installed.

- [`040b30a`](https://github.com/skillcdn/console-plugins/commit/040b30a41bf4fc65c1f8c0731ecd27c24fbc4cd0) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Deprecated: the collections `silences` and `limits` go with the release for console 0.10.
  Nothing has read or written them since 0.19.0, when the console began to say itself that an agent account is not heard from or at its usage limit; they stay declared until then so that what an earlier version left in them is forgotten, a day after its last change.
  Nothing takes their place, and nobody has anything to do.

- [`4cb025e`](https://github.com/skillcdn/console-plugins/commit/4cb025edceef97254d4c07c9177c732075ac5731) Thanks [@samo-lucid](https://github.com/samo-lucid)! - What 0.19.0 left of a member who was erased is removed too, and nothing of it waits on Discord.
  
  - **More is removed.** Besides their accounts and what they chose: the messages that asked them a decision, in Slack and at Discord, what a Discord channel was told about their account, a bot's proof still open, its message taken down, and their Slack account among the members of every leave conversation kept, their own and those they were asked in. 0.19.0 left these until they aged out, up to 400 days.
  - **Discord no longer decides it.** 0.19.0 took the roles at Discord first, so a Discord that did not answer kept everything of the member, for good after five tries. Now everything else goes first. Where Discord does not answer, only the roles to take back are kept, under no name, and the console tries again; where Discord refuses a role, it is tried again every hour for a month, each try a line in the log. The roles of a link dropped before, as the member left, are asked of once more: such a link is put away whatever Discord answered then.
  - **Every hour, whoever the console no longer has is forgotten**, for an erasure whose event failed or never came: only on the console's own answer that no such member is there, and one whom Discord does not answer for keeps nobody after them waiting. Of a member erased while 0.19.0 was on, the messages that asked them a decision go this way; their Slack account in a leave conversation's members ages out with the conversation, 400 days after its last change.
  
  What stays is the member's id where the console itself names someone who was there by it, and what was written in Slack and at Discord.
  
  What the console tells a member of its own accord is no longer dropped without a word.
  
  - **A notice is sent on by its name.** 0.19.0 refused the whole of a notice where one word of it ran too long, or its sentence or the word of its way was left out: nobody was told. Now what is too long is cut and what is left out is none; a plugin's notice with a name too long is cut the same way.
  - **Notes that wait on the skills are said once.** The message read "Notes wait on the skills you keep: Notes on the skills". It now says the first alone, and the way to them is named as the console names their page, "Skill notes".
  - **Activity says where nothing could be said.** Where the console told someone of an event that carries no notice, no name or no project's name, the line reads skipped, "The console told someone of it, and it says nothing the messenger can send on."
  
  A later HR is read too. 0.19.0 read HR 0.12 alone and left every other version alone, so the next minor of HR would have turned leave off in the messenger until the messenger was released again. It now reads HR from 0.12.0 on, since HR's contract only grows while both are built for the same line of the console.
  
  Nothing is upgraded and nothing new is asked of an administrator.

- [`562d00d`](https://github.com/skillcdn/console-plugins/commit/562d00d30dd4784a2e2178459b399a3cbee27f43) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A leave message names nobody by a word meant for programs.
  Where HR answers a member the console erased, the message read "removed member" whatever its language; it now says "a removed member", in Korean where the message is, and a step such a member decided says what was decided and no name.
  
  The People page fits a phone: each person stands beside their Slack account or the word for why they have none, and what that word means, and what mends it, is said once over the list instead of in every row, where it pushed the account out of sight.
  The Connection page says in words from which HR on the messenger reads it.

- [`6a76c40`](https://github.com/skillcdn/console-plugins/commit/6a76c407a673f8b788f7fe5255b15ffb1c92dff2) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The plugin is in beta, as the console it runs on is: from this release it keeps what you build on.
  
  - **What is kept**: its commands and queries with their arguments, their answers and the codes they are refused with; its contract for other plugins; the roles, settings, capabilities, endpoints, pages, widgets and skills by name; and what it holds, through every later release.
  - **How something goes**: a release announces it behind `Deprecated:`, both ways work for the rest of that line of the console, and the release for the console's next line takes it away behind `Breaking:`. Only the mend of a security fault, behind `Security:`, and what a service forces, behind `Forced:`, come sooner.
  - **What a version says**: a patch mends and adds, and is taken without reading further; a minor says first what whoever installs does first.
  - **What still changes with any release**: the words and the look of the pages and the messages, and the numbers that are tuned.
  
  [What a release of a plugin keeps](https://github.com/skillcdn/console-plugins/blob/main/docs/stability.md) is the whole of it.

## 0.19.0

### Minor Changes

- [`2882ac3`](https://github.com/skillcdn/console-plugins/commit/2882ac3302471f8585b4bb85c18aef7266ead63f) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Breaking: built for console 0.9.0 or later. The manifest's `console` is now `>=0.9.0 <0.10.0`.
  
  - A console of the 0.9 line refuses a plugin built for the 0.8 line, so the messenger 0.18 stops on it as `failed`. Put this version into the same image as console 0.9.0, with HR 0.12.0, the HR it reads; nothing is upgraded, and nothing new is asked of an administrator.
  - A console before 0.9.0 refuses this version: the console and its plugins move in one release.
  - What the console itself finds broken, about to end or mended is sent on in the console's own words, with the way to the page where it is seen to: an agent account not heard from or at its usage limit, a sign-in or a token that ends, a directory not read, a plugin that does not work, a bound that is near. So is an agent account that was stopped, runs again or goes on with work that was cut, and, new, one that needs a hand to move or moved. The console waits it out, so the messenger's own half hour is gone, and one happening is one message.
  - Administrators are told who came in, a kind of its own (`joined`) that each may turn off, as are a project one was put in (`added`) and notes that wait on the skills one keeps (`skills`). Whoever turned `workspace` off keeps it off: it is now how the whole workspace stands, not the check of who is in alone.
  - When an administrator erases a member for good, what the messenger keeps of them is removed, and the roles they were given at Discord are taken.

### Patch Changes

- [`afafded`](https://github.com/skillcdn/console-plugins/commit/afafdede87d1f9320de8b21421a3bbc482759308) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A Discord server has `/time-off` (`/휴가`) only while HR has a kind of leave to ask for.
  
  With HR on and no leave set up yet, the command stood in every accepted server's list, before everyone in it, and could only refuse whoever typed it. It now comes within the hour of HR's first enabled kind, and goes within the hour where there is none: a server that has it today with no leave behind it loses it within the hour of the upgrade. Slack's shortcut is as before.
  
  Everyone in a server sees the command in its list, though it answers a linked person alone. To show it to some roles only, whoever keeps the server sets that in the server's settings, under Integrations.

## 0.18.0

### Minor Changes

- [`a41dac5`](https://github.com/skillcdn/console-plugins/commit/a41dac5a39802e4e951745a3379496a6f2e722f7) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Approved leave can be told in a Discord channel, and whoever asked for leave is told at Discord what became of it.
  
  - **Channels.** The Routes page lists the channels of each accepted Discord server beside Slack's, and `route <channel id>` takes one, the agents' channel aside. The line says who is out and when and mentions the person, by the same rules as in Slack, and is struck through once the leave is cancelled. It is told only of someone who linked their account and is in that server.
  - **A channel everyone reads is asked about.** A Discord server may hold people the console does not know, so a channel that everyone in it reads is refused until whoever adds the route says that they may read who is on leave (a box on the page, `--open` on the command). A channel opened to everyone later is told nothing until then, and Activity says so.
  - **What became of a request.** A member told at Discord hears that their leave was approved, rejected with its note, sent back or cancelled, and that a step of it was approved, with who decided, and nothing of what they did themselves, which it knows of a cancellation from HR 0.11.4. It follows their choice for answers to what they asked, at once or in the day's message. In Slack the request's thread says it, as before.
  
  The bot must see a channel and may write in it: allow it to at Discord where a channel is missing from the list. Nothing is told anywhere until a route is added.

- [`22c1a83`](https://github.com/skillcdn/console-plugins/commit/22c1a831ed3e786a0a0f0dcc721a8f1e9087eed2) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Leave can be requested and cancelled from Discord. Where HR is on, each accepted server has a second command beside `/link`: `/time-off`, `/휴가` for whoever uses Discord in Korean.
  
  - **What it answers, to whoever typed it alone.** What they have left, their upcoming leave with a button that cancels each, and a button for each kind of leave. A kind opens its form: the days, a part of a day and a reason, as HR takes them for that kind. Discord's forms have no calendar, so a day is written, such as `2026-12-28`.
  - **By HR's rules, as from Slack.** It is made for the person whose linked account typed it. What HR refuses is said with what they wrote and a button that opens the form again. The request is decided, told and shown on HR's page as any other.
  - **Named where people look.** My Discord account says the command to whoever is linked, and so does the answer to `/link`.
  
  Nothing to do after installing: an accepted server gets the command within the hour, and loses it while HR is off.

- [`747f8e7`](https://github.com/skillcdn/console-plugins/commit/747f8e778fde57e94a88cf1184a29018dc1a4d68) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A direct message at Discord mentions whom its words name, as in Slack: its reader, and whoever is in a server the reader is in too, an agent account by its bot. That is whomever a comment or a verdict calls with `@`, the reviewer and the workers a change names, and, in the day's message, who did each thing.
  
  - **By name, still.** Everyone in the first line, which a phone's notification shows and where a mention would be a number; and whoever has linked no account, or is in no server of the reader's, whom Discord's app may not know. A server counts once it names a role for linked people or for agent accounts.
  - **Nobody is rung.** The message is its reader's alone. Its reader does see which account at Discord is that person's, which My Discord account now says before anyone links.

- [`360d5b8`](https://github.com/skillcdn/console-plugins/commit/360d5b86744bd03f8b9d8f4c5e9ad8b8bd7ac342) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A direct message in Slack mentions everyone it names who has an account in its workspace, not only whoever did what it tells: the reviewer and the workers a change names, and whomever a comment or a verdict calls with `@`. A name in code or inside a link stays as it was written, and nobody but the message's reader is told by it.

### Patch Changes

- [`5ea954c`](https://github.com/skillcdn/console-plugins/commit/5ea954cb3398a97065340909543c37a58b19c035) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A phone's notification of a direct message at Discord says what the message is about. It showed the app's name and nothing under it.
  
  What happened, who did it and the thing's name are now the message's own text, in plain words a notification can show; the rest stands in a card under it, pictures in their place, and "Open on the console" is a button. A decision that waits has a blue edge until it is answered. Messages sent before keep the look they were sent in, and are still drawn again with their answer.

## 0.17.0

### Minor Changes

- [`73f690f`](https://github.com/skillcdn/console-plugins/commit/73f690f707d1e519397813e6475202aef8596a70) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The console's administrators are warned on their front page when a connection to Slack or Discord broke, and told of it once by the bell.
  
  - **What counts.** A Slack workspace whose bot token is missing or refused, or that removed the app; the Discord application whose bot token is missing or refused; an accepted Discord server the bot was put out of. A call that is to wait, one that was not answered, and a role or a command gone wrong are none: they stay on the Connection page.
  - **Where it leads.** Each opens the Connection page on that connection, which now says over everything else what broke, since when, and the way back: install again, accept, paste the token, add the bot. It says no more that setting up is done while one is broken. `status` and `discord-status` list the same under `broken`.
  - **When it ends.** Once the connection works again, or once whoever keeps the messenger gives it up with `disconnect --workspace <id>` or `discord-server <id> --leave`. Broken again, it is said again, to whoever closed the last one too.
  
  `status` no longer says that a workspace took the app away as the app's own `problem`: it is under `broken`, by workspace.

- [`b082eeb`](https://github.com/skillcdn/console-plugins/commit/b082eeb0e2c0977cdab1ec91f83c695bc6041dc1) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Whoever has not linked an account at Discord is asked to on the console's front page, and whoever keeps the messenger sees who is left. Built for console 0.8.2 or later: a console before it refuses this version.
  
  - **Asked on the front page.** Where Discord is set up, a person who has not linked is shown "Link your Discord account" over their front page and told of it once, by the bell and, where they read Slack, there too; it carries Discord's symbol, leads to My Discord account, and is gone once they link or close it. An agent account is asked to link its bot where a server has a place for one, a role for agent accounts or the agents' channel, and `discord-bot` alone says what it is to do next. Nobody is asked while nothing can be linked, and a console that does not use Discord shows nothing.
  - **Who is left.** `discord-people` and the People page list who is asked to link and has not (`unlinked`), people before agent accounts, beside who is linked.
  - **A way into the server.** `discord-server <server id> --invite <https://discord.gg/code>` names the invite a member who is not in the server joins it by, on the Connection page too; My Discord account shows it before they link and while their role waits. Discord is asked of it first: one into another server, one that expires and one it does not know are refused.
  - **The tab follows the capability.** My Discord account is a tab only while `outbound:discord.com` is on.
  
  The records move to data version 6: each Discord server keeps its invite, none until one is named. The console runs the upgrade as it installs the version, and nothing is asked of an administrator.

- [`1e9d9dc`](https://github.com/skillcdn/console-plugins/commit/1e9d9dc29ed9681cf884acb1958f751477b2c20a) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The Connection page and `discord-status` say where the workspace sends its agent accounts at Discord. The server the workspace names in the console's settings, under Services, is marked "The agents' server"; where it names none, the line gives the accepted server's id to write there, and where it names a server that is not accepted here, the page warns, since the bots would stand where nobody is linked. `discord-status` answers it as `agentsServer`, and each server as `ofWorkspace`.

- [`0d589dc`](https://github.com/skillcdn/console-plugins/commit/0d589dc2bbb15b6746e93b8e1badf6be3e567bd9) Thanks [@samo-lucid](https://github.com/samo-lucid)! - What a console from 0.8.2 tells a member of under its three other kinds reaches Slack too.
  
  - `mentioned`: a comment, or the words of a verdict, that names someone with `@`. A console 0.8.2 tells whoever is named under this kind before `commented`, and messenger 0.16 sent nothing of it, so that a comment on one's own task that named one stopped reaching Slack.
  - `plugin`: what a plugin has to say to a member on the console's front page, by its name, with the link to where it is seen to.
  - `workspace`, for an administrator: the organization at GitHub or the Google Workspace directory is not read or not connected, so that who is in is not checked, or it is read again.
  
  Each is sent on unless a member keeps it out, on My messenger notifications or with `notify --off <kind>`; the page shows `workspace` to an administrator alone.
  A kind a later console tells under is no longer dropped where the event says what happened whoever reads it: a task changed, moved, commented or put away is sent on as that.
  No setting, capability or record changes, and a console before 0.8.2 tells under none of the three.

- [`630856a`](https://github.com/skillcdn/console-plugins/commit/630856a93d7dff22ef1627c6ee9c158ea6f79e44) Thanks [@samo-lucid](https://github.com/samo-lucid)! - What the console tells a member reaches them at Discord too: in a direct message from the organization's bot, a decision answered with its buttons.
  
  - **In one messenger, never in both.** A member is told in the one they have an account in, in Slack where they have both, as until now. My messenger notifications, which was My Slack notifications, asks whoever has both which of the two it is, and `notify --to slack|discord` says the same. Where Discord takes no message for someone, Slack tells them after all.
  - **The same message.** What happened, the task's or the decision's link, a comment's words and the pictures, at once or in the day's message, in the reader's language. A decision is asked with a button for each option and one for an answer in their own words, and is drawn again with the answer wherever it was given. HR's decisions are asked so too of whoever is told at Discord.
  - **From the first day.** Someone who linked an account at Discord and has none in Slack is told there once this version is installed, where the bot's token is taken, Discord has the endpoint's address and a server is accepted. Nobody with an account in Slack is moved.
  - **What stays Slack's.** The routes to a channel, and requesting leave.
  
  `outbound:discord.com` now also lets the pictures of a decision, a comment, a verdict and a run's closing words go to Discord with the message; `outbound:files.slack.com` stays what lets them go to Slack. `notices` answers `to`, `discord` and `discordOn` beside `accounts`. A new collection, `discord-asked`, keeps where a decision was asked until it is answered; the records' version stays 6.

### Patch Changes

- [`2f26dfe`](https://github.com/skillcdn/console-plugins/commit/2f26dfead2663f2935ddf01bc6aee9f54e3dcd40) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The message a bot at Discord marks to prove whose it is shows the account's name as words: a name that holds a link, a mention or a mark of Discord's is drawn as it is written.

- [`cdabd6f`](https://github.com/skillcdn/console-plugins/commit/cdabd6f559e3f500357c5a8496b4c6c0ca36f39e) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The Connection page says which of its parts are Slack's, now that Discord is set up on it too: "Connecting Slack", "Slack workspaces", "The Slack app" and "Try it in Slack", and the line under its title names both messengers.

- [`1cf3795`](https://github.com/skillcdn/console-plugins/commit/1cf3795ccd6d9cbb20b873840f5e24fcf03ed31c) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The Activity page says how many deciders of a leave request were not asked in Slack. A step is asked of those in the request's conversation and of ten more by direct message; whoever it asks beyond them was passed over without a word anywhere, though the console asks them all the same. The delivery's line now says so: "3 more who decide were not asked in Slack: the console asks them."

- [`2a874f0`](https://github.com/skillcdn/console-plugins/commit/2a874f03c3bc1a12e329a43acc8787d3db9e45a5) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A Discord server that is new is set up without getting stuck at its roles.
  
  - A role made at Discord, which starts as a copy of everyone's and so may mention everyone, is taken by `discord-server --member-role` and `--agent-role` where everyone in the server may do so too. It was refused as one that manages the server (`role_manages`). A role that manages anything is refused as before.
  - Where a server has no role that can be named, the Connection page says to make one at Discord, and how, instead of showing two empty choices.

- [`32f9d76`](https://github.com/skillcdn/console-plugins/commit/32f9d760c67a4a853e3b92708ed612bacef7ea0a) Thanks [@samo-lucid](https://github.com/samo-lucid)! - `discord-server` and `discord-choices` take the server's id in place, as the skill `discord`, the design and the words of `discord-status` write it: `console plugin messenger discord-server <server id> --accept`.
  0.16 took it by `--server` alone and refused the line as written (`plugin.invalid_args`, "one word too many"), so an agent that followed the skill was stopped once at accepting a server and once at naming its roles.
  `--server <server id>` is taken still.

- [`d07e265`](https://github.com/skillcdn/console-plugins/commit/d07e2657d76fd0eb8cd7f767822ce40089efc4fc) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The press that opens a folded part of the Connection page, "Show the setup again" of Discord and the edit of a Slack app's details, shows the hand a button shows under the pointer.
  It read as plain words there, since it is drawn as a button without being one.

- [`afb623d`](https://github.com/skillcdn/console-plugins/commit/afb623d9823c57bf23398df161c34097fa589894) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A picture of a run is asked of the console only where the run's closing words place it, as an image or a link, by the console's own rule. Before, one the words only named, in a code span say, was asked for and refused each time, to no effect but a call. What reaches Slack is the same.

- [`d960704`](https://github.com/skillcdn/console-plugins/commit/d960704a45d66e83d0f17a88653b77ee7f4ecfd8) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Each Slack workspace is asked every hour whether it still has the app, also while the app's configuration token cannot be renewed. Before, the hour stopped there, and a workspace that had taken the app away stood as connected, with nothing reaching it, until an administrator pasted a new token.

## 0.16.0

### Minor Changes

- [`c40545d`](https://github.com/skillcdn/console-plugins/commit/c40545db5ce3edab2283f262004c5701b7955f5e) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Breaking: built for console 0.8.1 or later, which the manifest's `console` now says (`>=0.8.1 <0.9.0`).
  
  - A bot token kept from before it was kept per workspace is found by the code a console of 0.8.1 refuses a call with where its secret holds no value (`plugin.secret_unset`), and moved under its workspace as before. A console of 0.8.0 said the same in words, which this version no longer reads: install it on a console of 0.8.1.
  - An agent account's face on the plugin's pages is the soft square the console's own pages show, where it was round.
  
  Nothing to change on installing it, on a console of 0.8.1.

- [`c0ded76`](https://github.com/skillcdn/console-plugins/commit/c0ded76511985b3941328d69ac9ddcaee04ce53b) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Discord, beside Slack: the messenger links each member to their account at Discord and each agent account to its bot, tells the console whose each account is, and gives each the role its server names. What the messenger sends, a member's notices, decisions and leave, still goes to Slack alone.
  
  - Off until an administrator turns on the new optional capability `outbound:discord.com`; with it off nothing of Discord is asked, and only a new page, My Discord account, says that Discord is not set up.
  - The organization makes one application at Discord's developer portal, with a bot that is not public, and an administrator pastes two secrets, `discordBotToken` and `discordClientSecret`. `discord-connect` reads the rest by the bot's token, and `discord-status` says what is left, a step at a time, with the two addresses to paste at Discord's page.
  - A server the bot is added to waits until an administrator of the console accepts it (`discord-server <id> --accept`), as a Slack workspace does. Whoever holds `messenger` then chooses, from the server's own roles and channels listed by name (the Connection page, or `discord-choices`), the role a linked person is given and the one an agent account's bot is (`--member-role`, `--agent-role`; a role that manages anything, or that stands above the bot's, is refused), the channel a bot proves itself in (`--entrance`), and makes the channel the agent accounts alone see (`--agents-channel`). `--disconnect` lets a server wait again, and `--leave` takes the bot out of it.
  - A person links on My Discord account or with `discord-link`, by signing in at Discord from the console; an agent account links its bot with `discord-bot`, by the bot's own mark on a message. Nobody is linked by a name or an address, and nobody links another. `discord-unlink` drops a link, `discord-account` says one's own, `discord-people` lists who is linked, and `/link` in a server says where to link and gives the role. A role someone held before linking is theirs, and is never taken back.
  - With `people:accounts` on, each link is said to the console under every accepted server, so that an agent account's wake from Discord says which member wrote: write the accepted server's id as the workspace's Discord server id in the console's settings.
  
  To use it, the deployment lets the console reach `discord.com`, and Discord reaches the console at its public https address. The steps are in the package's `docs/discord.md`, "Setting Discord up", and the skills `discord` and `my-discord`. Not seen at a real Discord server yet: that page lists what is left to see. No record of Slack's changes shape.

- [`60e0de4`](https://github.com/skillcdn/console-plugins/commit/60e0de4720c8e189943c8419fcc6c1e204b66ce4) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A message about a comment, a verdict given with words or a run that ended with closing words shows the pictures that came with those words, where it only named them (`[Picture: name]`).
  
  - Where an administrator turned on `outbound:files.slack.com` and the workspace's installation gives `files:write`, as for a decision's pictures, each picture is in the message itself: in place of the line of the words that is that picture alone, else under the words. Ten at most are shown.
  - A comment's pictures are those among its files, and a verdict's words are a comment; a run's are the files it handed in that its closing words place. Each is sent as the preview the console draws, a PNG or a JPEG of 1600 pixels on its longer side at most: a GIF, a WebP and any other the console draws no preview of stay named, and nothing of them is sent.
  - Where Slack will not show them in the message, the message goes as before and the pictures follow it, as a decision's do.
  - A task's description and the day's message name their pictures as before.
  - Fixed: a picture of a decision whose line was where a long body is cut was shown nowhere. It is shown under the body.
  
  To get them, turn on `outbound:files.slack.com`, let the deployment reach `files.slack.com`, and install the app again in each workspace whose row on the Connection page asks for it (`files:write`). An install that shows a decision's pictures has all three already and has nothing to change. With the capability off every message reads as before, and no record changes shape.

### Patch Changes

- [`4025329`](https://github.com/skillcdn/console-plugins/commit/4025329f9e381ea96e5e28d412801ccf7355e499) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A picture whose file's name holds a space is read as a picture in a message, where its line was said as the text written.
  
  - The console's page places a pasted picture after what is written as `![](name)`, and in angle brackets where the name holds a space, a parenthesis, `&`, `<`, `>` or a backslash: `![](<my shot.png>)`. A message read only the first form, and said the second as it was written.
  - Now both read alike, in a decision's body and in the words of a comment, a verdict or a run: the picture is shown in place of its line where pictures are shown, and said by its name otherwise. A name that holds `#` or `?` is matched to its file too.
  
  Nothing to change on installing it.

- [`a7baa38`](https://github.com/skillcdn/console-plugins/commit/a7baa3808a3bab9d0161d7958f1e87bb71822c1e) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The message `test` sends says that it is a test, where it said the messenger was connected, and the skill says when to send one: when a workspace is first connected or when a person asks. A check after the console or a plugin was updated is `status` and `activity`, which send nothing, so that an update no longer tells people in Slack that the messenger is connected.

- [`37cd790`](https://github.com/skillcdn/console-plugins/commit/37cd79043af0f4f85329961b0f91f9accf2c688c) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The license texts and notices of the code the bundles hold now stand in `dist/THIRD-PARTY-NOTICES.txt` of the package, beside the bundles, where they stood in `THIRD-PARTY-NOTICES.txt` at its root. The plugin's build writes the file, with `writeNotices` of console 0.8.1, as a plugin begun from the console's template does; it names the same packages, each with its license text and its notice, the console's among them. Nothing changes in what the plugin does or in the consoles it runs on, and there is nothing to change on installing it.

## 0.15.1

### Patch Changes

- [`cf611aa`](https://github.com/skillcdn/console-plugins/commit/cf611aaa7a80971b4a8fa3ec757d6d625f12f234) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A step of a leave request is asked once in the request's thread where asking one of its deciders directly was put off. Before, where Slack asked to wait on a direct message to a decider outside the conversation, or the console ended the call, the next try asked the step in the thread again, with a second set of buttons, and asked again directly those the first try had reached. The step is now kept once it is asked in the thread, and each direct message as it is sent, so the next try asks only those the first did not reach. Nothing to change on installing it.

- [`c6f32c9`](https://github.com/skillcdn/console-plugins/commit/c6f32c95d9c12a5f4b9a623a9479e436961913fa) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The package now carries `THIRD-PARTY-NOTICES.txt`: the name, the version, the license and the license and notice texts of every package its bundles hold code of, the console's among them, which is under the Apache License 2.0 from 0.8.0 and asks that its license and its notice go with every copy. Versions before this one bundled that code and shipped neither. Nothing changes in what the plugin does, and there is nothing to change on installing it.

- [`208f75b`](https://github.com/skillcdn/console-plugins/commit/208f75b12c0e88da8f42dda4bc7fcd2a6cfaeac5) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A `connect` that succeeds takes what the app said went wrong last off the Connection page and out of `status`. Before, an app already made kept the word until the next hourly run or the next installation: it went on saying that its configuration token had expired and could not be renewed, though `connect` had just written its manifest with the token pasted since. A `connect` Slack refuses leaves the word as it is. Nothing to change on installing it.

- [`eb049dd`](https://github.com/skillcdn/console-plugins/commit/eb049dd5d48b45b0f3ca0537f0dde414602743ce) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A decision's message in Slack is drawn again with its answer at the console's next try, where Slack asked to wait or the console ended the call the first time. Before, the messenger forgot the message after any failure, so one rate limit or timeout left it with its buttons for good, and only a press on one drew it. A message Slack refuses to change, deleted say, is still left as it is and forgotten. Such a try now shows as failed on the Activity page, with the wait or the console's code, until the next one. Nothing to change on installing it.

- [`5127632`](https://github.com/skillcdn/console-plugins/commit/5127632e26a224597980f652937678ea3571c14a) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The diff of a description that changed keeps the end of its block of code in Slack however many `&`, `<` and `>` its lines hold. Before, a diff full of them ran past what a block holds once escaped, and was cut in the middle: the block had no end, and an escaped character could be cut in two. Such a diff now shows the whole lines that fit, and counts the others under it as it does past eight lines. Nothing to change on installing it.

- [`e8ad861`](https://github.com/skillcdn/console-plugins/commit/e8ad861efd0d55ae9c8d29de557846d89981f223) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The messenger reads HR 0.11 alone, where it read every HR from 0.2: the Connection page and `status` now say `>=0.11.0 <0.12.0`. An HR before 0.11 is built for a console before 0.8, which refuses this messenger, so none could run beside it. Nothing changes in what the plugin does with HR 0.11, and there is nothing to change on installing it.

- [`a20d372`](https://github.com/skillcdn/console-plugins/commit/a20d3729de2ab64667bcd2a89502e825d206c0c7) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A decision's message in Slack says the answer in its words once the decision is answered: "Lee Jihye 님의 답: Ship it", "Your answer: Wait a week". Since 0.14.0 the message drawn when the console told of the answer said the option's number in their place ("Lee Jihye 님의 답: 1"), for an answer given on the console or by another decider, and a moment after a press in Slack had drawn it rightly. An answer in someone's own words is said in those words. Messages drawn before this version stay as they are. Nothing to change on installing it.

- [`a6feccc`](https://github.com/skillcdn/console-plugins/commit/a6feccce28f1f081666683231523250a762df24c) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A call to Slack that the console ended before Slack answered is no longer said to be Slack's refusal, or an expired token. Console 0.8 gives a call ten seconds in all, so such an end is likelier than it was.
  
  - Before, an hourly renewal that ended so left "The app configuration token has expired and could not be renewed" on the Connection page, asking an administrator to paste a token that was still good. The manifest's writing left "Slack said unknown_error", a workspace's check "Slack said plugin.timeout", and the matching the console's own words.
  - Now each is logged with the console's code (`plugin.timeout`, `plugin.rate_limited`, `plugin.failed`) and done again at the job's next run, and the page says only what Slack refused. Slack asking the renewal to wait says nothing of the token either.
  - The word that the token has expired is taken back once the token is renewed: a note an earlier version left there goes with the next hourly run that renews it.
  
  Nothing to change on installing it.

- [`6bfaf02`](https://github.com/skillcdn/console-plugins/commit/6bfaf029f9711cbd7b10db05976177f5de2097e7) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The description of the messenger's skills, in the `SKILLCDN.md` the package ships, is shorter: SkillCDN 0.8 shows a client 240 characters of it, and it ran to 284. It says what it said. Nothing to change on installing it.

- [`1974146`](https://github.com/skillcdn/console-plugins/commit/1974146528f429996d9854120f5d2f34e3b9512a) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The README is now the map of the plugin's design, a row for each thing it does, and the pages its rows name ship with the package, in `docs/`: what each row does, what it refuses and the tests that hold it. What the README said before is all there, on the page of its subject. The skills and the rules beside them are written a sentence to a line, with no word changed. Nothing changes in what the plugin does, and there is nothing to change on installing it.

- [`13d935f`](https://github.com/skillcdn/console-plugins/commit/13d935f23272709fd3b5fd98e241d66d8c993f91) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Leave cancelled is struck through in every channel it was told in, where one of them is gone. Before, a channel deleted or closed to the app since made every try of the cancellation fail: the channels after it were never struck through, and "이 휴가는 취소되었습니다." ("This leave is cancelled.") was said in the request's thread at each try. The others are now struck through, the thread is told once, and the Activity page names the channel left as it was: "Struck through; not in #general: channel_not_found.", "취소선을 그었지만 #general: channel_not_found에는 긋지 못했습니다." Nothing to change on installing it.

- [`968a33c`](https://github.com/skillcdn/console-plugins/commit/968a33ce30505f55b63b5606d33461306b72855e) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Approved leave is told to each channel once, and said once in the request's thread, where the telling was put off part way. Before, where Slack asked to wait at a second channel, or the console ended the call to it, the next try told the first channel again and said "승인되었습니다." ("Approved.") in the thread again. Each channel's post is now kept as it is made, and a try that failed keeps that the thread was told. The same holds a cancellation's "이 휴가의 취소가 결재를 기다립니다." to once where asking its step was put off. Nothing to change on installing it.

- [`0b62774`](https://github.com/skillcdn/console-plugins/commit/0b627740a8aeea0b26773c632125c36cd15784c0) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The message of the day, and the word that an agent account is unheard, running again or back from its usage limit, are written in the app's language for someone the console knows no language of, where the workspace has none set. Before, these alone were in English, while a message sent at once was in the app's language: in a Korean workspace such a person read "Your day: 1" where they now read "오늘의 알림 1건". Nothing to change on installing it.

## 0.15.0

### Minor Changes

- [`5a30fc5`](https://github.com/skillcdn/console-plugins/commit/5a30fc51604b03bc1880458e631b524c603d19a8) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Breaking: built for console 0.8. The manifest's `console` is now `>=0.8.0 <0.9.0`.
  
  - A console of the 0.8 line refuses a plugin built for the 0.7 line, so the messenger 0.14 stops on it as `failed`. Put this version into the same image as console 0.8.0, with HR 0.11.0; nothing is upgraded, and nothing new is asked of an administrator.
  - A console before 0.8.0 refuses this version: the console and its plugins move in one release.
  - HR is read up to 0.11.

### Patch Changes

- [`cb53754`](https://github.com/skillcdn/console-plugins/commit/cb53754a9eb251445f3316e3f8388d09e270f303) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Where HR waits for an administrator's consent to its new version, the Connection page and `status` say that HR is off, and a request sent from Slack is answered with where to make it instead. Console 0.8 refuses a call on such a plugin as `plugin.needs_consent`, where consoles before said `plugin.disabled`; read as the messenger was, the page would have said that HR is on.

## 0.14.1

### Patch Changes

- [`e905b3c`](https://github.com/skillcdn/console-plugins/commit/e905b3cced3e9bf72b1b47a769faafc4a9af7562) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A decision about a task that is answered on the console, or by another of its deciders, now has its Slack message drawn again, as 0.14.0 meant it to. In 0.14.0 the messenger took the task named in the decision's event for the decision, found no message to draw, and left the buttons live; a decision answered in Slack was drawn again as it should be. Messages of decisions answered before this version stay as they are until someone presses a button there, which draws them then. Nothing to change on installing it.

- [`e0a9820`](https://github.com/skillcdn/console-plugins/commit/e0a982011341333970c77f92dba837428ef6e7f4) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A member whose run the console ended, not heard from for twelve hours, is told so in Slack too, where the console tells them: from console 0.7.4, which tells the run's member alone, under `ready`. An agent account reads it in the console's own signal, so the message is for a person who turned on tasks ready to begin. It says that the console ended the run ("The console ended your run", "콘솔이 런을 끝낸 작업"), for how many hours the run went unheard and that what it reported and handed in is kept, and in a message sent at once how the task stands now. Of a task that is ready still it says that taking it again goes on with it; of one that another took, or that moved on since, it does not, since a take there would end their run or be refused. It is kept out of Slack with the kind `ready`, and goes in the day's message of whoever chose one, among what waits on them. The Activity page names the event "Run ended" ("런 종료"). On a console before 0.7.4, which tells nobody of such a run, nothing changes. Nothing to do on install: no new capability, and no record changes but a line kept for a day's message, which may say for how many hours.

## 0.14.0

### Minor Changes

- [`9a75b9b`](https://github.com/skillcdn/console-plugins/commit/9a75b9baf69558ae8a731f65682373f71b902a9f) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A decision's message in Slack stays whole once it is answered: the answer goes above the question in place of the buttons, and the body, the pictures and the files stay as they were. Before, an answer given in Slack left two lines, the answer and the question.
  
  The message is drawn again wherever the decision is answered: on the console, by another of its deciders, or in Slack. The answer is said as whose it is, "내 답" or "Your answer" for the reader's own, else the name of whoever gave it. A press on a decision answered already draws its message so, where before it said "이미 답한 결정입니다" to the presser alone.
  
  To do this, the messenger keeps each decision message it sends, until the decision is answered, in a new collection, `asked`: the decision, whom it asks and where the message is in Slack. Only an administrator reads it, and it is forgotten after 90 days. Nothing to change on installing it: no new capability, scope or setting, and no reinstall of the app in Slack.

### Patch Changes

- [`f3016ca`](https://github.com/skillcdn/console-plugins/commit/f3016ca4921e1f990303100fcf128ad38f83ed6e) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A leave request's step asked of someone in a direct message, outside the request's conversation, now closes in that person's language, with the request (whose leave, its kind, its days and its reason) kept above how it ended. Before, it closed as a bare line in the requester's language. Where HR names nobody who decided, a step says "승인됨" or "Approved" alone, no longer "누군가 님이 승인" or "Approved by someone". A cancellation rejected says "취소 반려됨", and a channel's line of leave cancelled says "Cancelled" in English.
  
  The records go to data version 5: each direct message kept on a leave thread is given the thread's language, which it closed in before. The console runs the upgrade when it installs the version. Nothing to change on installing it: no new capability, scope or setting, and no reinstall of the app in Slack.

## 0.13.0

### Minor Changes

- [`3071a96`](https://github.com/skillcdn/console-plugins/commit/3071a96d8268b81ec117bde995e482288e5ca8a5) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The pictures that follow a decision's message, a WebP or one Slack would not show in the message, come alone, under the message they belong to, with no words of their own ("위 결정에 붙은 그림" before).

### Patch Changes

- [`ced6e97`](https://github.com/skillcdn/console-plugins/commit/ced6e97c76f27d44d75f0dc14d0b46ecabd3cba3) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A decision's picture is now shown in the message that asks it, as 0.12.0 meant, where before it followed the message in one of its own.
  
  Slack takes a moment to read a picture just given to it, and until then refuses a message that shows it. The message sent at once was refused every time, so it went without the picture, and the picture followed it. The message now asks Slack again after one, two and four seconds. Only where Slack still refuses it then, or the hook's time runs short, does it go without its pictures, which follow it as before.
  
  A decision with a picture reaches its first reader a second or a few later than one without. Nothing to change on installing it: no new capability, scope or setting, and no reinstall of the app in Slack.

## 0.12.0

### Minor Changes

- [`f9c7b81`](https://github.com/skillcdn/console-plugins/commit/f9c7b81c6f602a99cf22b6e869b1ee6750e0a8d7) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A decision's pictures now show in the Slack message that asks it, not in a second message after it, and each is sent as the smaller preview the console draws.
  
  - A PNG, a JPEG or a GIF is copied to the workspace before the message goes. The copy is shared in no conversation, and the message shows it under the file's name.
  - A picture on a line of its own in the decision's body stands where that line was. Any other picture comes under the body, before the buttons.
  - The line of files under the buttons no longer names a picture the message shows.
  - On console 0.7.1 or later, a PNG or a JPEG is sent as the console's preview of it, 1600 pixels on its longer side at most. A screenshot of a wide screen or a phone's photograph reaches Slack in a fraction of its bytes, and the picture as it was stays on the console, behind the message's link. A GIF is sent as it is, and so is a picture the console is too busy to draw.
  - A WebP, which Slack cannot show inside a message, still comes after it in a message of its own. So does every picture where Slack refuses the message with them; the message is then sent without them, as before.
  
  Nothing changes for an administrator: the same optional `outbound:files.slack.com` and `files:write`.
  
  On console 0.7.0 a picture over about 340 KB does not reach Slack, which most screenshots are: the console refuses to carry it from the plugin, and the message names it with the console's link. Console 0.7.1 carries it.

## 0.11.0

### Minor Changes

- [`46645af`](https://github.com/skillcdn/console-plugins/commit/46645af940330e86f85c2695862301fc8d91e0cc) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Breaking: only an administrator of the console now accepts a Slack workspace that installed the app through a link, on the Connection page or with `workspace <id> --accept`.
  
  Once a workspace is accepted, an account there with the email address of one of the console's people is that person to the messenger. It requests and cancels their leave, answers the decisions on their plate and receives their direct messages. Whoever keeps the messenger need not administer the console, and could so far accept a workspace of their own making.
  
  - Whoever keeps the messenger and administers nothing is refused (`administrator_only`).
  - For them, `status` and the Connection page say the workspace waits for an administrator. The page shows no Accept button.
  - Everything else stays theirs: the app, the links, taking a workspace away, the default, and the projects told in each.
  - A workspace accepted before this version stays connected.
  - An administrator who accepts a waiting workspace answers for its accounts too, as an administrator's acceptance did before.

- [`802d346`](https://github.com/skillcdn/console-plugins/commit/802d346f85329627ce479cae1c70c047ef47ca92) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A channel is now told of approved leave only where HR's calendar shows leave to everyone. Anyone of the workspace may join a channel, so leave that HR keeps to a team, or to HR and managers, is no longer told there.
  
  - The person and whoever decides still read it in their conversation, as before.
  - `activity` says `approved_unshown`, and HR's Setup page says it beside who sees who is out.
  - This needs HR 0.10.0 or later, which says whether its calendar shows leave to everyone. With an older HR, no channel is told.
  
  A channel line no longer says who recorded the leave for the person, which HR's calendar shows nobody.
  
  A channel shared with another organization in Slack, or being shared with one, can no longer be a route:
  - `route` refuses it (`shared_channel`), and `channels` no longer lists it.
  - Each channel is asked about again before it is told. One shared since its route was written is passed over, and `activity` names it.

- [`47c2188`](https://github.com/skillcdn/console-plugins/commit/47c218826a21fc8493d8f3d0bf4fb14e2d0a73c6) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Built for console 0.7. The manifest's `console` is now `>=0.7.0 <0.8.0`.
  
  - A console of the 0.7 line refuses a plugin built for the 0.6 line, so the messenger 0.10 stopped on it as `failed`. Install this version before or with the move to console 0.7.0, with HR 0.10.0; nothing is upgraded.
  - HR is read up to 0.10.
  - Console 0.7.0 tells administrators when who is in can no longer be checked (the kind `workspace`). The console hands no plugin that event, so the messenger does not offer it on My Slack notifications; the console's own list tells it.

- [`a3d7d27`](https://github.com/skillcdn/console-plugins/commit/a3d7d276a1f59d07613c685a4e18979c3eed46ce) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A decision told in Slack at once now names the files put on it under its message, and can send its pictures after it.
  
  - **To send pictures,** an administrator turns on the new optional capability `outbound:files.slack.com` (Slack's upload address). Being optional, it waits for nobody: the messenger keeps running after the upgrade, and sends no picture until it is turned on.
  - **Each Slack workspace then installs the app again,** with an installation link from the Connection page, so that the app may upload files (`files:write`). The app's manifest now asks for it, and the hourly job writes it to Slack. Until a workspace installs the app again, everything else works there as before, and its row on the Connection page says so.
  - A PNG, JPEG, GIF or WebP, by its own bytes, comes in a message of its own right after the decision's, in the same direct message. Slack keeps it as a file of that conversation. Any other file is named, and the console shows it.

- [`203f09f`](https://github.com/skillcdn/console-plugins/commit/203f09f628f6beba616c2b25417591b6b238c306) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A person a message names is now mentioned where they have an account in the workspace the message is in, so that Slack shows them by the name people there know, a click away from their profile; someone with no account there is named as before.
  
  - In a direct message of a member's own work and in the day's message, who did it is mentioned. They are not in that conversation, so nothing reaches them.
  - In a leave request's conversation, who asks, who recorded it for them, who is asked and who approved, rejected or sent it back are mentioned, and Slack tells them. A direct message asking a decider mentions whose leave it is.
  - In a channel a route tells of approved leave, the person on leave is mentioned, and Slack tells them each time their leave is told there or struck through.
  - Where Slack shows no blocks, a notification says the name. An agent account is never mentioned in a conversation or a channel.
  
  A line of the day's message keeps who did it by the console's id as well, an optional field, so the data version stays: a line kept before names them.

- [`a3d7d27`](https://github.com/skillcdn/console-plugins/commit/a3d7d276a1f59d07613c685a4e18979c3eed46ce) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A decision waiting on you, told in Slack at once, now has a button after its options for an answer in your own words.
  
  - It opens a form that asks the question, one line of your own (120 characters at most, as on the console) and a note if you like.
  - Submitted, it answers the decision as yours, as answering on the console does, and the message then says your answer.
  - A decision answered already, gone, or not yours to answer is said in the form, and nothing is answered.
  - The link under the buttons now opens the decision on the console.
  
  Nothing to set: the Slack app's settings stay as they are.

- [`a3d7d27`](https://github.com/skillcdn/console-plugins/commit/a3d7d276a1f59d07613c685a4e18979c3eed46ce) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A message sent at once now says what happened, so that it can be read without opening the console. Each part is a few lines at most, with a link to the console for the rest:
  
  - A change to a task: what each field was and became ("Due: Dec 20 → Dec 24"), who was put on it or taken off, and the lines its description changed by, as `-` and `+` lines in a block of code, eight at most.
  - A comment, and the verdict of a review: its first lines, as written.
  - A task up for your review: the first lines of what the run that put it there said at its end.
  - A task given to you, or ready to begin: its priority where it is not normal, its due day and its state, and the start of its description.
  - An answer to your question: the answerer's note under it.
  - A decision that cannot be answered with buttons: its body, as one with buttons shows it.
  
  The day's message stays short, as it was. The one-line preview a phone shows is unchanged. Nothing to set.

### Patch Changes

- [`fe5c88e`](https://github.com/skillcdn/console-plugins/commit/fe5c88ebab3f5b6c604073f09389586851908281) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A decision that waits for someone, sent to them at once with a button for each option, no longer carries the button that turns decisions off for Slack, so that its buttons are its answers alone and a press meant for an answer cannot turn off every decision to come. The link to My Slack notifications stays under them, where decisions are turned off as before, as `console plugin messenger notify` does. Every other message keeps its button, and one sent with it before still turns its kind off when pressed.

- [`47c2188`](https://github.com/skillcdn/console-plugins/commit/47c218826a21fc8493d8f3d0bf4fb14e2d0a73c6) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Whom an agent account reports to is now told in Slack, under their agent accounts, when the account's sign-in to its product ends within days. The message names the account, says that it renews the sign-in itself and asks a person only for a step a person must take, and gives the day in each reader's time zone. Console 0.7.0 says this as `agent.sign_in_ending`.

- [`3d46857`](https://github.com/skillcdn/console-plugins/commit/3d46857b31623293509a6fa43edc677b1ff4b7dd) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A task item in a decision's body, `- [ ]` or `- [x]`, is drawn in Slack as a white square or a check mark, both of Slack's emoji, so that the two match. The ballot box with a check drawn before was turned into an emoji by Slack, beside an empty box it left as a letter.

- [`9ef5ddf`](https://github.com/skillcdn/console-plugins/commit/9ef5ddf88c272dfb653cc209208524d54bb045f2) Thanks [@samo-lucid](https://github.com/samo-lucid)! - When the messenger makes the Slack app, Slack answers a legacy verification token beside the app's secrets. The console now withholds it before the plugin reads the answer, and keeps it nowhere. The messenger verifies Slack with the signing secret and never used that token. An app made before is not changed.

## 0.10.1

### Patch Changes

- [`6d27994`](https://github.com/skillcdn/console-plugins/commit/6d27994ca54894475a87a478e77e7701ec177eff) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A decision that waits for someone, sent to them at once, now carries its body under the question, so that what each option leads to is read in Slack before a button is pressed. The body's Markdown is put in Slack's own markup: bold, italics, struck words, code and quotes as Slack draws them, a heading in bold, a list with its bullets, a table a row a line, and a link where it leads to an http(s) address. A picture of the body is named in its place, since the message cannot show the console's file; it is seen on the console. Every word is escaped, so that nothing written in a body becomes a mention, a broadcast or a link of Slack's. A body longer than a message holds, 2,900 characters, is cut at the end of a line with a link to read the rest on the console. Once answered, the message says the answer and the question as before; the day's message is as before. Nothing to grant or do on install.

## 0.10.0

### Minor Changes

- [`e9ac756`](https://github.com/skillcdn/console-plugins/commit/e9ac756f8f44da870127cee67e3b30e695f6e75f) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Breaking: built for console 0.6.6 or later. The console tells a member of a task up for their verdict, and of one they work on or own back from review, under a kind of its own, `review` (its ADR-0215), and the messenger sends it on as it sends the others: "Up for your review", "Passed review", "Sent back from review" or "Out of review" with the state it went to, the task's name the link to it, and the verdict's words quoted where it was given some. `review` is chosen on My Slack notifications and with `notify` as every kind is, and a message's button turns it off; a member who never chose here is sent it, as everything the console tells them.
  
  From console 0.6.6 a person who chose nothing in the console is told of the tasks up for their verdict and of the decisions addressed to them, beside their agent accounts, so the messenger sends those on to them too unless they keep them out of Slack. The words of the pages and the skills say so.
  
  Reads HR 0.9, which runs on console 0.6.6 and changes nothing the messenger reads. With HR 0.9 and a messenger before this version, the Connection page says HR is in another version and the shortcut is taken away, so the two are installed together. Install it on a console of 0.6.6 or later.

### Patch Changes

- [`4d77df2`](https://github.com/skillcdn/console-plugins/commit/4d77df2615a68f32ae350a6733eed0fd77e7e49a) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A decision that waits for someone, sent to them at once, asks its whole question and carries a button for each of its options: pressing one answers the decision as theirs, through the messenger, where it is on their plate, and the message then says their answer in place of the buttons. The console checks that they may answer, as it does for HR's buttons; a decision answered already, or not theirs to answer, is said to the presser alone. A link to the decision on the console stays for an answer in one's own words. A decision answered before it was told, one with a single option, and the day's message are as before. The messenger already holds what this needs (`people:act`, `board:read`): nothing to grant or do on install.

- [`35fbc88`](https://github.com/skillcdn/console-plugins/commit/35fbc8822eeba9599036b4d7a12b95d9a32eb778) Thanks [@samo-lucid](https://github.com/samo-lucid)! - An agent account stopped by its usage limit is said with the window the limit stands in, where the console names one (from console 0.6.7, for a product that says which): "It comes back by itself when its 5-hour limit resets", "주간 한도가 풀리면 스스로 돌아옵니다", and a window of one model's as the product names it, "weekly fable". Where no window is named, a console before 0.6.7 or a product that does not say, the message reads as before. Nothing to do on install.

## 0.9.0

### Minor Changes

- [`eb34c86`](https://github.com/skillcdn/console-plugins/commit/eb34c86f7b043396ba519bf5dc1e7b8552c8258e) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Breaking: built for console 0.6.4 or later. Whoever keeps the messenger matches anyone of the workspace by login: on a console that keeps its people apart, `match --person <login>` refused a keeper who is no administrator whoever they shared no project with, though `match` alone and the People panel take the whole directory. Console 0.6.4 resolves the login among everyone for whoever holds `messenger` by a grant to them, to a team they are in or to the members of a private project that lists them, and for an administrator.
  
  Reads HR 0.8, which runs on console 0.6.4 and changes nothing the messenger reads: the leave shortcut and the threads go on with it. With HR 0.8 and a messenger before this version, the Connection page says HR is in another version and the shortcut is taken away, so the two are installed together.

## 0.8.0

### Minor Changes

- [`38efc4f`](https://github.com/skillcdn/console-plugins/commit/38efc4f7f61a474f61dcf2a23a78e63a4781234c) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Breaking: built for console 0.6.3 or later. The skill `my-notifications` names a task's bell by the command of console 0.6.3, `console task follow <number>` and `console task mute <number>`: the words of before, `console follow` and `console mute`, still run on the 0.6 line and go with 0.7, and a `console` command older than 0.6.3 does not know the new ones. Nothing a member chose changes. Install it on a console of 0.6.3, with the machines' `console` command at 0.6.3 too.

### Patch Changes

- [`6d671a7`](https://github.com/skillcdn/console-plugins/commit/6d671a7c2ba9b358e8681e94c70e272d8a62e276) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Reads HR 0.7, which runs on console 0.6.3 and shows a member the people the console shows them: the leave shortcut and the threads go on with it, since a request is read here for its person and whoever its line asks, who read every name of it as before. With HR 0.7 and a messenger before this version, the Connection page says HR is in another version and the shortcut is taken away, so the two are installed together.

## 0.7.0

### Minor Changes

- [`002fb64`](https://github.com/skillcdn/console-plugins/commit/002fb64010aacc1884520e37f56393f5b86421a0) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Breaking: a Slack channel told of approved leave reads the kind of it only where HR shows it to colleagues. HR's setting for the calendar, off unless HR turns it on, decides it: without it a channel reads who is out and when, where it read "(Sick leave)" after it whatever HR had set. To have the kind in the channels, HR shows it to colleagues on its Setup page, under Work and visibility, which shows it on the calendar too.
  
  It reads this from HR 0.6; with an HR before it, no channel reads a kind. The conversation of the person and whoever decides says it as before, and a post already made stays as it was written.

- [`6e2ccf2`](https://github.com/skillcdn/console-plugins/commit/6e2ccf2a517536ea953578ce52265eb7ca13db3d) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Breaking: whoever keeps the messenger reads how it runs and nothing of what it carries. The role `messenger` could read the plugin's records through the console (`console plugin messenger records`), and there whom a message was sent on to and which task or decision it was of, those of projects they may not see among them, and who asked for leave, who decides it and how it ended, which HR shows to them and to HR alone.
  
  - **The records are an administrator's**, all but a member's own choice and what waits for their day's message, which stay theirs. The pages and the commands read none of them and show what they did: `status`, `people`, `routes`, `channels` and `activity` answer whoever keeps the messenger.
  - **`activity` no longer answers `thing`,** the id of the task, the decision or the request a line was of, and lists no event that was for nobody, which most lines were. A task's or a decision's event that was for nobody leaves no line at all. A line keeps whom a message reached only while one that failed part way is tried again.
  - **The Activity page says what it left unsaid:** how many a notification was sent on to, that nobody the console told takes it in Slack, and a decision answered by its name. A leave event nobody of was in Slack to be told reads as passed over, and no longer as sent.
  
  A line kept by an earlier version is forgotten 30 days after it was written.

- [`c42d74d`](https://github.com/skillcdn/console-plugins/commit/c42d74dd80ad4e991fdda537dd4dc63e0ed76950) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Breaking: nobody is matched to a Slack account of another organization. Through a channel shared with one, the list of a workspace's members may hold its accounts, with the addresses that organization gave them, which nobody at yours governs; one with a member's address was matched to that member, was sent what is theirs and could press buttons as them. An account is matched only where it is the workspace's own, or of the Enterprise organization the workspace is part of. A link to any other is dropped with the next matching, within the day, or at once with `match`.

- [#22](https://github.com/skillcdn/console-plugins/pull/22) [`86bbb3f`](https://github.com/skillcdn/console-plugins/commit/86bbb3fe96bdf1f7bdc9bc96bac3a3124034c2ff) Thanks [@kdxlabs-erato](https://github.com/kdxlabs-erato)! - Breaking: built for console 0.6.2 or later. The messenger can tell the console which Slack account is which member's, with a new optional capability, `people:accounts`, and an agent account's wake from Slack then says which member wrote and whether one of its supervisors did.
  
  - **Off unless an administrator turns it on**, on the plugin's settings page. An agent account takes a supervisor's own word in Slack as an instruction, and with this capability the console takes a supervisor's Slack account, as the messenger matched it by work email, for that supervisor's: turn it on where the workspace's addresses are held as surely as a sign-in to the console. Without it the messenger says nothing and works as before.
  - **Only a link the matching wrote is said**, by Slack's ids for the workspace and the account. No name, message or command reaches it.
  - **Only of a workspace an administrator of the console accepted.** Of one connected before this version, whoever gave out the link it was installed through is asked after. Where that is no administrator, the Connection page and `status` say so, and an administrator accepts the workspace there or with `workspace <id> --accept`, which tells its accounts at once. Once whoever accepted it administers the console no more, what was said is taken back within the hour.
  - **Kept current:** with every matching, and every hour, what the console keeps is brought to the live links, so that turning the capability on is acted on within the hour, and an account whose link is gone is taken back. A workspace taken away takes with it what was said of it.
  
  The manifest names a capability a console before 0.6.2 does not know, so this version runs on console 0.6.2 or later, before 0.7.0.

- [`31ae3f3`](https://github.com/skillcdn/console-plugins/commit/31ae3f3aa22ec9aed19eab1bf840f10cd80484c7) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Breaking: the messenger sends on to Slack what the console told each member of, and no longer decides for itself who is told. It asks one capability more, `notifications:read`: once this version is installed the plugin waits, disabled, until an administrator consents to it, on the plugin's settings page or with `console plugin messenger capabilities`.
  
  - **Who is told is the console's to say.** From 0.6.1 the console decides who is told of a task, a decision or an agent account, and each member chooses it in the console's own settings (Settings, Notifications; `console notify`; a task's bell). The messenger sends on what the console told, to whom it told it. A person who chose nothing in the console is told of their agent accounts alone, so nobody is sent a task given to them, a move, a comment or a decision in Slack until they turn that kind on in the console. Tell your people so.
  - **An agent account is sent nothing of the board in Slack.** The console wakes it itself for what it is told, and the messenger sends that to nobody, so that an account is no longer told twice.
  - **What a member chooses in the messenger is what reaches Slack.** The page My notifications is My Slack notifications: each kind the console tells them of, in the groups of the console's own settings, is sent on to Slack or kept out of it, as are the tasks whose bell they turned on themselves, at once or in one message a day. A kind that is off in the console reaches Slack by no choice made there.
  - **`notify` takes the console's kinds, by its names:** `assigned`, `ready`, `moved`, `changed`, `commented`, `archived`, `decision`, `answered`, `agent`, and `followed` for the tasks a member turned on. `decisions` and `agents` are `decision` and `agent` now. `--mute`, `--unmute` and `--own-agents` are gone: a project turned off and whether one's own agents count are chosen in the console (`console notify`). `notices` no longer answers `mutedProjects` or `ownAgents`, and `project-notices` answers the workspace the project is told in alone, without `muted`, `workspaces` and `keeper`.
  - **The messenger has no tab on a project.** Turning a project off is the console's, and which of several workspaces a project is told in is said on the Connection page, beside the workspaces, by the messenger role, where there is more than one.
  - **Two kinds are new to Slack:** a task one is at work on is ready to begin, and a decision one raised was answered, with the option chosen. A decision an agent account raised for whom it reports to reads as a decision, also where the console tells it under their agent accounts.
  - **The records move to data version 4**, by the upgrade. A kind a member turned off themselves stays off; a kind that was merely off for whoever never chose follows the console now. The projects a member turned off and whether their own agents count are not carried into the console, which a plugin cannot write: each member chooses them there.

- [`ab05064`](https://github.com/skillcdn/console-plugins/commit/ab0506475b358cf095f9009d5f15a0f999775b52) Thanks [@kdxlabs-erato](https://github.com/kdxlabs-erato)! - A manager is told when an agent account of theirs is stopped by its product's usage limit: once, in Slack, as it happens, with when the limit resets, written to each reader in their own time zone, and that the account comes back by itself; and once more when the account has run again for ten minutes. A limit met several times running, the account back for a few minutes each time, or said again by a machine that wakes from its sleep, tells nobody a second time, unless it resets half an hour or more later than the manager was told.
  
  The console says such an account failed, with `usage_limit` for why and the moment the limit resets, and the messenger told that as any failure, the console's word quoted and no moment, each time the account said it. It goes to whom the console told, under their agent accounts (`agent`), at once or in the day's message, and the return is told by the job `unheard`. A new collection, `limits`, keeps what was said of each limit, forgotten 30 days after its last change.

- [#18](https://github.com/skillcdn/console-plugins/pull/18) [`78b8427`](https://github.com/skillcdn/console-plugins/commit/78b842784ca6fb908d05676245793fe900fa29aa) Thanks [@kdxlabs-io](https://github.com/kdxlabs-io)! - A manager is told when an agent account of theirs has not been heard from for half an hour: once, in Slack, with what to look at (its machine on and awake, its account logged in there), and once more when the account has run again for ten minutes. Until now only an account that stopped, was refused or failed was told, so that a machine that slept over a weekend said nothing. An account that drops out for a few minutes and comes back, as a sleeping machine does when it wakes by itself, tells nobody anything.
  
  It goes to whom the console told of the silence, under their agent accounts (`agent`), at once or in the day's message, and to nobody who has that kind off in the console or kept out of Slack. The silence is counted from the console's own word that an account is unheard, which it says five minutes after the runner's last sign, by a new job, `unheard`, every five minutes, so the message comes 35 to 40 minutes after the last sign. A new collection, `silences`, keeps the accounts that are unheard. An account already unheard when this version is installed is told from its next silence on.

### Patch Changes

- [`3cda9f7`](https://github.com/skillcdn/console-plugins/commit/3cda9f762c23f6842036563b61cd8571bed6411f) Thanks [@samo-lucid](https://github.com/samo-lucid)! - An agent account asked to approve leave is asked by the console alone. It was put in the request's conversation in Slack, or asked in a direct message, so that its runner woke for the message that named it, and for each word said in the conversation, beside the console's own wake for the decision; and it presses no button there. The thread names who else was asked, by name. With this and what the console told being sent to nobody it woke itself, the messenger sends an agent account nothing but a test it asks for itself.

- [`168c39b`](https://github.com/skillcdn/console-plugins/commit/168c39b360f2d4048a9ede428243da9913f18449) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The messenger's pages under Operations are drawn again after a command run on them: a route taken away leaves the list, the defaults brought back show on My Slack notifications, and a step of the connection that was done reads as done, with no reload of the page.

- [`238c08f`](https://github.com/skillcdn/console-plugins/commit/238c08f7ca0046be0e83aff89b65f5c57952bb9d) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Reads HR 0.6, which runs on console 0.6.1, names nobody in its events and says whether colleagues may read a kind of leave: the leave shortcut and the threads go on with it. With HR 0.6 and a messenger before this version, the Connection page says HR is in another version and the shortcut is taken away, so the two are installed together.

- [`ad81176`](https://github.com/skillcdn/console-plugins/commit/ad811769869916ac57eae4c6ee7aaf51a51a3347) Thanks [@samo-lucid](https://github.com/samo-lucid)! - My Slack notifications shows what is off in the console as off. A kind a member turned off in the console's own settings comes to Slack by no choice made in the messenger, and the page showed it as on all the same. It is dimmed now and not to be chosen there, with the choice made of it kept for when it is on in the console again, and the projects turned off in the console are named beside where the messages go. `notices` answers the same under `console` (the kinds, `projectsOff` and `ownAgents`, each the caller's own), and whether the caller is an agent account, to which nothing is sent; `notify` says of a kind turned on that it is off in the console. No capability is asked for it.

## 0.6.0

### Minor Changes

- [`008c31b`](https://github.com/skillcdn/console-plugins/commit/008c31bb0bb72960c27b16da9470b7d3ec063c41) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Breaking: built for console 0.6.0 or later, and for no console of the 0.5 line. Console 0.6.0 begins a line of its own and takes no plugin built for the one before, so the messenger 0.5 is listed as failed on it ("the plugin is built for a console >=0.5.1 <0.6.0") and tells nobody anything until this version is installed; and a console of the 0.5 line refuses this one alike. Install it in the release that moves the console, with HR 0.5. It reads HR 0.2 to 0.5, since HR 0.5 moved to console 0.6 and kept its contract; HR 0.6 and later are left alone, as the Connection page says. The day's message goes within five minutes of its time on every console it runs on.

### Patch Changes

- [`fd9bf51`](https://github.com/skillcdn/console-plugins/commit/fd9bf510db99ae8decc2399e5bd906e41d288cd1) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A Korean sentence that carries a name writes its particle in the one form the name takes, as the console's own Korean does beside it: "경로 r1: #general로 보냅니다", "Acme Kitchen을 수락했습니다", "앱이 볼 수 있는 채널 중에 random이 없습니다", where both forms stood, "(으)로" and "을(를)".

## 0.5.1

### Patch Changes

- [`94d5cac`](https://github.com/skillcdn/console-plugins/commit/94d5cacf92562312493fec19772ee11f7d109538) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Built against console 0.5.3, and it runs on the consoles it ran on before. What 0.5.3 changes is the console's own: a job runs every period it declares, so that the messenger's day's message goes within five minutes of its time where a console before sent it up to six after; and the front page of someone who has arranged nothing shows each widget at the size it starts at, as HR's are declared already (Announcements large, My leave and Who is out medium, Approvals small). HR's editor of announcements takes the latest fixes of the library it is built on.

- [`8296ea5`](https://github.com/skillcdn/console-plugins/commit/8296ea508126fd5504c343e6b6b8cb2abe83a287) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The page My notifications says the day's message goes within a few minutes after its time, where it said within five, which a console before 0.5.3 did not keep: it counted a job's next run from the end of its last, so that the job that sends the message ran six minutes apart. Nothing else changes.

## 0.5.0

### Minor Changes

- [`0beab02`](https://github.com/skillcdn/console-plugins/commit/0beab029dc0f468083f171a3ea26ec71d9198619) Thanks [@samo-lucid](https://github.com/samo-lucid)! - A message about one's own work is read at a glance. It says what happened first, in a few words in bold (given to you; the states of a move, as Ready → In review; what changed; a new comment; put away; a decision waiting on you; how an agent account stands), then who did it; under it the task or the decision by its name, which is the link to it on the console, where a link stood after the sentence; and a comment's words quoted under that. In Korean no name stands before a particle any more, so nothing reads 을(를) or (으)로.
  
  The day's message says each task, decision or agent account once, with everything that happened to it, where it had a line per event in the order they came: a task given, moved twice and commented is one entry. What waits on the person comes first, a decision, then an agent account, then a task given to them or put up for review. No entry is cut: a long day passed what Slack takes of one block, and its last lines were dropped unsaid. Twenty things at most, the rest as a count.
  
  A line kept by 0.4 when a deployment moves is sent as it was said. The records' data version stays 3.

### Patch Changes

- [`9fedf5f`](https://github.com/skillcdn/console-plugins/commit/9fedf5fdecf25526a135a2b0452401d2c73ff366) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Built against console 0.5.2: a page says its height to the console as it is drawn, rounded up, so that its frame is never a pixel shorter than the page. It runs on the consoles it ran on before.

- [`35b9ecb`](https://github.com/skillcdn/console-plugins/commit/35b9ecb33053ade51ff7eaf8d3597f60ad00f375) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The day's message goes within five minutes of the time a person chose, where it went up to an hour after: the job that sends it ran every hour, at whatever minute its first run fell on, so that a message chosen for 09:00 came at 09:47. It runs every five minutes now, the least a job may, and a run that finds nobody due writes nothing. The page My notifications and the skill `my-notifications` say five minutes.

- [`112b254`](https://github.com/skillcdn/console-plugins/commit/112b2546f44b4a1c6367b0c868ba23035305a667) Thanks [@samo-lucid](https://github.com/samo-lucid)! - In Korean, a task is 작업 wherever the messenger names one, the word the console calls it by from 0.5.2: the kinds of notices as the command `notify` and a message's button say them, which said 태스크 where the page My notifications already said 작업, the member role's description, and the skill `my-notifications`.

- [`01cf5b3`](https://github.com/skillcdn/console-plugins/commit/01cf5b3fd1c3df724bd3c506663c3030ef431367) Thanks [@samo-mozzi](https://github.com/samo-mozzi)! - My notifications lays its choices out as the console's settings page does: each a row, its name and hint in a narrow column beside its controls, which take the rest of the pane, and the save under a line, so that the kinds of notice run along one row and every choice starts near its name. The time of the day's message stands under the choice that asks for it, its field the width of a time. Where no Slack account of the person's is matched, the Where pane no longer says so a second time under the warning above it.

- [`8d3413a`](https://github.com/skillcdn/console-plugins/commit/8d3413a6e1c8388e5e40afa000872a7138663aef) Thanks [@samo-mozzi](https://github.com/samo-mozzi)! - Each page is titled as its entry in the menu names it: the page that connects Slack is Connection, and a project's tab is Messenger; the sentence beside the title still says what it does with Slack. A warning on a page is a few words in bold and the sentence under them, where the whole sentence was bold, and it stands at the top of the page's main column on every page, on Routes too, where it ran across the form beside the list. The Activity page names the console's own events as it names HR's (task created, decision raised, and the rest) and keeps the raw name only of an event it has no words for. A moment is written as the console writes one, the month in short, the day and the time, with the year only where it is not this one. In Korean the pages call a task by one word throughout, the console's own.

## 0.4.0

### Minor Changes

- [`42766d7`](https://github.com/skillcdn/console-plugins/commit/42766d743a9b1c127acf0dcd16eac9280695df31) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Breaking: needs console 0.5.1 or later, before 0.6.0, and moves the records to data version 3. The administrator consents to two new capabilities, `projects:read` and `board:read`, and places the messenger on the projects whose people are to be told of their own work.
  
  - **Several Slack workspaces, one app.** The app is installed in each workspace that takes it, from a link `connect` or `install` gives, good once within a day, which whoever may install apps there opens with or without an account on the console; the workspace then waits until whoever keeps the messenger accepts it on the Connection page or with `workspace <id> --accept`, so that a link handed on cannot connect a workspace nobody chose. Each workspace's bot token is kept under its id. People are matched in each workspace; a route names a channel of one workspace and tells it only of people with an account there; HR's thread of a request is begun in the workspace the shortcut was pressed in, a decider with no account there asked directly where they have one. `disconnect --workspace` takes one workspace away, and a workspace that removes the app in Slack is noticed within the hour. `workspace` makes one the default, or names the projects told in it.
  - **A person's own work, as they choose.** Each person is told in a direct message of a task given to them, their tasks moved, changed, commented or put away, a decision waiting on them, and their agent accounts stopping or running again, never of what they did themselves, at once or in one message a day. They choose on the new page My notifications, or through their agent with `notify` and `notices`; each message has a button that turns its kind off. A project's Slack page says which workspace it is told in.
  - **The upgrade.** The one connection becomes the app and its workspace, the default, and the routes and threads name that workspace. The bot token is moved under the workspace's id by the upgrade where the deployment gives the `migrate` role the sign-in configuration, else by the first call to Slack that needs it, or the hourly job.

### Patch Changes

- [`844ae67`](https://github.com/skillcdn/console-plugins/commit/844ae672690e570f34a8642d65243b5a918b9eaa) Thanks [@samo-lucid](https://github.com/samo-lucid)! - On a wide screen, the facts beside the Connection page (the HR pane, the connection and its secrets) put each label above its value, as they stand on a phone: on console 0.5.0 the label took most of the narrow pane, and the secrets' badges ran out of it.

## 0.3.1

### Patch Changes

- [`b426b73`](https://github.com/skillcdn/console-plugins/commit/b426b73861f342a1250c8a98aa7d97011779e68c) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Reads HR 0.4 as it reads 0.3. HR 0.4.0 moved to console 0.5 and changed nothing the messenger reads, but the messenger 0.3.0 read HR up to 0.3 alone: with HR 0.4.0 its Connection page said HR was in a version it was not written for, the Slack shortcut lost the leave form, and leave requests were not told in Slack. Install 0.3.1 with HR 0.4.0.

## 0.3.0

### Minor Changes

- [`6ee90cf`](https://github.com/skillcdn/console-plugins/commit/6ee90cfd18c1dfe099e39d074fa4b0389a4fec69) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Breaking: built for console 0.5.0 or later; upgrade the console first. A console before 0.5.0 refused every upgrade a plugin's records needed, so that a connection made by 0.1 stayed without the names and the icon of data version 2. On 0.5.0 the upgrade runs when the deployment starts; `console plugins` names a plugin whose records are still behind its code.

### Patch Changes

- [`7809872`](https://github.com/skillcdn/console-plugins/commit/78098723e7428449bbbdb76560e8023563a0c0a9) Thanks [@samo-mozzi](https://github.com/samo-mozzi)! - The messenger's pages are laid out to read at a glance. The Connection page has the steps in a wide column and HR, the connection and the test message in an aside beside them; a step that waits for the ones above it folds to its title, and once the app is made, its language, names and icon are changed behind one press. Routes has the routes beside the form that adds one. People and Activity no longer repeat the page's title over their list, and People says when the matching last ran beside the filter, whose chips carry the counts. On a phone, a table scrolls within its pane instead of squeezing a column to a letter a line.

- [`6fb88d3`](https://github.com/skillcdn/console-plugins/commit/6fb88d31c2ddbef6f1a1076b50370ea966b3ebd5) Thanks [@samo-mozzi](https://github.com/samo-mozzi)! - The choices on the messenger's pages are drawn as the console draws its toggle chips, a chosen one marked as on every other page of the console, where the messenger painted its own.

## 0.2.0

### Minor Changes

- [`b3f7dad`](https://github.com/skillcdn/console-plugins/commit/b3f7dad9c2ee1c16d388310d4b207c4ab4e0af7b) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The leave shortcut in Slack is named 휴가 in Korean and Time off in English, where it was 휴가 신청 and Request leave, and its form cancels leave as well as requesting it: above the fields it lists the person's leave from today on that HR says they may cancel themselves, the nearest five with a link to the rest on the console, each with a Cancel button. The button opens a second form over the first, which says what cancelling comes to by HR's rules (at once, or a decision and whose) and takes a reason; submitted, it cancels the leave for the person as HR's `cancel` does and says at once what became of it, and the list below is drawn again as the person goes back to it. The English name has no "leave" in it, since Slack's own `/leave` leaves the channel and Slack lists the two together. The cancellation of leave approved as it was written, which had no conversation, now opens one of the person and whoever decides it, so that the person reads what becomes of it there. The list and the rules need HR 0.3.0; with HR 0.2 the form requests leave as before. The app's manifest is written again within the hour of upgrading, with the new names; the shortcut keeps working meanwhile.

- [`d559f09`](https://github.com/skillcdn/console-plugins/commit/d559f09787c9912b0aff58c5ce5c19f1b5acfd2f) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Breaking: built for console 0.4.7 or later, which says the workspace's language to a plugin. The app's names in Slack, its shortcut's among them, and a route's channel read the workspace's language where an administrator set one (`console workspace edit --language ko`), unless whoever connects the app or adds the route chooses another; where nobody set one, the language of whoever connects or adds it, as before. Someone the console's pages have not seen yet, with no language of their own, reads their thread and the leave form in the workspace's language, else the app's. The Connection and Routes pages offer the workspace's language first. An app made before keeps its language: choose another on the Connection page and update the app.

### Patch Changes

- [`687a549`](https://github.com/skillcdn/console-plugins/commit/687a549e4b09de24acdea3a1c109c63788184c7f) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The app's names and icon in Slack are chosen when it is connected: `connect --app-name` names the app, up to 35 characters in any script, and `--bot-name` its bot, in Latin letters, digits, spaces, `.`, `_` and `-` alone, since Slack makes the bot's handle (@) from it and refuses a name it cannot; both are checked before Slack is asked, kept for the next app, and an empty value brings back the language's own ("콘솔" and "console" in Korean). `--icon` gives Slack the public https address of a square image of 512 to 2000 pixels, which Slack fetches; where the configuration token may not set icons, `connect` and the Connection page say where to upload it by hand. The Connection page has the three fields beside the language, and says the bot's handle as Slack made it, read once the app is installed and again when the bot is renamed. A bot renamed on an installed app may keep its handle: disconnect and connect again while nobody uses the app. The records move to data version 2, which the upgrade writes: the connection keeps the names and the icon chosen, none at first.

- [`21fdb87`](https://github.com/skillcdn/console-plugins/commit/21fdb8755dfdd7622c7ac4f7882718fbd5e0a495) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The leave form in Slack follows the kind chosen: annual leave is chosen first where it is offered, as on HR's own form, and choosing another kind draws the form again for it, the days picked kept. A kind taken in whole days offers no part of a day, one taken in halves the two halves, one taken in quarters the halves and the four quarters; its reason is asked, optional or left out as HR says; and with HR 0.3.0 its rules are said under it in HR's own sentence. What the person has left stands at the top of the form, and someone HR keeps no leave for is told so in place of the form, since HR would refuse their request whatever the kind. A refusal is said beside the field it is about, by HR's code. The quarters of a day are named as HR names them: in Korean "오전 전반 반반차" to "오후 후반 반반차", in English "Early-morning quarter" to "Late-afternoon quarter", in the form and in the threads and the channels alike.

- [`16f22aa`](https://github.com/skillcdn/console-plugins/commit/16f22aa4ad86c51db9d2db7abcfcf06e8d9d8f03) Thanks [@samo-lucid](https://github.com/samo-lucid)! - `status` says the next thing to do to set the messenger up, a step at a time: `next` is the first not done of a public address, the configuration token, the app, its installation, HR's role `hr` for the messenger (without which the shortcut works and no thread is begun), people with no email in the console (`noEmail` counts them) and a route, else `ready`; `text` says it in the caller's language, and the Connection page says it at its top. The README's "Enabling it" says beforehand what an installer has to decide or prepare: the app's names and icon, that installing the app is a person's step within fifteen minutes in the browser signed in to the console, how people are matched by their work email and what to do for those with none, which channels take a route, that the skill can be read before enabling, and that a secret is typed unseen at the terminal, never through an agent.

## 0.1.1

### Patch Changes

- [`fe020bd`](https://github.com/skillcdn/console-plugins/commit/fe020bd2eb13de7ef76be554efdeb75765aae1cf) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The names the app shows in Slack, the leave shortcut's among them, are in the language of whoever connects it unless they choose another. 0.1.0 took the first of the console's languages, which is English on every console, so that a Korean workspace got "Request leave" unless 한국어 was chosen on the Connection page. A route reads in the language of whoever adds it unless they choose, and someone the console's pages have not seen yet reads the app's language, as do the problems the hourly job notes. An app made with 0.1.0 keeps its language: choose another on the Connection page and update the app.

- [`d56413d`](https://github.com/skillcdn/console-plugins/commit/d56413d097d4a478297b2882b474601af7956e68) Thanks [@samo-lucid](https://github.com/samo-lucid)! - Reads HR 0.3.0 as it reads 0.2: HR 0.3.0 changed how approved leave is cancelled, each kind by its own rule, kept its events and the option keys of its decisions, and only added to its api, so the leave shortcut and the threads go on with either. The Connection page names the versions read as `>=0.2.0 <0.4.0`.

- [`343c428`](https://github.com/skillcdn/console-plugins/commit/343c428e0b29adeeb3ca44244575e0324c5ac3f5) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The connection page and the manifest say of a secret the console took from Slack's answer that it was received and stored (Korean "받아 저장"), where "sealed" read oddly in Korean; the English says "Received from slack.com", as the console's own settings page does.

## 0.1.0

### Minor Changes

- [`8783476`](https://github.com/skillcdn/console-plugins/commit/87834761131f76f95b641ba7c5f02fa6b5a3541b) Thanks [@samo-lucid](https://github.com/samo-lucid)! - The first version of Messenger, built for console 0.4.6 or later: what the console's plugins have for people, told in Slack, and what people do there brought back. Whoever holds the role `messenger` connects the workspace's Slack from the Connection page, with the app configuration token and its refresh token, which an administrator pastes once: the plugin makes the app, the console seals its secrets, and someone who may install apps installs it from Slack's own page. People are matched to their accounts by email, within the hour and every day. Disconnecting uninstalls the app and deletes it, so that the next connection may be another workspace, as from one kept for trying the plugin to the organization's own. For HR 0.2: a shortcut that opens the leave form in Slack, for the presser's own leave; each request threaded with the person and whoever decides, approved or rejected with a button that answers the console's decision for whoever pressed it, on their plate alone; approved leave told to the channels the Routes page names, in the person's name, and struck through when cancelled. The deployment needs a public https address Slack can reach, and outbound https to slack.com and hooks.slack.com; an administrator turns on `plugins:hr` and grants the messenger HR's role `hr` for the threads.
