---
"@skillcdn/console-plugin-messenger": patch
---

A decision that waits for someone, sent to them at once, now carries its body under the question, so that what each option leads to is read in Slack before a button is pressed. The body's Markdown is put in Slack's own markup: bold, italics, struck words, code and quotes as Slack draws them, a heading in bold, a list with its bullets, a table a row a line, and a link where it leads to an http(s) address. A picture of the body is named in its place, since the message cannot show the console's file; it is seen on the console. Every word is escaped, so that nothing written in a body becomes a mention, a broadcast or a link of Slack's. A body longer than a message holds, 2,900 characters, is cut at the end of a line with a link to read the rest on the console. Once answered, the message says the answer and the question as before; the day's message is as before. Nothing to grant or do on install.
