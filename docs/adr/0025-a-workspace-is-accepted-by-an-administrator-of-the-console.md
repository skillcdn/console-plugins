# ADR-0025: A workspace is accepted by an administrator of the console

- Status: Accepted
- Date: 2026-12-09
- Supersedes point 2 of [ADR-0016](0016-a-workspace-installed-through-a-link-waits-until-whoever-keeps-the-messenger-accepts-it.md), as to who accepts; amends point 3 of [ADR-0021](0021-the-messenger-tells-the-console-whose-an-account-is-from-a-link-the-matching-wrote-and-nothing-else.md).

## Context

ADR-0016 let whoever keeps the messenger accept a workspace that installed the app through a link. ADR-0021 then held that letting a workspace's addresses tell agent accounts who wrote is an administrator's to allow, and left the rest with the keeper.

The rest is as much. Once a workspace is accepted, an account there whose address is a person's of the console is that person to the messenger. Through `people:act` it requests and cancels their leave and answers the decisions on their plate. Their direct messages, with the titles, questions and comments of their work, go to it. A keeper of the messenger, who need administer nothing, could make a link, install it in a workspace of their own making, give its accounts the addresses of the console's people and accept it.

## Decision

1. **Only an administrator of the console accepts a workspace that waits**, on the Connection page or with `workspace <id> --accept`, themselves or through their agent. Anyone else holding `messenger` is refused (`administrator_only`), and `status` and the page tell them to ask one.
2. **Everything else stays the keeper's.** That covers making the app, giving the links, taking a workspace away, making one the default and saying which projects are told in each, among the workspaces an administrator accepted.
3. **A workspace a keeper accepted before stays connected.** Its accounts are told to the console only once an administrator accepts it again (ADR-0021); an administrator who does not know it takes it away.

## Consequences

- An administrator's acceptance now stands behind every address the messenger trusts, as it already stood behind what agent accounts are told. So an administrator who accepts a waiting workspace answers for its accounts at once.
- Setting up takes an administrator's press where the keeper administers nothing. In most organizations they are the same person, minutes after the link was opened.
- Rejected:
  - Leaving acceptance with the keeper, and holding back only presses and direct messages until an administrator accepts. That keeps two kinds of connected workspace, where one is enough.
  - Taking a workspace a keeper accepted out of service until an administrator accepts it again. That would stop a live organization's Slack for a rule it followed.
