# Connection

A page of the messenger's design, whose rows are in the [README](../README.md#the-design): the Slack app, its installation in a workspace, the workspaces and the projects told in each, the status, a test, taking a workspace away, the hourly job that keeps them current, the notice of a connection that broke, and what whoever keeps the messenger does to set Slack up.
Read it before you change `slack-connect`, `slack-install`, `slack-workspace`, `slack-test`, `slack-disconnect`, `slack-status`, the endpoint `slack-oauth`, the job `keep` or the Connection page; Discord's part of the page and of the job is on [discord](discord.md).

## Connect Slack

The app made from the plugin's manifest, its client and signing secrets sealed by the console from Slack's answer, and the legacy verification token Slack answers beside them withheld, kept nowhere and read by nothing (`withhold`); or the app brought up to date.

Who starts it: the messenger role, on the Connection page or with `slack-connect`.

The command `slack-connect`:

- `apps.manifest.create` with the configuration token, or `apps.manifest.update`, and an installation link as `slack-install` gives one.
- The names the app shows, the shortcut's among them, in the workspace's language where an administrator set one, else in the language of whoever connects it, unless they choose (the console's `languages` is what the console speaks and says nothing of what the organization reads; its `language` with `languageSet` does).
- The app's name and its bot's as chosen (`--app-name`, 35 characters in any script; `--bot-name`, Latin letters, digits, spaces, `.`, `_` and `-`, since Slack makes the bot's handle from it and refuses a name it cannot), checked before Slack is asked and kept for the next app, else the language's own, and Slack's refusal of one said as a refusal of that name.
- The icon given to Slack with `apps.icon.set` as a public https address it fetches (`--icon`), once per address, and where the configuration token may not set it, the way to upload it on Slack's page.
- The bot's handle read back with `users.info` in each workspace once installed, and again when the bot is renamed.
- The client id kept as a plain field, since Slack puts it in addresses.
- An app whose secrets were not sealed taken away again.
- What the app said went wrong last taken off the Connection page once Slack takes the manifest, as an installation that completes takes it off; a `slack-connect` Slack refuses leaves it.

Tests: `connection.test.ts`, "connect"; "a problem of the app that is over".

## Install the app in a workspace

Who starts it: the messenger role gives a link (`slack-install`, the Connection page); someone who may install apps in the workspace opens it, with or without an account on the console.

The command `slack-install`:

- A state of its own, random, good once within a day, twenty kept at most.
- Slack's page opened from the press (`frame.open`), or the link handed over.

The endpoint `slack-oauth` (a webhook's, the state alone checked and spent):

- The state spent on the version read, so that two returns of one link cannot both use it, the code exchanged with the client secret in the body, the bot's token sealed under the workspace's id (`key: "$.team.id"`), refused for a whole Enterprise Grid organization (`no_key`) and past the workspaces kept (`too_many`).
- A workspace connected already stays so and the browser goes on to the app in Slack (`app_redirect`).
- Any other waits (`pending`), matched to nobody and told nothing, until an administrator of the console accepts it ([ADR-0016](../../../docs/adr/messenger.md), [ADR-0025](../../../docs/adr/messenger.md)), whoever installed it told so in a line in the app's language, as they are why an installation did not complete.

A workspace other than the app's own takes it once its distribution is turned on, by hand on Slack's page, which the Connection page and `slack-connect` point to.

Tests: "an installation's return"; "install".

## See how the connection stands

Who starts it: the messenger role.

The query `slack-status`:

- The console's address and whether Slack can reach it, each secret as the console says it, the app, its names and icon, each workspace it is installed in with its handle, its people matched and its bot token as the console says it, the projects by name where there are several to tell them in, the newest installation link still good and Slack's page of distribution, HR and the role asked of it.
- What broke, as [below](#tell-the-administrators-of-a-connection-that-broke) (`broken`).
- The next thing to do, the first not done of the address, the configuration token, the app, its installation, HR's role, people with no email and a route, as a code and a line in the caller's language (`next`, `text`), which the Connection page says at its top.

Tests: "status".

## Accept a workspace that installed the app

Who starts it: an administrator of the console accepts; the messenger role says the rest; on the Connection page or with `slack-workspace`.

The command `slack-workspace`:

- A waiting workspace accepted (`--accept`) by an administrator of the console alone, since its members' addresses then stand for the console's people, who press buttons, answer decisions and are told their work there.
- Whoever else keeps the messenger refused (`administrator_only`), `slack-status` and the Connection page telling them to ask one ([ADR-0025](../../../docs/adr/messenger.md)).
- Its people matched within the hour, the first accepted the default, whoever accepted it kept.
- One connected already accepted again by an administrator of the console alone, with `people:accounts` on, who answers for its accounts from then on.
- Or refused with `slack-disconnect --workspace`.
- A workspace made the default, told of every project no other names, or projects added to it (each taken from any other) or taken back to the default, on the page beside the workspaces where there are several.
  There a reader sees the projects they may see, and how many more there are.
- The messenger's record, never a setting of the console's per project.

Tests: "the default workspace and the projects told in each"; "an installation's return".

## Send a test

Who starts it: the messenger role.

The command `slack-test`: a direct message to the caller in a workspace they have an account in, or a channel of the workspace named, which says that it is a test.
It is sent when a workspace is first connected or when a person asks: a check after the console or a plugin was updated is `slack-status` and `activity`, which send nothing, so that an update tells nobody in Slack that it happened.

The command `slack-disconnect`:

- With `--workspace`, `apps.uninstall` with that workspace's token, the token forgotten (`ctx.secrets.forget`), its threads archived, since the bot's conversations are not written in again, its routes and accounts kept for the day it is installed there again, the default passed to the workspace connected first.
- Of a workspace that broke, only its being listed as broken is taken off.
- Without, every workspace so, then `apps.manifest.delete`, the app forgotten even where the token pasted since cannot delete it (the answer says to delete it on Slack's page).

Tests: "test and disconnect"; "an installation's return".

## Keep the configuration token

Who starts it: the console, every hour.

The job `keep`:

- The records of data version 2 brought to 3 where the console did not run the upgrade.
- The configuration token renewed with its refresh token when its age is unknown or less than four hours are left, both sealed again for twelve hours.
- The manifest written where its digest differs from the one wanted.
- Each workspace asked with `auth.test` whether it still has the app, its bot token moved under its id where it was kept from before (`ctx.secrets.move`), one that took the app away forgotten as `slack-disconnect --workspace` does, and kept as broken since then.
- Where `outbound:files.slack.com` is on, a workspace whose installation does not give `files:write` (the scopes Slack answers `auth.test` with) said to need the app installed again, as its problem on the Connection page.

The workspaces are asked whatever became of the token and the manifest: each is reached with a token of its own, and one that took the app away is not to be missed for as long as the configuration token cannot be renewed.

What goes wrong is said on the app or on the workspace, with its moment, for the Connection page: what Slack refused, in Slack's code.
A token Slack would not renew is said to have expired, for an administrator to paste a new one, and the word is taken back by the run that renews it, or by a `slack-connect` Slack takes.
A call the console ended before Slack answered (`plugin.timeout`, a call's ten seconds in all; `plugin.rate_limited`; `plugin.failed`) says nothing of Slack or of the token: it is logged with the console's code and done at the next run, and so is a renewal Slack asked to wait with.
The day's matching and the manifest written when HR comes or goes say nothing of such a call either.
Discord's part of the hour, where it is on, comes after Slack's: [discord](discord.md#what-the-hour-brings).

Tests: "the hourly job and HR's lifecycle", which ends a renewal, the manifest's writing, a workspace's check and a matching as the console ends a call, asks the workspaces where the renewal is refused, and renews a token said to be gone; "the upgrade of the records".

## Tell the administrators of a connection that broke

Who starts it: the console, which shows a notice on the front page of every administrator and tells them of it once; the plugin says when it stands.

A connection that broke is found by nobody who does not look: what is said on the Connection page is read by whoever keeps the messenger when they open it.
So the manifest declares one notice, `disconnected`, for the console's administrators, as a warning (the contract's `docs/specs/plugins/notices.md`), and each connection that broke is an item of it.

What is broken is what sends nothing until somebody acts, and nothing else (`disconnected.ts`):

- A Slack workspace whose bot token Slack takes no more, the app removed there or its token revoked, or whose token the console does not hold: `slack-<workspace id>`.
  `brokenAt` of its record says since when; it stands over the workspace's waiting to be accepted once the app is installed there again, since nothing is sent there until it is.
- The Discord application whose bot token is missing or refused, while a server is accepted for it: `discord`.
  One still being set up has nothing to lose, and an hour Discord itself fails says nothing of the token.
- An accepted Discord server its bot was put out of: `discord-<server id>`.

A call Slack or Discord asks to wait for, one nobody answered, another refusal, the app's configuration token, and a role or a command of a server that went wrong are none of these: they pass by themselves or stop one thing alone, and are said on the Connection page.

- The moment it broke is the notice's `occasion`: found broken every hour it is told once, and broken again it is news to whoever closed the last.
- It ends once the connection works again, by a check, an installation in a connected workspace or an acceptance, or once somebody gives it up: `slack-disconnect`, or `discord-server --leave`, of one that is broken takes it off the list, with nothing asked of Slack or Discord, which the app is out of already.
- `slack-status` and `discord-status` list each (`broken`), with why, since when and what brings it back in the reader's language, and the Connection page says them over everything else with the way to act on each.
  The notice leads there, to the one it is about, which stands first.
- The console tells of it under the kind `plugin`, which the messenger sends on as it does any other, so that an administrator with an account elsewhere reads it there; to the place that broke nothing goes.
- A console that refuses the word costs the hour or the command nothing: it is logged by its code and said again with the hour.

Tests: `disconnected.test.ts`; "asks each workspace whether it still has the app".

## Setting Slack up

What whoever keeps the messenger does once an administrator has done theirs, the steps after those of the README's [Enabling it](../README.md#enabling-it):

1. Decide how the app looks in Slack before it is made, since a bot renamed once the app is installed may keep its handle: the app's name, 35 characters in any script, 콘솔 or Console unless chosen;
   its bot's name, in Latin letters, digits, spaces, `.`, `_` and `-`, `console` unless chosen, from which Slack makes the handle, a number added where it is taken; and an icon, the public https address of a square image of 512 to 2000 pixels, which the plugin asks Slack to fetch and, where the configuration token may not, says where to upload by hand.
2. Whoever holds `messenger`, on the Connection page or with `slack-connect`: make the app with those names.
   Installing it is a person's: someone who may install apps in the Slack workspace opens the link `slack-connect` or `slack-install` gives, within a day, and approves; they need no account on the console.
   The workspace then waits on the Connection page until an administrator of the console accepts it there, or with `slack-workspace <id> --accept`, once they know it is theirs ([ADR-0016](../../../docs/adr/messenger.md), [ADR-0025](../../../docs/adr/messenger.md)); whoever keeps the messenger and administers nothing asks one.
   Another workspace takes the app once its distribution is turned on, once, on Slack's page of the app (Manage Distribution, Activate Public Distribution), and someone there opens a link of its own; `slack-workspace <id> --default` and `--add <project>` say which workspace each project is told in.
3. People are matched to their Slack accounts by the work email in the console's directory, in each workspace, within the hour of its installation and every day after.
   Whoever has none is listed by `console plugin messenger slack-people --state no_email`, and an administrator writes one with `console person email <login> <address>`; the console writes the address of whoever signs in with Google at their next sign-in.
4. On the Routes page, the channels told of approved leave: a public channel at once, a private one once the app is invited to it in Slack.
