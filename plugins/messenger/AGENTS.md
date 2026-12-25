# AGENTS.md

What working in `plugins/messenger/` asks beside the repository's [AGENTS.md](../../AGENTS.md), read before you change anything here ([ADR-0022](../../docs/adr/repository.md)): the commands, and what was learned the hard way of this plugin alone. Its design, which the code is read against, is mapped in its [README.md](README.md), a row per thing it does, and said in full on the pages of [`docs/`](docs/) the rows name: read the README, then the page of what you change.

## Working on it

From the repository's root, as every workspace here is worked:

```sh
pnpm install
pnpm turbo run build --filter @skillcdn/console-plugin-messenger     # dist/server/index.js and dist/web/
pnpm turbo run test --filter @skillcdn/console-plugin-messenger      # the module against a Slack, an HR and a console of the tests' own, and the package as a console reads it
pnpm --filter @skillcdn/console-plugin-messenger run check           # console-plugin check: what a console, or a store, would refuse
```

To look at its pages beside HR on a console of this machine, in the console's checkout: `pnpm dev:plugins --plugin <this repository>/plugins/hr --plugin <this repository>/plugins/messenger` ([docs/guide/local-console.md](../../docs/guide/local-console.md)). A console on this machine has no address Slack can reach, so the Connection page says so and connects nothing; trying it with Slack needs a console at a public https address and a workspace to try it in.

## Gotchas

- Every call out goes through one helper, `outbound` (`src/server/slack/api.ts`), which is `ctx.fetch`; `console-plugin check` refuses `globalThis.fetch(` in the bundle, as it should. A call the console ends before Slack answers (`plugin.timeout`, ten seconds in all, `plugin.rate_limited`, `plugin.failed`) says nothing of Slack: `isUnanswered` reads it, and a fake Slack answers so only where its handler throws that refusal.
- A picture is sent to Slack as the preview the console draws (ADR-0028), and the bytes of a `ctx` call are counted as bytes, up to 10 MiB: past it the call is refused (`plugin.too_many`, logged as "a decision's pictures were not sent") and the message names the picture. A test's `file` that ignores the read's `preview` answers the file itself, as the console does where it draws no preview.
- A comment's picture and a run's are read as the preview alone (`comments.file`, `runs.file`): the console refuses a call without `preview` (`plugin.invalid_args`), which `previewsOf` of `test-fakes.ts` holds a test's console to, and answers nothing of a GIF or a WebP.
  Which of a run's files its closing words place is the console's `placesFile`, a value of `@skillcdn/console/api` no bundle imports ([gotchas](../../docs/agreement/gotchas.md)): `holdsName` asks for those the words hold the name of, held by `pieces.test.ts` to whatever `placesFile` places.
- Slack refuses a message whose image block names a file just given to it (`invalid_blocks`, an invalid file) until it has read the file, a moment after `files.completeUploadExternal` answers; its documentation does not say so, and no fake Slack refuses so unless told. Seen live with 0.12.0: the message asks again after a wait (ADR-0029). A test of it passes the waits at once with `waitsOf` in `notices.test.ts`.
- A decision's events from the console name the task it is about, `taskId`, beside `decisionId`, and `onOwnWork` keeps the task as the thing a delivery is about. 0.14.0 took that thing for the decision when one was answered, found no message to draw, and its tests passed only because their decision events named no task: give a decision's event in a test the task the console gives, and read the decision by `decisionId` alone.
- Slack lowered the rate of `conversations.history` and `conversations.replies` for apps distributed outside its Marketplace; the messenger calls neither, and a future call to them counts that.
