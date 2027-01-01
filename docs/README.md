# Documents

The map of what this repository keeps of itself, beside the plugins: which document says what, so that a fact is looked for in one place ([agreement/docs.md](agreement/docs.md#one-fact-one-place)).
SkillCDN serves this directory with the plugins' skills (`SKILLCDN.md` at the root declares it), so that an agent asked to add or change a plugin here reads these pages through the connection as well as in the checkout.
The contract of a plugin itself is the console's, [docs/specs/plugins.md](https://github.com/skillcdn/console/blob/main/docs/specs/plugins.md) of `skillcdn/console`, shipped in `node_modules/@skillcdn/console/docs/specs/`; nothing of it is repeated here.

| Document | What it says | Read |
|---|---|---|
| [start.md](start.md) | Which skill a request leads to, the two ways the pack is read, and what the skills stand on | first, by an agent of the pack: `SKILLCDN.md` names it as `start` |
| [roadmap.md](roadmap.md) | What exists, what is being built and what comes next, an entry a line | before you start work, and when an item starts, finishes or is dropped |
| [stability.md](stability.md) | What a release of a plugin keeps from beta on: what is covered, how something covered is changed, what stays free to change, and how it is held | before you rename or remove anything a plugin declares, and before you write a changeset |
| [repository.md](repository.md) | The shape: one package per plugin, what is shared and what is not, how a plugin ships, the versions, what each check holds | before you change the shape of the repository or a check |
| [adr/](adr/README.md) | The decisions and why, a page an area, an entry a decision, saying what holds today | before you work in an area or question how something in it is done |
| [guide/](guide/README.md) | Adding a plugin, the conventions on top of the contract, a console on this machine, releasing | before you add, change, try or release a plugin |
| [agreement/](agreement/) | The pages of the working agreement [AGENTS.md](../AGENTS.md) sends to | when its last section says so |
| a plugin's `README.md` | What the plugin is for, its design as a table of rows, who reads what, what enabling it asks | before you edit in the plugin's folder, with its `AGENTS.md` |
| a plugin's `docs/` | The rest of a large plugin's design, a page a subject, each row of the README's table a section | the page of what you change, as the README's row names it |
| [`PRODUCT.md`](../PRODUCT.md) | Who the plugins' pages are for and what a frame allows them | before you design or restyle a page |
| [`SKILLCDN.md`](../SKILLCDN.md) | What SkillCDN serves of this repository, and the rules for every skill | before you add a skill or change what is served |
| [`CONTRIBUTING.md`](../CONTRIBUTING.md), [`SECURITY.md`](../SECURITY.md) | How someone outside contributes, and how a vulnerability is reported | as a contributor |
