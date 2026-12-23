# Announcements

A page of HR's design, whose map is the [README](../README.md#the-design): what HR tells everyone, from a draft and its pictures to what is published and read, and the editor it is written in.
Read it before you change `announcement`, `announcement-picture`, `announcements` or `announcement-view`, the text an announcement may hold, or the editor.
Its tests are in `src/server/announcements.test.ts` (the announcements) and the files the first row names.

## Write an announcement

A title, a text formatted as it is written, pictures, a category, how long it stays on top, the teams it is for.

The commands `announcement` and `announcement-picture`, the collections `announcements` and `announcement-pictures`.

- A draft is its writer's alone; what is published is HR's together.
- The text is Markdown, the part of it a toolbar reaches, with `++underline++` and `==highlight==` (`src/shared/rich-text.ts`); nothing else in it becomes anything.
- A draft saves itself every 20 seconds.
- A picture is PNG, JPEG, WebP or GIF, drawn again on the page: at most 1600 pixels wide, and a JPEG always, which leaves what the camera wrote behind; the console keeps every picture, a page's and an agent's, without what a camera or an editor wrote beside the image, where and when it was taken among it (console 0.7.0).

Tests: `src/shared/rich-text.test.ts` reads every construct, writes it back, over random text too, and holds up against hostile text; `src/web/editor/schema.test.ts`, `src/web/editor/typing.test.ts` keeps what the editor holds;
`src/server/announcements.test.ts`: a draft is its writer's, and their agent's, with nobody else in HR reaching it; a text that names a picture it does not hold refused; other kinds of file refused; twenty at most; a member refused.

## Publish, change what is published, take it down, remove it

`announcement --publish`, `--withdraw` and `--remove`, a change to a published one stamped `editedAt`, and what is taken down a draft of whoever took it down.

- Publishing needs a title and a text, and takes away the pictures the text no longer shows; removing takes every picture for good and archives the record.
- The console's record says who did it and through which agent.
- On a console that keeps its people apart, what is published for everyone reaches more people than any one member sees, customers and outside participants among them: the editor says so before it goes out, and the command as it does.

Tests: published reaches everyone; anyone in HR changes it; taken down reaches nobody but whoever took it down; an agent does all of it as the person does; a change refused over one that came in between; whom everyone is said where the console keeps its people apart, for everyone alone, and nowhere else.

## Read the announcements

Those on top, the newest, by category or by words; new for three days.

Who starts it: everyone, or the teams of the console it is for; HR every one.

The queries `announcements` (with `--scope drafts` for one's own) and `announcement-view`, the page `announcements` (with `announcements/<id>`, `/new`, `/<id>/edit`), the widget `announcements` and the overview.

- A pin ends on its last day.
- What is new is told by the date: nobody's reading is tracked, since a command leaves an event every open frame hears.
- A picture is read by its id, under a record that says nothing; a link to a page of the console, by its path or by the console's whole address, goes there, and a link to the web opens in a new tab.

Tests: on top first, a pin that ran out in the list; by category; by words, a draft not found; a draft refused by id as if it were not there; one for a team read by that team and HR alone.

## The editor

The editor is ProseMirror, in a file of its own that only opening it loads, so that a widget and a reader carry none of it:

- `src/web/editor/schema.ts` is what it can hold, which is what `src/shared/rich-text.ts` can say,
- `src/web/editor/typing.ts` the Markdown typed at the start of a line, which Backspace takes back at once,
- and `src/web/pages/announcement-editor.ts` the toolbar around it.

A mark stays off the spaces at its edges when it is saved, as Markdown can say it, so that an underline or a highlight drawn over a closing space loses that space on the next opening.
What is pasted is read in a document that runs nothing, keeps the look a style gave it as tags, and goes through the schema, which drops what it does not name.
The pages read a text with no editor at all: `src/web/rich-text.ts` builds it element by element.
