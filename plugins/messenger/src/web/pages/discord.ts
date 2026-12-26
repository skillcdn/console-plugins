// A member's own account at Discord: linked or not, and once linked how its role stands in each
// server an administrator accepted. A person links by signing in at Discord: one press runs
// `discord-link`, as their agent would, and the next opens the address it answered, from the press
// itself as a frame's links must be; the sign-in comes back to this page in the tab it opened, and
// this one reads the account again when it is looked at again, since no event tells a frame of
// what an endpoint wrote. An agent account signs in nowhere, and reads here how it links its bot.
import type { PluginFrame } from "@skillcdn/console/plugin/web";
import type { DiscordAccountView } from "../../shared/contracts.js";
import {
  badge,
  beside,
  button,
  callout,
  clear,
  DISCORD_AUTHORIZE,
  DISCORD_INVITE,
  dateTimeIn,
  el,
  empty,
  errorBlock,
  errorText,
  factsBeside,
  muted,
  page,
  pageHead,
  panel,
  runCommand,
  say,
  sequenced,
  statusLine,
  type Tone,
  toolbar,
  twice,
  watch,
} from "../ui.js";
import type { Words } from "../words.js";

/** A sign-in begun and not yet come back: its address, and until when it is good. */
interface Begun {
  readonly url: string;
  readonly until: string;
}

const TONES: Readonly<Record<DiscordAccountView["servers"][number]["role"], Tone>> = {
  given: "success",
  waiting: "warning",
  blocked: "warning",
  none: "neutral",
};

/** What a begun sign-in a command answered is, where it answered one. */
function begunOf(data: unknown): Begun | null {
  const answered = data as { readonly url?: unknown; readonly until?: unknown } | null;
  const url = answered?.url;
  const until = answered?.until;
  return typeof url === "string" && url.startsWith(DISCORD_AUTHORIZE) && typeof until === "string"
    ? { url, until }
    : null;
}

type Server = DiscordAccountView["servers"][number];

/** The page that chooses what of the console's notifications is sent on, where and when. */
const NOTIFICATIONS_PAGE = "/plugins/messenger/notifications";

/** The press that opens a server's invite, where whoever keeps the messenger named one. */
function joinPress(at: Page, server: Server): HTMLButtonElement | null {
  const url = server.inviteUrl;
  if (url === null || !url.startsWith(DISCORD_INVITE)) {
    return null;
  }
  // Opened from the press itself, as a frame's links must be.
  return button(
    at.words.discord.join(server.name ?? server.guildId),
    () => at.frame.open(url),
    "secondary",
    true,
  );
}

/** The ways into the servers, for someone who is in none of them yet: nothing where none is named. */
function joinPart(at: Page, servers: readonly Server[]): HTMLElement[] {
  const presses = servers.flatMap((server) => joinPress(at, server) ?? []);
  return presses.length === 0 ? [] : [muted(at.words.discord.joinHint), toolbar(...presses)];
}

interface Page {
  readonly frame: PluginFrame;
  readonly words: Words;
  /** The sign-in begun from this page, kept over a drawing while it is good. */
  begun(): Begun | null;
  begin(next: Begun | null): void;
  draw(): Promise<void>;
}

/** The pane a person links from: what linking does, and the press that begins it, then opens it. */
function linkPanel(at: Page, servers: readonly Server[]): HTMLElement {
  const { frame, words } = at;
  const w = words.discord;
  const when = dateTimeIn(frame.context.language);
  const said = statusLine();
  const begun = at.begun();
  if (begun !== null) {
    const { url } = begun;
    // Opened from the press itself, before anything waits, as a frame's links must be.
    return panel(
      w.link,
      muted(w.linkWhy),
      muted(w.linkHint),
      toolbar(button(w.approve, () => frame.open(url), "primary")),
      muted(w.approveHint(when(begun.until))),
      ...joinPart(at, servers),
    );
  }
  const connect = button(
    w.connect,
    () => {
      connect.disabled = true;
      clear(said);
      frame.command("discord-link").then(
        async (result) => {
          const next = begunOf(result.data);
          const linked = (result.data as { readonly linked?: unknown } | null)?.linked === true;
          if (next === null && !linked) {
            // Nothing this page opens: what the command said is shown as it said it.
            say(said, result.text, "ok");
            connect.disabled = false;
            return;
          }
          at.begin(next);
          await at.draw();
        },
        (error: unknown) => {
          say(said, errorText(error, words), "error");
          connect.disabled = false;
        },
      );
    },
    "primary",
  );
  return panel(
    w.link,
    muted(w.linkWhy),
    muted(w.linkHint),
    toolbar(connect),
    said,
    ...joinPart(at, servers),
  );
}

/** How an agent account links its bot: the two commands its agent runs, as text. */
function agentPanel(words: Words): HTMLElement {
  const w = words.discord;
  return panel(
    w.agent.title,
    muted(w.agent.body),
    el("pre", "sc-code", w.agentBegin),
    el("pre", "sc-code", w.agentConfirm),
  );
}

function build(at: Page, view: DiscordAccountView): HTMLElement[] {
  const { frame, words } = at;
  const w = words.discord;
  const when = dateTimeIn(frame.context.language);
  const parts: HTMLElement[] = [pageHead(w.title, w.lead)];
  const account = view.account;
  if (account === null) {
    if (!view.ready) {
      parts.push(callout(w.notReady.title, w.notReady.body));
    } else {
      parts.push(view.agentAccount ? agentPanel(words) : linkPanel(at, view.servers));
    }
    return parts;
  }

  // One line for both presses, kept over the drawing that follows a command.
  const said = statusLine("discord-account");
  const retry = button(
    w.retry,
    () => {
      void runCommand(frame, retry, said, words, "discord-link");
    },
    "secondary",
    true,
  );
  const disconnect = twice(w.disconnect, w.disconnectSure, (press) => {
    void runCommand(frame, press, said, words, "discord-unlink");
  });
  parts.push(
    panel(
      w.account,
      factsBeside([
        [w.name, account.name],
        [w.id, el("span", "mono", account.userId)],
        [w.linkedAt, when(account.linkedAt)],
      ]),
      toolbar(retry, disconnect),
      muted(w.disconnectHint),
      said,
    ),
  );
  parts.push(
    panel(
      w.servers,
      view.servers.length === 0
        ? empty(w.noServers)
        : factsBeside(
            view.servers.map((server): [string, Node] => {
              const value = beside(badge(w.standing[server.role], TONES[server.role]));
              if (server.role !== "given") {
                value.append(el("span", "sc-fine", w.standingHint[server.role]));
              }
              // Waiting is for an account that is not in the server: the way in stands beside it.
              const join = server.role === "waiting" ? joinPress(at, server) : null;
              if (join !== null) {
                value.append(join);
              }
              if (server.agentsChannelId !== null) {
                value.append(
                  el("span", "sc-fine", w.agentsChannel),
                  el("span", "mono", server.agentsChannelId),
                );
              }
              return [server.name ?? server.guildId, value];
            }),
          ),
    ),
  );
  // An agent account is told nothing in a messenger: the console wakes it itself.
  if (!view.agentAccount) {
    parts.push(
      panel(
        w.told,
        muted(w.toldHint),
        toolbar(button(w.toldPress, () => frame.navigate(NOTIFICATIONS_PAGE), "secondary", true)),
      ),
      // What they may type there, once a server has the command: HR is on then.
      ...(view.servers.some((server) => server.leaveCommand)
        ? [panel(w.leave, muted(w.leaveHint))]
        : []),
    );
  }
  return parts;
}

export async function renderDiscord(
  root: HTMLElement,
  frame: PluginFrame,
  words: Words,
): Promise<void> {
  const node = page();
  root.replaceChildren(node);
  let begun: Begun | null = null;
  const at: Page = {
    frame,
    words,
    begun: () => (begun !== null && Date.parse(begun.until) > Date.now() ? begun : null),
    begin: (next) => {
      begun = next;
    },
    draw: () => draw(),
  };
  const draw = sequenced(async (fresh) => {
    let view: DiscordAccountView;
    try {
      view = (await frame.query("discord-account")) as DiscordAccountView;
    } catch (error) {
      node.replaceChildren(errorBlock(error, words));
      return;
    }
    if (!fresh()) {
      return;
    }
    if (view.account !== null) {
      begun = null;
    }
    node.replaceChildren(...build(at, view));
  });
  await draw();
  watch(frame, draw);
  // A sign-in ends in the tab it opened, and no event tells this one: read again once the person
  // is back at it.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      void draw();
    }
  });
}
