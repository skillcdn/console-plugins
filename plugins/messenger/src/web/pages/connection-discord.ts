// Discord's part of the connection page, under Slack's: the organization's application as its
// bot's token last read it, the two secrets as the console says them, the two addresses the
// application's page at Discord takes with whether Discord has each, the link that adds the bot,
// and the servers the bot is in, one waiting until an administrator of the console accepts it, one
// accepted with the roles it gives, the channel a bot proves itself in and the agents' channel.
// Where an administrator has not turned Discord on, a line says so and nothing else is drawn.
// Every press runs a command, as an agent would; Discord's own page opens from the press itself.
import type { PluginFrame } from "@skillcdn/console/plugin/web";
import type {
  DiscordSecretName,
  DiscordServerView,
  DiscordStatus,
} from "../../shared/contracts.js";
import {
  actions,
  badge,
  button,
  callout,
  DASH,
  DISCORD_AUTHORIZE,
  dateTimeIn,
  el,
  empty,
  errorBlock,
  factsBeside,
  field,
  form,
  input,
  muted,
  onSubmit,
  panel,
  personLabel,
  runCommand,
  statusLine,
  submitButton,
  toolbar,
  twice,
} from "../ui.js";
import type { Words } from "../words.js";

const SETTINGS = "/settings/plugins/messenger";
const SECRETS: readonly DiscordSecretName[] = ["discordBotToken", "discordClientSecret"];
/** An id of Discord's, as its field shows one that is empty. */
const ID = "123456789012345678";

/** Things side by side in a fact's value, wrapping where there is no room. */
function beside(...children: (string | Node)[]): HTMLSpanElement {
  const node = el("span", "discord-value");
  node.append(...children);
  return node;
}

/** A field that takes an id of Discord's, or nothing. */
function idInput(value: string | null): HTMLInputElement {
  const node = input("text", { value: value ?? "", placeholder: ID, maxLength: 20 });
  node.inputMode = "numeric";
  return node;
}

/** What a field says of an id: the digits, or `none` where it was left empty. */
const idOf = (field: HTMLInputElement): string => {
  const value = field.value.trim();
  return value.length === 0 ? "none" : value;
};

/** A server: its name, its id and how it stands, then what may be done with it. */
function serverBlock(frame: PluginFrame, words: Words, server: DiscordServerView): HTMLElement {
  const w = words.connection;
  const d = w.discord;
  const when = dateTimeIn(frame.context.language);
  const waiting = server.state === "pending";
  const guildId = server.guildId;
  // One line for every press of the server, kept over the drawing that follows a command.
  const said = statusLine(`discord-${guildId}`);
  const block = el("div", "discord-server");
  const head = el("div", "discord-server-head");
  head.append(
    beside(
      el("span", "sc-name", server.name ?? guildId),
      el("span", "mono", guildId),
      badge(waiting ? w.waiting : d.connected, waiting ? "warning" : "success"),
    ),
  );
  block.append(head);
  if (server.problem !== null) {
    block.append(callout(w.problem, `${server.problem} (${when(server.problemAt)})`, "warning"));
  }
  const accept = (kind: "primary" | "secondary"): HTMLButtonElement => {
    const press = button(
      w.accept,
      () => {
        void runCommand(frame, press, said, words, "discord-server", {
          server: guildId,
          accept: true,
        });
      },
      kind,
      true,
    );
    return press;
  };
  const remove = twice(d.remove, d.removeSure, (press) => {
    void runCommand(frame, press, said, words, "discord-server", {
      server: guildId,
      disconnect: true,
    });
  });
  if (waiting) {
    // Accepting it is an administrator's: whoever else keeps the messenger is told so.
    block.append(
      toolbar(
        server.mayAccept ? accept("primary") : el("span", "sc-fine", w.acceptedByAdministrator),
        remove,
      ),
      said,
    );
    return block;
  }

  // Connected, the way out stands at the right of its name, apart from what is saved below.
  head.append(remove);
  const by = server.acceptedBy;
  const accounts = beside(
    badge(
      d.accountsState[server.accounts],
      server.accounts === "told" ? "success" : server.accounts === "off" ? "neutral" : "warning",
    ),
  );
  if (server.accounts === "administrator" && server.mayAccept) {
    accounts.append(accept("secondary"));
  }
  let channel: Node;
  if (server.agentsChannelId !== null) {
    channel = el("span", "mono", server.agentsChannelId);
  } else if (server.agentRoleId === null) {
    channel = el("span", "sc-muted", d.agentsChannelNeedsRole);
  } else {
    const make = button(
      d.makeAgentsChannel,
      () => {
        void runCommand(frame, make, said, words, "discord-server", {
          server: guildId,
          "agents-channel": true,
        });
      },
      "secondary",
      true,
    );
    channel = beside(make, el("span", "sc-fine", d.agentsChannelHint));
  }
  block.append(
    factsBeside([
      [
        d.acceptedBy,
        by === null
          ? DASH
          : server.acceptedAt === null
            ? personLabel(by)
            : `${personLabel(by)} · ${when(server.acceptedAt)}`,
      ],
      [d.accounts, accounts],
      [d.agentsChannel, channel],
    ]),
  );

  const memberRole = idInput(server.memberRoleId);
  const agentRole = idInput(server.agentRoleId);
  const entrance = idInput(server.entranceChannelId);
  const row = el("div", "sc-field-row");
  row.append(
    field(d.memberRole, memberRole),
    field(d.agentRole, agentRole),
    field(d.entrance, entrance, d.entranceHint),
  );
  const save = submitButton(d.save, "secondary");
  const roles = form(row, actions(save), said);
  // Only what was changed is said, so that Discord is asked of nothing that stands as it was.
  const changed = (name: string, field: HTMLInputElement, kept: string | null) =>
    idOf(field) === (kept ?? "none") ? {} : { [name]: idOf(field) };
  onSubmit(roles, async () => {
    await runCommand(frame, save, said, words, "discord-server", {
      server: guildId,
      ...changed("member-role", memberRole, server.memberRoleId),
      ...changed("agent-role", agentRole, server.agentRoleId),
      ...changed("entrance", entrance, server.entranceChannelId),
    });
  });
  block.append(roles);
  return block;
}

/** The panes of Discord, for the main column of the connection page. */
export function discordPanels(
  frame: PluginFrame,
  words: Words,
  status: DiscordStatus,
): HTMLElement[] {
  const w = words.connection;
  const d = w.discord;
  // Off, it is one line: an organization that uses Slack alone reads nothing else of it.
  if (!status.on) {
    return [panel(d.title, muted(status.text))];
  }
  const when = dateTimeIn(frame.context.language);
  const app = status.app;
  const parts: HTMLElement[] = [
    muted(d.lead),
    // What is left to set up, the line `discord-status` says to an agent too.
    callout(status.next === "ready" ? w.ready : w.next, status.text),
  ];
  if (app !== null && app.problem !== null) {
    parts.push(callout(w.problem, `${app.problem} (${when(app.problemAt)})`, "warning"));
  }
  if (app?.botPublic === true) {
    parts.push(callout(d.botPublic.title, d.botPublic.body, "warning"));
  }
  // Whether Discord has an address is known once the application was read, and not before.
  const address = (url: string | null, set: boolean | null): Node =>
    set === null || url === null
      ? el("span", "mono", url ?? DASH)
      : beside(
          el("span", "mono", url),
          badge(set ? d.atDiscord : d.notAtDiscord, set ? "success" : "warning"),
        );
  parts.push(
    factsBeside([
      [
        d.application,
        app === null
          ? d.notRead
          : beside(
              el("span", "sc-name", app.name),
              el("span", "mono", app.applicationId),
              el("span", "sc-fine", d.checked(when(app.checkedAt))),
            ),
      ],
      ...SECRETS.map((name): [string, Node] => {
        const secret = status.secrets[name];
        return [
          d.secretNames[name],
          badge(secret.set ? w.secretPasted : w.secretUnset, secret.set ? "success" : "warning"),
        ];
      }),
      [d.interactions, address(status.interactionsUrl, app === null ? null : app.endpointSet)],
      [d.redirect, address(status.redirectUrl, app === null ? null : app.redirectSet)],
    ]),
  );
  if (app !== null && (!app.endpointSet || !app.redirectSet)) {
    parts.push(muted(d.pasteHint));
  }
  const said = statusLine("discord-app");
  const read = button(
    app === null ? d.read : d.readAgain,
    () => {
      void runCommand(frame, read, said, words, "discord-connect");
    },
    app === null ? "primary" : "secondary",
  );
  read.disabled = !status.secrets.discordBotToken.set;
  const tools: HTMLElement[] = [read];
  // The link that adds the bot is opened only where it is Discord's own page of it.
  const installUrl = status.installUrl?.startsWith(DISCORD_AUTHORIZE) ? status.installUrl : null;
  if (installUrl !== null) {
    const url = installUrl;
    // Opened from the press itself, before anything waits, as a frame's links must be.
    tools.push(
      button(d.addBot, () => frame.open(url), status.next === "install" ? "primary" : "secondary"),
    );
  }
  tools.push(button(words.openSettings, () => frame.navigate(SETTINGS), "secondary"));
  parts.push(toolbar(...tools), said);
  if (installUrl !== null && status.servers.length === 0) {
    parts.push(muted(d.addBotHint));
  }
  if (app !== null) {
    parts.push(muted(d.linked(String(status.linked.people), String(status.linked.agents))));
  }
  const panels = [panel(d.title, ...parts)];
  if (app !== null) {
    const list = el("div", "sc-divided discord-servers");
    list.append(...status.servers.map((server) => serverBlock(frame, words, server)));
    panels.push(
      panel(
        d.servers,
        // What a role and an id are is said once, over the servers that take them.
        ...(status.servers.some((server) => server.state === "connected")
          ? [muted(d.rolesLead)]
          : []),
        status.servers.length === 0 ? empty(d.noServer) : list,
        ...(status.servers.some((server) => server.state === "pending")
          ? [muted(d.acceptHint)]
          : []),
      ),
    );
  }
  return panels;
}

/** The pane that stands for Discord's where its status could not be read. */
export function discordFailed(words: Words, error: unknown): HTMLElement {
  return panel(words.connection.discord.title, errorBlock(error, words));
}
