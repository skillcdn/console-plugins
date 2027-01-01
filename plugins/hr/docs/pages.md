# The pages, the widgets and the skills

A page of HR's design, whose map is the [README](../README.md#the-design): what a person sees of the plugin on the console, its pages and its widgets with who each shows to and how each is laid out, and what an agent reads of it, the skills.
Read it before you change a page, a widget, the sizes one comes in or the roles it shows to, or a skill.
The editor of an announcement is with [the announcements](announcements.md#the-editor).
Of its tests, `src/server/skills.test.ts` holds every command line the skills, the README and the pages of `docs/` name, against the definitions.

## See it all

The pages `overview`, `announcements`, `leave`, `calendar`, `approvals`, `people` (with `people/<login>`), `setup` (with its five tabs) and the widgets `announcements`, which starts large, `balance`, `today` and `approvals`, each laid out for the room its frame has, whatever size and place it is given.

Menu group `people`; pages `overview`, `announcements`, `leave` and `calendar` (members, wide), `approvals` and `people` (managers and HR, wide) and `setup` (HR, wide); widgets `announcements` (small, medium, large, wide), `balance` (small, medium, large), `today` (small, medium, large, wide) and `approvals` (small, medium, large; managers and HR), which a person arranges on the front page.

Tests: the package as a console reads it: `console-plugin check` passes.
`src/web/pages/setup-approval.test.ts`: whom a line offers, and how it names whoever it asks already.

## How a page and a widget are laid out

Each page has a head, its title and a line beside it with its action at the right, and each section is a pane of its own, in the console's own look:
its glass panes, view switches, avatars, progress bars, chips, badges, calendar bars and empty states, and its colours alone, a kind of leave and an announcement's category in its category colours, what is said of days in its tones (`pnpm check` refuses a colour a stylesheet writes itself).

A widget lays itself out for the room its frame has, not the name of its size, since a console gives it boxes of any shape, cells whole or not, and a tile's height follows the width of the page:
every widget is a lead (what it is about, at a glance), a body (the rows behind it) and a foot (where to go next), side by side when the room is wide, one under the other when it is square or tall, the lead alone when it is small (`shapeOf` in `src/web/pages/widgets.ts`).
Small, the lead's last line stands at the bottom, a step above the edge: the console rounds the corners of a frame, which cut the ends of a bar that stood on it.
The body keeps what it has room for, each row whole, giving up rows from its last list first, then its last section, and says how many more there are; nothing scrolls; who is out shows the week wherever a column a day has room, so that a larger box never shows less than a smaller.
The size it is told decides nothing.

The server module decides everything: a page shows what the queries answer, and the form that requests leave asks `preview` what the request would come to and sets the chosen kind's rules beside it, a row each.

## The Setup page

The Setup page draws a line as it is walked, from the request to the approval, each step saying in words who it asks, so that a second step of `manager` reads as the manager's manager.
A step that names people offers those active in the console, and says whoever it names already by their name: someone deactivated since is said to be so, and someone erased reads "A removed member", since both stay in the line until HR takes them out.
An id HR can say nothing of, past one page of people, stands by its beginning.

Beside the settings of who sees what, it says where each reaches beyond the calendar: where anyone may read it, as a messenger's channel, leave is told only when who is out is shown to everyone, and where the kind is not shown, another plugin that tells of leave says only that a person is out.
HR changes them there, not whoever keeps the messenger ([ADR-0020](../../../docs/adr/messenger-messages.md)).

## Know how to work it

The skills `hr`, `hr-administration` and `hr-announcements`, one per kind of work, and the commands' `about`, short because `console plugin hr` prints every one.

Tests: `console-plugin check` reads the skills as SkillCDN does; `src/server/skills.test.ts` holds the lines they name to the definitions, leaves no command to the help alone and keeps every `about` short.
