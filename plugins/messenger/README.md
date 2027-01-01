# Messenger

The plugin of the SkillCDN Console that tells people, where they already are, what the console's plugins have for them, and brings back what they do there ([ADR-0008](../../docs/adr/messenger.md)).
Slack first, an adapter inside the plugin; Discord beside it where an organization turns it on ([ADR-0033](../../docs/adr/messenger.md)): whose each account there is, told to the console and given the server's role, and what the console tells a member, in the one of the two they are told in ([ADR-0035](../../docs/adr/messenger.md)).
For HR: one shortcut in Slack and one command at Discord, 휴가 (Time off), whose form requests leave and cancels the person's upcoming leave, and in Slack each request threaded with the person and whoever decides, approved or rejected with a button that answers the console's decision for whoever pressed it;
approved leave told to the channels an organization chooses, in the person's name ([ADR-0009](../../docs/adr/messenger-messages.md)), struck through when it is cancelled.
One app, installed in each Slack workspace that takes it, a console holding the projects of several teams each in a workspace of its own ([ADR-0014](../../docs/adr/messenger.md)).
And what the console tells each member of, sent on to them in a direct message:
the console decides who is told of a task given, ready, up for their verdict or back from review, moved, changed, commented or put away, a comment that names them, a run of theirs it ended for silence, a decision waiting or answered, an agent account that stopped, runs again or moves,
what a plugin has to say to them, what the console itself finds broken, about to end or mended and, an administrator, who came in, and the messenger sends that on to whom it told, each choosing which of it reaches them, and where ([ADR-0017](../../docs/adr/messenger.md)).
Whoever holds the role `messenger` keeps it; everyone chooses what reaches them on a page of their own or through their agent, and otherwise meets it in Slack or at Discord.

The contract is `docs/specs/plugins.md` of the console's repository, shipped in `node_modules/@skillcdn/console/docs/specs/plugins.md`; what this repository asks on top is [docs/guide/conventions.md](../../docs/guide/conventions.md).

## The design

The table the code is read against, a row per thing the messenger does.
A row's last cell names the page of [`docs/`](docs/) and the section that says the rest: how it works, what it refuses and, on the line that begins `Tests:`, the tests that prove it.

| Row | Who starts it | What it is | Where it is said |
|---|---|---|---|
| Connect Slack: the app made from the plugin's manifest, or brought up to date | the messenger role, on the Connection page or with `slack-connect` | the command `slack-connect` | [connection](docs/connection.md#connect-slack) |
| Install the app in a workspace | the messenger role gives a link; someone who may install apps in the workspace opens it | the command `slack-install`, the endpoint `slack-oauth` | [connection](docs/connection.md#install-the-app-in-a-workspace) |
| See how the connection stands, and what is left to set up | the messenger role | the query `slack-status` | [connection](docs/connection.md#see-how-the-connection-stands) |
| Accept a workspace that installed the app; say which workspace a project is told in | an administrator of the console accepts; the messenger role says the rest | the command `slack-workspace` | [connection](docs/connection.md#accept-a-workspace-that-installed-the-app) |
| Send a test; take a workspace away, or everything to start again | the messenger role | the commands `slack-test` and `slack-disconnect` | [connection](docs/connection.md#send-a-test) |
| Keep the configuration token, the app's manifest and the workspaces current | the console, every hour | the job `keep` | [connection](docs/connection.md#keep-the-configuration-token) |
| Tell the administrators, on the console's front page, of a connection that broke | the console shows it and tells of it once; the plugin says when it stands, every hour with `keep` and with every command that mends or breaks one | the manifest's notice `disconnected`, `disconnected.ts` with `ctx.console.notices` | [connection](docs/connection.md#tell-the-administrators-of-a-connection-that-broke) |
| The leave shortcut in Slack, present while HR is, and the leave command at Discord, while HR has a kind of leave to ask for | the console, when HR is enabled, disabled or upgraded | the hooks `console:plugin.enabled`, `console:plugin.disabled`, `console:plugin.upgraded` | [routes and leave](docs/routes-and-leave.md#the-leave-shortcut) |
| Match people to their Slack accounts by email | the console, within the hour of a workspace's installation, then every day; the messenger role, with `slack-match` | the job `match`, the command `slack-match`, the hooks `console:person.email_changed`, `console:person.reactivated` and `console:person.deactivated` | [accounts](docs/accounts.md#match-people-to-their-slack-accounts-by-email) |
| Tell the console whose each Slack account is, where an administrator turned `people:accounts` on | the console, with every matching, every hour, and when a workspace is taken away | `accounts.ts`, with `ctx.console.accounts.put` | [accounts](docs/accounts.md#tell-the-console-whose-each-slack-account-is) |
| See who is matched, and why the others are not | the messenger role | the query `slack-people` | [accounts](docs/accounts.md#see-who-is-matched) |
| Connect Discord: the organization's application, read by its bot's token | the messenger role, on the Connection page or with `discord-connect` | the command `discord-connect`, the query `discord-status` | [discord](docs/discord.md#connect-discord) |
| Accept a Discord server the bot is in; say its roles, its entrance, its invite and its agents' channel | an administrator of the console accepts; the messenger role says the rest | the command `discord-server`, the query `discord-choices` | [discord](docs/discord.md#accept-a-discord-server-the-bot-is-in) |
| Link one's account at Discord, or drop the link | every member, on My Discord account or through their agent; the messenger role drops anyone's | the commands `discord-link` and `discord-unlink`, the endpoint `discord-oauth`, the query `discord-account` | [discord accounts](docs/discord-accounts.md#link-ones-account-at-discord) |
| Link an agent account's own bot at Discord | an agent account, as itself | the command `discord-bot` | [discord accounts](docs/discord-accounts.md#link-an-agent-accounts-own-bot-at-discord) |
| Tell the console whose each Discord account is, and give each the role its server names | the console, with every link, every hour with `keep`, and when a member leaves | `discord/accounts.ts` with `ctx.console.accounts.put`, `discord/roles.ts` | [discord accounts](docs/discord-accounts.md#tell-the-console-whose-each-discord-account-is) |
| Answer what Discord sends: its check of the address, the server's commands, and what is pressed in a message | Discord; anyone in a server the bot is in; a member told there | the endpoint `discord` | [discord](docs/discord.md#answer-what-discord-sends) |
| Ask whoever has not linked an account at Discord, on the console's front page | the console shows it and tells of it once; the plugin says when it stands, with every link, every server accepted, named or taken away, `discord-connect`, and every hour with `keep` | the manifest's notices `discord-account` and `discord-bot`, `discord/notices.ts` with `ctx.console.notices` | [discord accounts](docs/discord-accounts.md#ask-whoever-has-not-linked) |
| See who is linked at Discord, and who is asked to and has not | the messenger role | the query `discord-people` | [discord accounts](docs/discord-accounts.md#see-who-is-linked-at-discord) |
| Say which kinds go to which channel, in which language, under whose name | the messenger role, on the Routes page | the commands `route` and `unroute`, the queries `routes` and `channels` | [routes and leave](docs/routes-and-leave.md#say-which-kinds-go-to-which-channel) |
| Request leave from Slack | a matched person, with the shortcut | the endpoint `slack` | [routes and leave](docs/routes-and-leave.md#request-leave-from-slack) |
| Cancel one's leave from Slack | a matched person, with the same shortcut | the endpoint `slack` | [routes and leave](docs/routes-and-leave.md#cancel-ones-leave-from-slack) |
| Request and cancel leave from Discord | a person with an account linked there, with `/time-off` | the endpoint `discord`, `discord/leave.ts` | [routes and leave](docs/routes-and-leave.md#request-and-cancel-leave-from-discord) |
| Approve or reject from Slack | a matched person, with a button | the endpoint `slack` | [routes and leave](docs/routes-and-leave.md#approve-or-reject-from-slack) |
| Answer from Slack a decision told at once | a matched person, with a button of the message that told them of it | the endpoint `slack` | [decisions](docs/decisions.md#answer-from-slack-a-decision-told-at-once) |
| Answer from Discord a decision told at once | a member with an account linked there, with a button of the message that asked them | the endpoint `discord` | [discord messages](docs/discord-messages.md#answer-from-discord-a-decision-told-at-once) |
| Tell a request's thread | the console, on HR's events | the hooks `plugin:hr:leave-requested` and the seven after it | [routes and leave](docs/routes-and-leave.md#tell-a-requests-thread) |
| Tell whoever asked what became of it, at Discord | the console, on HR's events | the same hooks, `tellOfLeave` in `notices.ts` | [routes and leave](docs/routes-and-leave.md#tell-whoever-asked-at-discord) |
| Tell the channels of approved leave, and strike it through when cancelled | the console, on HR's events | the routes of `hr:leave-approved`, in Slack and at Discord (`discord/channels.ts`) | [routes and leave](docs/routes-and-leave.md#tell-the-channels-of-approved-leave) |
| Send on to a member what the console told them of | the console, on the boards' events | the hooks `console:task.created`, `console:task.updated`, `console:task.moved`, `console:task.commented`, `console:task.archived`, `console:run.ended`, `console:decision.raised`, `console:decision.addressed` and `console:decision.answered` | [notices](docs/notices.md#send-on-to-a-member-what-the-console-told-them-of) |
| Send on that a member was put in a project, and that notes wait on the skills they keep | the console | the hooks `console:project.member_added` and `console:workspace.notes_waiting` | [notices](docs/notices.md#what-happened-by-the-kind) |
| Send on what a plugin has to say to a member | the console, on an event of no project | the hook `console:plugin.notified` | [notices](docs/notices.md#what-a-plugin-has-to-say) |
| Send on what the console tells itself: what broke or is about to end, that it is mended, who came in, and an agent account that stopped, runs again or moves | the console, on events of no project | the hooks `console:workspace.notified`, `console:agent.state_changed` and `console:agent.move_changed` | [notices](docs/notices.md#what-the-console-tells-itself) |
| Remove what is kept of a member who was erased | the console, as an administrator erases them, and every hour for whoever it has no more | the hook `console:person.erased`, the job `keep`, `erased.ts` | [accounts](docs/accounts.md#remove-what-is-kept-of-a-member-who-was-erased) |
| Tell a member in one messenger, Slack where they have both and chose nothing, and at Discord in Discord's own shape | with everything the messenger sends on to a member | `messengersOf` in `notices.ts`, `discord/direct.ts`, `discord/message.ts` | [discord messages](docs/discord-messages.md#which-messenger-tells-a-member) |
| Send the day's message | the console, every five minutes | the job `day` | [notices](docs/notices.md#send-the-days-message) |
| Choose what of it reaches one, where and when | every member (`defaultRole`), on My messenger notifications or through their agent | the command `notify`, the query `notices`, a message's button | [notices](docs/notices.md#choose-what-of-it-reaches-one) |
| See where a project is told | every member, through their agent | the query `project-notices` | [notices](docs/notices.md#see-where-a-project-is-told) |
| See what was sent, passed over or failed, and why | the messenger role | the query `activity` | [delivery](docs/delivery.md#see-what-was-sent) |
| An agent knows how | whoever holds a role, through their agent | the skills `messenger`, `my-notifications`, `discord` and `my-discord`, proven by `skills.test.ts` | [the skills](skills/) |

Beside the rows:

- The collections, the roles, the board, the settings and the pages: [records](docs/records.md).
- The capabilities ([records](docs/records.md#capabilities)): `people:read`, `people:read:all`, `people:read:email`, `people:act`, `projects:read`, `board:read`, `events:console`, `notifications:read`, `events:plugins`, `jobs`, `endpoints`, `outbound:slack.com`, `outbound:hooks.slack.com` and, optional, `outbound:files.slack.com`, `outbound:discord.com`, `people:accounts` and `plugins:hr`.
- HR, as the messenger reads it: [routes and leave](docs/routes-and-leave.md#hr-as-the-messenger-reads-it).
- What every hook that sends holds to: [delivery](docs/delivery.md#a-delivery-is-at-least-once).

### Who reads what

Every door the plugin's data leaves by ([conventions](../../docs/guide/conventions.md#who-reads-what)).
`src/server/readers.test.ts` holds the records and the words to the code.
An administrator reads every record, as the console has it.
What goes through each door, and why, is with [the records](docs/records.md#what-goes-through-each-door-and-why).

| Door | Open to |
|---|---|
| Records of `apps` | an administrator alone |
| Records of `connections` | an administrator alone |
| Records of `routes` | an administrator alone |
| Records of `links` | an administrator alone |
| What the console is told of an account, with `people:accounts` | the console; through it an agent account's runner, and whoever reads the workspace's feed |
| Records of `threads` | an administrator alone |
| Records of `deliveries` | an administrator alone |
| Records of `preferences` | one's own: `member` |
| Records of `waiting` | one's own: `member` |
| Records of `silences` | an administrator alone |
| Records of `limits` | an administrator alone |
| Records of `asked` | an administrator alone |
| Records of `discord-apps` | an administrator alone |
| Records of `discord-servers` | an administrator alone |
| Records of `discord-links` | an administrator alone |
| Records of `discord-states` | an administrator alone |
| Records of `discord-proofs` | an administrator alone |
| Records of `discord-asked` | an administrator alone |
| Records of `discord-routes` | an administrator alone |
| Records of `discord-posts` | an administrator alone |
| Words given to `slack-connect` | kept: `app-name`, `bot-name`, `icon` |
| A person named by login | `messenger`: anyone of the workspace, in `slack-match` and `discord-unlink` |
| The query `activity` | `messenger` |
| The queries `slack-status`, `slack-people`, `routes`, `channels`, `discord-status`, `discord-choices`, `discord-people` | `messenger` |
| The queries `notices`, `project-notices`, `discord-account` | `member` |
| The events | nobody |
| A direct message | whom the console told of the event |
| Whose an account in Slack or at Discord is, by its mention | whoever is sent a message that names that person, in a workspace or a server both are in |
| A request's conversation in Slack | the person, and whoever its line asks |
| A Discord server's invite | every member who is a person, as the role `messenger` named it |
| The notices `discord-account` and `discord-bot` | each member of themselves alone, and they say nothing of anyone |
| The notice `disconnected` | the administrators of the console: which workspace or server is broken, by its name |
| A bot's proof in a Discord server's entrance channel | everyone who reads that channel |
| The agents' channel of a Discord server | whoever holds the server's role for agent accounts |
| A channel of a route | everyone in the channel, as the role `messenger` chose it: never one shared with another organization in Slack, nor at Discord one everyone in the server reads, unless that role said they may |

## Where things are

| Path | What |
|---|---|
| `console-plugin.json` | The manifest: what the plugin is and asks, as data, in English and Korean |
| [`docs/`](docs/) | The pages of the design, a page a subject: `connection.md`, `accounts.md`, `routes-and-leave.md`, `notices.md`, `decisions.md`, `delivery.md`, `discord.md`, `discord-accounts.md`, `discord-messages.md`, `records.md`, `deployment.md` |
| `src/shared/contracts.ts` | The shapes the queries answer and the pages read |
| `src/server/index.ts` | The server module: `definePlugin` as its default export; everything exported by name for the tests |
| `src/server/collections.ts`, `store.ts`, `access.ts`, `people.ts`, `words.ts` | The records and the reads of them; who may do what; the people's languages; the words the module puts in front of people, in English and Korean |
| `src/server/connection.ts`, `oauth.ts`, `address.ts`, `upgrades.ts` | The connection: the app, its installations and their return, the workspaces, the status, the token renewed and the manifest kept; the records brought from one data version to the next |
| `src/server/disconnected.ts` | What broke, of Slack's workspaces and of Discord, and the notice that says so to the administrators |
| `src/server/matching.ts`, `accounts.ts`, `erased.ts`, `routes.ts`, `activity.ts`, `hooks.ts`, `jobs.ts` | The matching, what the console is told of it, what is removed of a member who was erased, the routes, what was sent, the hooks and the jobs |
| `src/server/notices.ts` | What the console told a member of, sent on as they choose: whom the console told read from each event, the choice, the message of the day |
| `src/server/answers.ts` | A decision answered from a message, for whoever pressed, the same from either messenger |
| `src/server/slack/` | The adapter: Slack's Web API over `ctx.fetch`, the manifest, the signature, the blocks, the payloads, the endpoint |
| `src/server/discord/` | Discord's side: its HTTP API over `ctx.fetch`, the signature, the application, the servers, the links and their proofs, the accounts told, the roles, the direct messages and how they read, the channels, the leave asked for there, the endpoint, the hour's part, its records and its words |
| `src/server/integrations/hr/` | What the messenger knows of HR: its contract as read here, the form, the request from either messenger, the thread |
| `src/server/test-fakes.ts` | For the tests alone: a Slack, a Discord, an HR and a console around the plugin |
| `src/web/index.ts`, `words.ts`, `ui.ts`, `pages/`, `index.css` | The web bundle: the pages, in the person's language, speaking to the console through the bridge alone |
| `src/web/discord.svg` | Discord's symbol, which is Discord's, for the notices that ask for an account there ([discord accounts](docs/discord-accounts.md#ask-whoever-has-not-linked)) |
| `skills/`, `SKILLCDN.md` | The skills an agent reads: keeping the messenger (`messenger`) and Discord's side of it (`discord`), choosing what reaches its person in a messenger (`my-notifications`), and linking an account at Discord (`my-discord`) |
| `build.mjs` | The build: the server module, the web bundle, its stylesheet and Discord's symbol into `dist/`, and beside them whose code they hold, with its licenses (`THIRD-PARTY-NOTICES.txt`) |

## Enabling it

What the administrator and whoever keeps the messenger do, which the hand-over task quotes.
Read the skill first: the package ships it (`skills/messenger/SKILL.md`), and the console serves an installed plugin's skills to an administrator before it is enabled (`console plugin messenger skills`).

1. Consent to the capabilities, each read as its sentence, and turn on the optional ones the organization wants ([records](docs/records.md#capabilities), which says what each asks of whoever turns it on):
   `plugins:hr` where HR is installed, `people:accounts` where agent accounts are to be told who wrote to them, `outbound:files.slack.com` where pictures are to reach Slack, `outbound:discord.com` where it uses Discord.
   A version that asks a capability the install was not consented to waits, disabled, until an administrator consents again: coming from 0.6, that is `notifications:read`.
2. No board project.
   Place it on every project whose people are to be sent what the console tells them, all of them unless some are named: nothing of a project the messenger is not on reaches a messenger ([notices](docs/notices.md#choose-what-of-it-reaches-one) says what each member is told).
3. Grant HR's role `hr` to the messenger, which the enable form offers and the plugin's page lists as what it asks of HR; without it the shortcut works and no thread is begun.
   Enabled before HR, the messenger is not asked again when HR comes: grant it on the plugin's page then.
4. Grant the role `messenger` to whoever keeps it.
5. At api.slack.com/apps, under "Your App Configuration Tokens", generate a token for the workspace.
   An administrator puts its access token in `slackConfigToken` and its refresh token in `slackConfigRefreshToken`, on the plugin's settings page or with `console plugin messenger secret <name>` at their own terminal, which takes the value typed unseen; never on a command line, through `echo` or through an agent.
   The other three secrets are sealed by the console from Slack's answers; nothing else is pasted.
6. Whoever holds `messenger` does the rest, a step each on [connection](docs/connection.md#setting-slack-up): how the app looks, the app made, installed and accepted, the matching, the routes.
7. Where the organization uses Discord, its steps are on [discord](docs/discord.md#setting-discord-up): an application made at Discord, two secrets pasted by an administrator, the bot added to the server, the server accepted, its roles named, and each member's account linked.

`slack-status` says what is left, one step at a time (`next`, with `text` in the caller's language), and the Connection page says it at its top: setting up is done when it says it is ready; `discord-status` says the same of Discord.

## What the deployment must provide

- A public address over https (`PUBLIC_URL`) that Slack can reach: Slack posts the presses to the endpoint `slack` and sends the installer back to `slack-oauth` under it.
- Outbound https to `slack.com` and `hooks.slack.com`, to `files.slack.com` where pictures are sent, and to `discord.com` where Discord is on, which posts to the endpoint `discord` and sends a person back to `discord-oauth` at the same public address.
- `AUTH_SECRET`, which the console seals the secret settings with.
- Console 0.9.0 or later, before 0.10.0, as the manifest's `console` says: the first that waits out itself what broke or is about to end, and hands a plugin what it tells of it in its own words (`console:workspace.notified`).

What a console of the line answers beside, what an upgrade of the records does, what was measured on a real Slack workspace since the first release and what is not measured yet: [deployment](docs/deployment.md); what was not seen at a real Discord: [discord](docs/discord.md#not-seen-at-a-real-discord-yet).
