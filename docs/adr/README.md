# Decisions

What is decided about this repository and its plugins and why, a page for each area.
A page says what holds today: an entry is edited when its decision changes, and git history keeps what it said before.

| Page | What it covers |
|---|---|
| [repository.md](repository.md) | What the repository holds and the shape it proposes, how a plugin is packaged, named on the registry and published, how it is versioned and which consoles it declares, the two languages, what an agent is handed every session, and how the documents and these decisions are written. |
| [releases.md](releases.md) | What a release of a published plugin keeps of the one before, how something kept is changed, and the record that holds a release to it. |
| [plugins.md](plugins.md) | What every plugin here holds to beyond the console's contract: what it owes the plugins that read it, who reads what it holds, what it removes of a member who was erased, and what its pages may draw. |
| [messenger.md](messenger.md) | How people are told outside the console: the one plugin every notification leaves through, what a request from a messenger may do, the Slack workspaces and who accepts one, whose an account is, Discord beside Slack, how an account there is proven and which of the two tells someone, who is told of what and in whose words, and what is removed of a member who was erased. |
| [messenger-messages.md](messenger-messages.md) | What a message of the messenger says and carries: in whose name it is posted, who is mentioned, a decision's answers, its pictures and how it is drawn again, and what a channel is told of leave. |

Decisions about the contract of a plugin are made in the console's repository, and decisions about SkillCDN in the main repository, never here.

## Reading

- Before you work in an area, or question how something in it is done, read its page: the table above says which, and it is one read.
- Code and documents cite a decision by its number.
  `git grep -n "^## .*ADR-0019" docs/adr` finds its entry, and the heading alone says what was decided.
  For one decision read the entry, the lines from its heading down to the next, and not the page.
- To find a decision by its subject, search the headings for a word: `git grep -n -i "^## ADR.*workspace" docs/adr`.
- A decision of the console's is cited with those words before its number, `the console's ADR-0168`, every time, since the console numbers its own.
  It is found in the console's repository the same way, and never here.
- An entry says what holds and what was turned down, never what held before: `git log -L '/^## ADR-0019/,/^## /:docs/adr/plugins.md'` shows how an entry changed.
- Until 2026-12-23 a decision was a file of its own that was never edited, with its context and its consequences.
  Those thirty records are in git: `git show 2164ab0:docs/adr/` lists them, and a link of a version released before then leads to one of them.

## What gets an entry

A decision that is expensive to undo, or that someone would reasonably propose to undo: the shape of the repository, how a plugin is named, published or versioned, what a plugin owes another plugin or a reader of its data, a stored format, a security rule, a rule of how we work.

Behaviour is not a decision: what a command answers, a limit, a default, a wording.
It is written once, in the plugin's README or the page of its design, or in the guide ([docs/README.md](../README.md) says which document that is), and the commit that changes it says why.
Where the next editor would otherwise undo it, a comment at the code says why as well.

A change of behaviour gets an entry all the same when you turned down an alternative the next person would try: the way that looks simpler, or the one a reader of the code reaches for first.
The entry is then what was chosen and its `Rejected:` line, which saves that attempt.

When in doubt, ask two things.
Would the entry have to be edited whenever the behaviour is tuned?
Then it is behaviour.
Did you choose against an alternative that someone will propose again?
Then it is a decision, however small the behaviour.

## Writing an entry

```markdown
## ADR-NNNN: <what is decided, as a statement under 100 characters>

<What was chosen, at the level someone would have to undo. One to three sentences.>
Why: <the reason that decided it.>
Rejected: <what was turned down and why, a clause each; only what someone would propose again.>
Open: <a question left open. Leave the line out when there is none.>
Spec: [messenger's decisions.md](../../plugins/messenger/docs/decisions.md), "<section>".
```

- The number is the one `node scripts/check-decisions.mjs --next` prints.
  If two changes take the same number, the one that lands second renumbers.
- An entry goes on the page of its area, among the entries it belongs with, and the page's row in the table above still says what the page covers.
  A new page is for a new area, and takes a row.
- To change a decision, edit its entry where it stands, in the change that changes the code: the number stays, and so does every citation of it.
  Records that amended one rule in turn are one entry, whose heading carries each number (`## ADR-0005, ADR-0006: ...`).
  A decision that no longer holds and that nothing cites is deleted.
- `Spec:` names where the behaviour is said, a plugin's README, a page of its design or a page of the guide, with the heading of each section in quotes; the entry does not say the behaviour again.
  A decision about how we work, which no document specifies further, has no `Spec:` line.
- `pnpm check` holds every number that code or a document cites to exactly one heading, every `Spec:` line to a file and to headings that are there, an entry to 2,000 characters and a page to 24 KiB, and warns from 1,400 characters and 16 KiB (`scripts/check-decisions.mjs`).
  An entry that grows past that is carrying behaviour.
- This repository is public: no business reasoning, no operations details, no comparisons with other products.
