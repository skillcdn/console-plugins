// The connections that broke, at the top of the Connection page: a note for each, with what happened
// and the way to bring it back, since nothing is sent through one until somebody acts. The notice an
// administrator reads on the console's front page leads here, to the one it is about, which stands
// first then: a frame cannot scroll the page around it.
import type { PluginFrame } from "@skillcdn/console/plugin/web";
import type { BrokenView, DiscordStatus, StatusReport } from "../../shared/contracts.js";
import {
  button,
  callout,
  DISCORD_AUTHORIZE,
  dateTimeIn,
  runCommand,
  statusLine,
  toolbar,
  twice,
} from "../ui.js";
import type { Words } from "../words.js";

const SETTINGS = "/settings/plugins/messenger";

/** The item an address of the page names, `/<item>`; none where it names none. */
export function itemOf(path: string | undefined): string | null {
  const segment = (path ?? "").split("/").find((part) => part.length > 0);
  if (segment === undefined) {
    return null;
  }
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

/** Those that broke, the one the page was opened on first. */
export function inOrder(broken: readonly BrokenView[], opened: string | null): BrokenView[] {
  return [
    ...broken.filter((one) => one.item === opened),
    ...broken.filter((one) => one.item !== opened),
  ];
}

export function brokenNotes(
  frame: PluginFrame,
  words: Words,
  slack: StatusReport,
  discord: DiscordStatus | null,
  opened: string | null,
): HTMLElement[] {
  const w = words.connection;
  const b = w.broken;
  const when = dateTimeIn(frame.context.language);
  const discords = new Set((discord?.broken ?? []).map((one) => one.item));
  const installUrl = discord?.installUrl?.startsWith(DISCORD_AUTHORIZE) ? discord.installUrl : null;

  /** What brings a Slack workspace back: the app installed there again, then accepted. */
  const ofSlack = (one: BrokenView, said: HTMLElement): HTMLElement[] => {
    const team = one.id ?? "";
    if (one.why === "waiting") {
      const waits = slack.workspaces.find((workspace) => workspace.teamId === team);
      if (waits?.mayAccept !== true) {
        return [];
      }
      const accept: HTMLButtonElement = button(
        w.accept,
        () => {
          void runCommand(frame, accept, said, words, "slack-workspace", { team, accept: true });
        },
        "primary",
        true,
      );
      return [accept];
    }
    const url = slack.authorizeUrl;
    const install: HTMLButtonElement =
      url === null
        ? button(
            b.prepare,
            () => {
              void runCommand(frame, install, said, words, "slack-install");
            },
            "primary",
            true,
          )
        : // Opened from the press itself, before anything waits, as a frame's links must be.
          button(b.install, () => frame.open(url), "primary", true);
    return [
      install,
      ...(one.why === "removed"
        ? [
            twice(b.forget, b.forgetSure, (press) => {
              void runCommand(frame, press, said, words, "slack-disconnect", { workspace: team });
            }),
          ]
        : []),
    ];
  };

  /** What brings Discord back: another token, or the bot added again, then the server accepted. */
  const ofDiscord = (one: BrokenView, said: HTMLElement): HTMLElement[] => {
    const read: HTMLButtonElement = button(
      w.discord.readAgain,
      () => {
        void runCommand(frame, read, said, words, "discord-connect");
      },
      "secondary",
      true,
    );
    if (one.id === null) {
      return [button(words.openSettings, () => frame.navigate(SETTINGS), "primary", true), read];
    }
    const server = one.id;
    if (one.why === "waiting") {
      const waits = discord?.servers.find((found) => found.guildId === server);
      if (waits?.mayAccept !== true) {
        return [];
      }
      const accept: HTMLButtonElement = button(
        w.accept,
        () => {
          void runCommand(frame, accept, said, words, "discord-server", { server, accept: true });
        },
        "primary",
        true,
      );
      return [accept];
    }
    return [
      ...(installUrl === null
        ? []
        : [button(b.addBot, () => frame.open(installUrl), "primary", true)]),
      read,
      twice(b.forget, b.forgetSure, (press) => {
        void runCommand(frame, press, said, words, "discord-server", { server, leave: true });
      }),
    ];
  };

  return inOrder([...slack.broken, ...(discord?.broken ?? [])], opened).map((one) => {
    const ofD = discords.has(one.item);
    const said = statusLine(`broken-${one.item}`);
    const acts = ofD ? ofDiscord(one, said) : ofSlack(one, said);
    const messenger = ofD ? "Discord" : "Slack";
    return callout(
      b.title(one.id === null ? messenger : `${messenger} · ${one.name}`),
      `${one.text} ${b.since(when(one.since))}`,
      "warning",
      ...(acts.length > 0 ? [toolbar(...acts)] : []),
      said,
    );
  });
}
