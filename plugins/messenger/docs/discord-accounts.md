# Discord accounts

A page of the messenger's design, whose rows are in the [README](../README.md#the-design): whose an account at Discord is and how that is proven, for a person and for an agent account's bot, what the console is told of it, the roles it brings, and who is linked.
The application, the servers and the rest of Discord's side are on [discord](discord.md).
Read it before you change `discord-link`, `discord-unlink`, `discord-bot`, `discord-account`, `discord-people`, the endpoint `discord-oauth`, `discord/accounts.ts`, `discord/roles.ts`, `discord/notices.ts`, a notice of the manifest, the page My Discord account or the Discord part of the People page.

## Link one's account at Discord

Who starts it: every member, on My Discord account or through their agent; the messenger role drops anyone's link.

A bot reads no member's address at Discord, so nobody is matched by email: a link is written by a sign-in at Discord that came back to the person who began it, and by nothing else.

The command `discord-link`:

- Answers an address at Discord (`/oauth2/authorize`) that asks who one is and no more (`identify`), with a state that is random, theirs alone, good once and for ten minutes, and a proof key (PKCE, S256).
  The state's digest and the key are kept in `discord-states`, one sign-in begun at a time.
- Linked already, it reads the roles again and gives what is missing, for someone who joined a server since, or left one and came back.
- Refused for an agent account (`agent_account`), and until the application is read and its client secret set (`not_connected`).

The endpoint `discord-oauth`, a person's (`auth: "person"`), which the browser comes back to signed in to the console:

- A return is taken only where its state was given to the person who came back, is not past its ten minutes and was never spent; it is spent on the version read, whatever comes of it.
  A return someone else was led to opens nothing, and spends nothing.
- The code is exchanged with the client secret in the form and the proof key; the console seals the token under the person's id (`discordUserToken`, to expire in ten minutes) before the plugin reads the answer, and withholds the one that would renew it.
- The token is used once, to ask Discord whose it is (`GET /users/@me`), then revoked at Discord and forgotten; a bot's account links nobody.
- One account for one member and one member for one account: an account that is another member's is refused (`taken`), as is a second account for one member (`linked_already`).
- The link is kept in `discord-links` with the account's id and the name it goes by, said to the console and given its roles, and the browser goes on to My Discord account.

The command `discord-unlink` drops one's own link, or for the messenger role anyone's by login: the roles the plugin gave are taken back, the console told, the record put away.
Where Discord refuses taking one back, the link is dropped all the same and the answer names the servers someone takes it in by hand; where Discord did not answer, the link stands and is dropped again.
The hook `console:person.deactivated` drops the link of a member who left, and the hour that of one whose event was missed.
The query `discord-account` answers one's own: the account, whether a link can be begun, and in each accepted server whether the role is theirs (`given`), waits until the account joins (`waiting`) or until whoever keeps the server lets the bot give it (`blocked`), or is none (`none`).
Beside each server it says the invite whoever keeps the messenger named for it ([discord](discord.md#accept-a-discord-server-the-bot-is-in)), to a person and never to an agent account, whose bot is added and not invited.
My Discord account shows it as the way in to whoever is not in the server yet, before they link and while their role waits, and `discord-link` says it in words beside a role that waits.

Tests: `discord/links.test.ts`, "discord-link", "a sign-in's return", "discord-unlink", "a member who left" and "discord-account", the last of which holds the way into a server.

## Link an agent account's own bot at Discord

Who starts it: an agent account, as itself.

An agent account's account at Discord is a bot, which signs in nowhere, so it proves itself by an act only it can do.

The command `discord-bot`:

- `--bot <id>` says which bot is the account's own: refused where it is no bot at Discord (`not_a_bot`) or another member's already (`taken`).
  The plugin writes a message in the entrance channel of an accepted server, the first that names one or the one `--server` names, which names the account and the bot and wakes nobody (`allowed_mentions` empty), and keeps it in `discord-proofs` for fifteen minutes, one open at a time.
- The agent leaves ✅ on that message with its bot's own token, which the plugin never sees: the command answers the call to make.
- `--confirm` reads the marks on the message, a hundred at a time and five pages at the most, for that bot's id and no other; found, the link is written as a person's is, the message taken down.
  No mark yet is `not_marked`; no proof open, one past its time, or a message someone deleted is `no_proof`.
- A person is refused (`not_agent`): they sign in.
- Asked with neither, as an account does that follows the notice below, it says how a linked account stands, and to one not linked what to say next and how an account with no bot at Discord closes the notice (`no_bot`).
- The message of a proof nobody confirmed is taken down with the hour.

To an agent account `discord-account` also says the agents' channel of each server, which it gives its runner as the channel to open threads in.

Tests: `discord/bot.test.ts`; `discord/notices.test.ts`, "discord-bot, asked with nothing".

## Tell the console whose each Discord account is

Where an administrator turned `people:accounts` on.

Who starts it: the console, with every link written or dropped, every hour with `keep`, and when a server is accepted or taken away.

`discord/accounts.ts`, as [Slack's are told](accounts.md#tell-the-console-whose-each-slack-account-is):

- A link is said with `ctx.console.accounts.put` under every server an administrator of the console answers for, having accepted it and administering still, whether the account has joined that server or not: an id at Discord is the same in every server.
- A link dropped is taken back under every server kept.
- Every hour what the console keeps of each server is brought to the live links; of a server that waits, that went, or whose accepter administers no more, everything said is taken back.

`discord/roles.ts`, the roles:

- In each accepted server a link is given the role the server names for its kind, when it is written, when its holder asks again (`discord-link`, `/link`), and every hour.
- What the account holds is read before a role is given (two calls): one it holds already was someone's giving by hand, is kept on the link as that (`byHand`), and is never taken back; only what the plugin gave is.
- Asked again by its holder, what is kept as given is read afresh, since Discord says nothing of who leaves a server and comes back without their roles; `/link` brings the server it was typed in alone, in the seconds Discord gives an answer.
- An account that has not joined a server waits, and is tried again every hour, the longest untried first, forty calls an hour at the most; one link is always begun, and where Discord asks to wait the rest is the next hour's, with what was given kept.
- Where the bot may not give a role, its own standing below it or lacking Manage Roles, or where the role is gone, the server says so on the Connection page until the role is given, another is named or nobody waits for it.

Tests: `discord/roles.test.ts`; `discord/keep.test.ts`, "what the hour brings to Discord"; `discord/links.test.ts`, "a sign-in's return".

## Ask whoever has not linked

Who starts it: the console, which shows a notice on the front page of whoever it stands for and tells them of it once; the plugin says when each stands.

A link is made by its holder alone, so somebody who does not know of it is never linked: the manifest declares two notices (the contract's `docs/specs/plugins/notices.md`), both kept to the capability `outbound:discord.com`, so that a console without Discord shows neither.

- `discord-account`, "Link your Discord account", leads a person to My Discord account.
  It names no command, so no agent account is shown it.
- `discord-bot`, "Link your bot at Discord", gives an agent account the command `discord-bot`.
  It names no page, so no person is shown it.

Both carry Discord's symbol (`image`), so that whoever is asked sees at a glance where the account is: the file `src/web/discord.svg`, as Discord's brand page gives it, on a square canvas and otherwise untouched.
It is Discord's, and its guidelines ask that it stand only where Discord is named, as both notices name it, and never recoloured or redrawn.
Where the picture does not come, the console shows the icon beside it (`glyph`).

`discord/notices.ts` says when each stands, and nobody is asked what they cannot do:

- A person is asked while a server is accepted and a sign-in can be begun and come back: the application read, its client secret set, and the address a sign-in returns to among those Discord has for it, without which Discord refuses the person at its own page.
- An agent account is asked while an accepted server has a place for its bot: a role for agent accounts or the agents' channel, and the entrance a bot proves itself in.
  Elsewhere a bot would be linked to no effect, and an account that has none would be asked for nothing.
- Whoever is linked is said first (`clear` with `people`, five thousand a call), and the notice shown after: shown first, the console would tell them of what they have done.
- A link written is over for its holder at once; one dropped stands for them again, and is told a second time to nobody.
  The console keeps for whom a notice is over while it stands for nobody too, so a link dropped is said whoever is asked at that moment, and of someone who left the console, who is asked should they come back.
- Where nobody of a kind can link any more, the last server waiting again or taken away, its notice is over for all.
- All of it is said again with a server accepted, named or disconnected, with `discord-connect`, and every hour with `keep`: each word may be said again to no effect, and the hour mends whatever a call missed.
- A console that refuses the word costs the link, the server or the hour nothing: it is logged by its code and said again with the hour.

Whom a notice is for, who joined since, the telling and the closing are the console's.
What it tells under the kind `plugin` the messenger sends on to Slack as it does any other ([notices](notices.md#what-a-plugin-has-to-say)), so that a member who reads Slack is asked there too.

Tests: `discord/notices.test.ts`.

## See who is linked at Discord

Who starts it: the messenger role, on the People page or with `discord-people`.

The query `discord-people`: each linked member by name, a person or an agent account, the account's id and name at Discord, since when, and in how many of the servers that name a role for them the role is theirs; fifty unless told otherwise.

And who is not (`unlinked`, with `unlinkedTotal`), by name and login, people before agent accounts and as many at the most: every active member the front page asks, by the rule [above](#ask-whoever-has-not-linked), and so nobody of a kind that cannot link now, nor anyone who left.
The People page lists them under the links, so that whoever keeps the messenger sees who is left without holding the links against the console's people.

Tests: `discord/links.test.ts`, "discord-people".
