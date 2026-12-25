# The deployment

What stands behind the README's [What the deployment must provide](../README.md#what-the-deployment-must-provide): what the console of the manifest's range answers that the messenger counts on, what an upgrade of the records does, and what was and was not measured on a real Slack workspace.
Read it before you change the manifest's `console` range or `dataVersion`, and before you say of something seen only by pressing in Slack that it works.

## The console it runs on

The README says the console the manifest asks for, and why that one.
A console of the 0.8 line answers a call on a plugin that waits for consent to its new version with a code of its own, `plugin.needs_consent`, which the messenger reads as HR being off.
From 0.8.1 it refuses a call whose secret holds no value to use with `plugin.secret_unset`, by which the bot token kept from before it was kept per workspace is found and moved; a console of 0.8.0 says that in words the messenger no longer reads, so the manifest asked for 0.8.1.
From 0.8.2 it shows on its front page the notices a manifest declares, tells of each once, and keeps a page to an optional capability; a console before refuses a manifest that names either, so the manifest asks for 0.8.2.
No console before runs this version, so what one of them did otherwise is said nowhere here.

## An upgrade of the records

An upgrade from data version 3 writes each member's choice in the shape of now, the kinds they turned off kept off, by the `migrate` role; a console that did not run it reads a record of before as it stands.
An upgrade from a messenger before data version 3 makes the one connection of before the app and its workspace, the default; the bot token kept until then is moved under its workspace by the upgrade where the deployment gives the `migrate` role the sign-in configuration, else by the first call to Slack that needs it, or the hourly job.

An upgrade from data version 5 writes on each Discord server that it names no invite yet; the hourly job does the same where the upgrade did not run.

## Measured on a real Slack workspace

Measured on a real Slack workspace since the first release:

- The configuration token, pasted with no expiry the console knows, renewed by the first hourly run.
- The form opening within the three seconds Slack allows.
- The accounts said to the console by the first matching after `people:accounts` was turned on, and an agent account's next wake naming the member who wrote and saying they supervise it.
- A comment on an agent account's task waking it once, by the console, with no direct message of the app's.

## Not measured yet

Not measured yet ([docs/roadmap.md](../../../docs/roadmap.md), "In progress"):

- An account of another organization in a shared channel.
- Whether an edit keeps the name and the picture a message was posted under.
- Whether adding or taking away the shortcut asks for the app to be installed again.
- Whether a bot renamed on an installed app gets a new handle.
- Whether the configuration token may set the app's icon.
- The second form of a cancellation and its answer within the three seconds.
- Whether closing it brings back the leave form drawn again.
- How long a configuration refresh token lasts.
- Whether a decision's pictures show in its message to whom it is sent, from a copy shared in no conversation, and how a WebP reads after it.
- Whether the pictures of a comment, a verdict and a run's closing words show in the message that says them, and how it reads with one in place of its line and one after the words: written from the console's contract and tried against the tests' own console and Slack, on no real workspace.
- How the form of an answer in one's own words reads.
- How the moment a usage limit resets reads in a direct message, which is Slack's own date markup, to a reader in another time zone and in each language.
- How the message of a run the console ended reads, which a console of one machine showed as far as the hook, the console telling the run's member under `ready` and the event kept in `deliveries`, and no further with no Slack to reach.
