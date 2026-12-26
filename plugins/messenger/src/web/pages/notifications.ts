// A member's own messenger notifications (ADR-0017): which of what the console tells them reaches
// them in Slack or at Discord too, each kind a chip in the groups of the console's own settings
// and the tasks they turned on themselves beside them, in which of the two where they have an
// account in both (ADR-0035), at once or in one message a day at a time of the workspace's zone;
// the accounts they are told by, and what waits for the day's message. What they are told at all is
// the console's to say, and the page leads to its settings: a kind that is off there is shown as
// off and cannot be chosen here, with what was chosen of it kept for when it is on there again.
// Saving runs the command `notify`, as their agent would.
import type { PluginFrame } from "@skillcdn/console/plugin/web";
import {
  CADENCES,
  type Cadence,
  CONSOLE_NOTIFICATIONS_PATH,
  FOLLOWED,
  MESSENGERS,
  type Messenger,
  NOTICE_GROUPS,
  type NoticeChoice,
  type NoticeGroup,
  type NoticesView,
} from "../../shared/contracts.js";
import {
  actions,
  button,
  callout,
  checks,
  columns,
  errorBlock,
  factsPlain,
  field,
  input,
  lead,
  muted,
  onSubmit,
  page,
  pageHead,
  panel,
  panelWith,
  pills,
  runCommand,
  sequenced,
  settingsForm,
  settingsRow,
  statusLine,
  submitButton,
  toolbar,
  watch,
} from "../ui.js";
import type { Words } from "../words.js";

const GROUPS = Object.keys(NOTICE_GROUPS) as NoticeGroup[];
/** The group of what the console tells an administrator alone: shown to nobody else. */
const ADMINISTRATORS: NoticeGroup = "workspace";
/** The messengers by their own names, which are the same in every language. */
const NAMES: Readonly<Record<Messenger, string>> = { slack: "Slack", discord: "Discord" };
/** The page that links one's account at Discord. */
const DISCORD_PAGE = "/plugins/messenger/discord";

function build(frame: PluginFrame, words: Words, view: NoticesView): HTMLElement[] {
  const w = words.notifications;
  const main: HTMLElement[] = [];
  const aside: HTMLElement[] = [];
  const linkDiscord = () =>
    button(w.linkDiscord, () => frame.navigate(DISCORD_PAGE), "secondary", true);
  if (view.to === null && !view.agentAccount) {
    main.push(
      view.discordOn
        ? callout(w.noAccount.title, w.noAccount.bodyDiscord, "warning", toolbar(linkDiscord()))
        : callout(w.noAccount.title, w.noAccount.body, "warning"),
    );
  }

  // The tasks turned on one by one are no kind of the console's, and come whatever its kinds say.
  const there = view.console?.kinds ?? null;
  const offThere = (choice: NoticeChoice): boolean =>
    choice !== FOLLOWED && there !== null && !there[choice];
  // What the console tells nobody but an administrator is no choice of anyone else's: its group
  // is not shown, and what stands for it is left as it is by a save.
  const groups = GROUPS.filter((group) => group !== ADMINISTRATORS || view.administrator).map(
    (group) => ({
      name: w.groups[group],
      chips: checks<NoticeChoice>(
        NOTICE_GROUPS[group].map((choice) => ({
          value: choice,
          label: w.kinds[choice],
          locked: offThere(choice) ? w.offThere : undefined,
        })),
        new Set(NOTICE_GROUPS[group].filter((choice) => view.kinds[choice])),
        w.groups[group],
      ),
      choices: NOTICE_GROUPS[group] as readonly NoticeChoice[],
    }),
  );
  const at = input("time", { value: view.at, maxLength: 5 });
  at.classList.add("pl-messenger-field-short");
  const atField = field(w.at, at, w.atHint(view.timeZone));
  atField.hidden = view.cadence !== "daily";
  const cadence = pills<Cadence>(
    CADENCES.map((value) => ({ value, label: w.cadences[value] })),
    view.cadence,
    w.when,
    (chosen) => {
      atField.hidden = chosen !== "daily";
    },
  );
  // Asked of whoever has an account in both alone: anyone else is told in the one they have.
  const both = view.accounts.length > 0 && view.discord !== null;
  const messenger = pills<Messenger>(
    MESSENGERS.map((value) => ({ value, label: NAMES[value] })),
    view.to ?? "slack",
    w.messenger,
  );
  const said = statusLine("save");
  const save = submitButton(w.save);
  // Each choice a row of the console's settings form, its name beside its control, so that a short
  // choice stands at a bounded width beside what it is rather than across the pane. What one is
  // told at all is the console's own setting, a kind off there sent by nobody: the form begins
  // with that, the way to it at the panel's head, since a kind is turned on there before it is
  // here.
  const node = settingsForm(
    lead(groups.some(({ choices }) => choices.some(offThere)) ? w.chooseHintOff : w.chooseHint),
    ...groups.map(({ name, chips }) => settingsRow(name, chips.node)),
    ...(both ? [settingsRow(w.messenger, messenger.node, muted(w.messengerHint))] : []),
    settingsRow(w.when, cadence.node, atField),
    actions(save, said),
  );
  onSubmit(node, async () => {
    const on = groups.flatMap(({ chips }) => chips.chosen());
    await runCommand(frame, save, said, words, "notify", {
      on,
      off: groups.flatMap(({ choices }) => choices).filter((choice) => !on.includes(choice)),
      ...(both ? { to: messenger.value() } : {}),
      cadence: cadence.value(),
      ...(cadence.value() === "daily" && at.value.length === 5 ? { at: at.value } : {}),
    });
  });
  main.push(
    panelWith(
      w.choose,
      [button(w.openConsole, () => frame.navigate(CONSOLE_NOTIFICATIONS_PATH), "secondary", true)],
      node,
    ),
  );
  // Where the messages go, which projects are told of nothing, and what waits for the day's. With
  // no account the warning above says so already, and what is to be done about it, and the panel
  // stands only for what else it has to say.
  const projectsOff = (view.console?.projectsOff ?? []).map((project) => project.name);
  const where = [
    ...(view.to === null
      ? []
      : [
          factsPlain([
            ...view.accounts.map((account): [string, string] => [
              NAMES.slack,
              account.teamName ?? account.teamId,
            ]),
            ...(view.discord === null
              ? []
              : [[NAMES.discord, view.discord.name] satisfies [string, string]]),
          ]),
          muted(w.whereHint[view.to]),
        ]),
    ...(view.to !== null && view.discordOn && view.discord === null
      ? [muted(w.linkDiscordHint), toolbar(linkDiscord())]
      : []),
    ...(projectsOff.length > 0 ? [muted(w.projectsOff(projectsOff.join(", ")))] : []),
    ...(view.cadence === "daily" ? [muted(w.waiting(String(view.waiting)))] : []),
  ];
  if (where.length > 0) {
    aside.push(panel(w.where, ...where));
  }
  if (view.chosen) {
    // Said on the form's line, which keeps it over the drawing that follows, as a save is.
    const reset = button(
      w.reset,
      () => {
        void runCommand(frame, reset, said, words, "notify", { reset: true });
      },
      "secondary",
      true,
    );
    aside.push(panel(w.defaults, muted(w.defaultsHint(both)), toolbar(reset)));
  }
  return [pageHead(w.title, w.lead), columns(main, aside)];
}

export async function renderNotifications(
  root: HTMLElement,
  frame: PluginFrame,
  words: Words,
): Promise<void> {
  const node = page();
  root.replaceChildren(node);
  const draw = sequenced(async (fresh) => {
    let view: NoticesView;
    try {
      view = (await frame.query("notices")) as NoticesView;
    } catch (error) {
      node.replaceChildren(errorBlock(error, words));
      return;
    }
    if (fresh()) {
      node.replaceChildren(...build(frame, words, view));
    }
  });
  await draw();
  watch(frame, draw);
}
