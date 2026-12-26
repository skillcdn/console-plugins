// Discord's part of the connection page, under Slack's: the steps that set it up, as Slack's are
// (the bot's token, the application read by it, what a sign-in and a press need, the bot added to
// a server), folded once they are done; and the servers the bot is in, one waiting until an
// administrator of the console accepts it, one accepted with the roles it gives and the channel a
// bot proves itself in, each chosen from what Discord lists there now, and the agents' channel.
// Where an administrator has not turned Discord on, a line says so and nothing else is drawn.
// Every press runs a command, as an agent would; Discord's own page opens from the press itself.
import type { PluginFrame } from "@skillcdn/console/plugin/web";
import type { DiscordChoices, DiscordServerView, DiscordStatus } from "../../shared/contracts.js";
import {
  actions,
  badge,
  beside,
  button,
  callout,
  DASH,
  DISCORD_AUTHORIZE,
  dateTimeIn,
  el,
  errorBlock,
  errorText,
  factsBeside,
  factsPlain,
  field,
  form,
  input,
  muted,
  type Option,
  onSubmit,
  panel,
  panelWith,
  personLabel,
  runCommand,
  select,
  statusLine,
  step,
  submitButton,
  toolbar,
  twice,
} from "../ui.js";
import type { Words } from "../words.js";

const SETTINGS = "/settings/plugins/messenger";
/** Where an application is made and its addresses are pasted. */
const PORTAL = "https://discord.com/developers/applications";
/** An id of Discord's, as its field shows one that is empty. */
const ID = "123456789012345678";
/** What a choice or a field says where nothing is named. */
const NONE = "none";

type DiscordConnectionWords = Words["connection"]["discord"];

/** What Discord lists of a server, or why it could not be read. */
type Listed = { readonly choices: DiscordChoices } | { readonly refused: unknown };

/** What Discord lists of each server, asked once and kept until it is asked for again. */
export interface ServerLists {
  of(guildId: string): Listed | undefined;
  read(guildId: string): Promise<Listed>;
  /** Forgets what one server lists, or every one of them, to be asked for again. */
  forget(guildId?: string): void;
}

export function serverLists(frame: PluginFrame): ServerLists {
  const kept = new Map<string, Listed>();
  const asked = new Map<string, Promise<Listed>>();
  return {
    of: (guildId) => kept.get(guildId),
    read: (guildId) => {
      const waiting = asked.get(guildId);
      if (waiting !== undefined) {
        return waiting;
      }
      const reading = frame
        .query("discord-choices", { server: guildId })
        .then(
          (answer): Listed => ({ choices: answer as DiscordChoices }),
          (refused: unknown): Listed => ({ refused }),
        )
        .then((listed) => {
          kept.set(guildId, listed);
          asked.delete(guildId);
          return listed;
        });
      asked.set(guildId, reading);
      return reading;
    },
    forget: (guildId) => {
      if (guildId === undefined) {
        kept.clear();
      } else {
        kept.delete(guildId);
      }
    },
  };
}

/** One thing a server names: its control, and what it says, an id or `none`. */
interface Naming {
  readonly node: HTMLElement;
  value(): string;
}

/** A field that takes an id of Discord's, where what the server has could not be listed. */
function byId(kept: string | null): Naming {
  const node = input("text", { value: kept ?? "", placeholder: ID, maxLength: 20 });
  node.inputMode = "numeric";
  return {
    node,
    value: () => (node.value.trim().length === 0 ? NONE : node.value.trim()),
  };
}

/** A choice among what the server has: none, what is there, and what is named and there no more. */
function fromList(
  d: DiscordConnectionWords,
  options: readonly Option[],
  kept: string | null,
  gone: string,
): Naming {
  const missing = kept !== null && !options.some((option) => option.value === kept);
  const node = select(
    [
      { value: NONE, label: d.nameNone },
      ...(missing ? [{ value: kept, label: gone, locked: kept }] : []),
      ...options,
    ],
    kept ?? NONE,
  );
  return { node, value: () => node.value };
}

/** While what the server has is being read: the control stands there, and nothing is chosen in it. */
function waiting(d: DiscordConnectionWords): HTMLElement {
  const node = select([{ value: NONE, label: d.listing }], NONE);
  node.disabled = true;
  return node;
}

/** A server's form: the two roles and the entrance, from Discord's lists or by their ids. */
function namesForm(
  frame: PluginFrame,
  words: Words,
  server: DiscordServerView,
  listed: Listed | undefined,
  said: HTMLElement,
  again: () => void,
): HTMLElement {
  const d = words.connection.discord;
  const fields = (one: HTMLElement, two: HTMLElement, three: HTMLElement): HTMLElement => {
    const row = el("div", "sc-field-row");
    row.append(
      field(d.memberRole, one, d.memberRoleHint),
      field(d.agentRole, two, d.agentRoleHint),
      field(d.entrance, three, d.entranceHint),
    );
    return row;
  };
  // The invite is nothing Discord lists to the bot: it is pasted, and the command asks Discord of it.
  const invite = input("url", {
    value: server.inviteUrl ?? "",
    placeholder: d.invitePlaceholder,
    maxLength: 100,
  });
  const inviteField = field(d.invite, invite, d.inviteHint);
  if (listed === undefined) {
    invite.disabled = true;
    return form(fields(waiting(d), waiting(d), waiting(d)), inviteField, said);
  }
  const notes: HTMLElement[] = [];
  let memberRole: Naming;
  let agentRole: Naming;
  let entrance: Naming;
  if ("choices" in listed) {
    const { roles, channels, givesRoles } = listed.choices;
    const roleOptions = roles.map((role) => ({
      value: role.id,
      label: role.name,
      locked: role.refused === null ? undefined : d.roleRefused[role.refused],
    }));
    const channelOptions = channels.map((channel) => ({
      value: channel.id,
      label: `#${channel.name}`,
      group: channel.category ?? undefined,
      locked: channel.refused === null ? undefined : d.channelSilent,
    }));
    memberRole = fromList(d, roleOptions, server.memberRoleId, d.roleGone);
    agentRole = fromList(d, roleOptions, server.agentRoleId, d.roleGone);
    entrance = fromList(d, channelOptions, server.entranceChannelId, d.channelGone);
    if (!givesRoles) {
      notes.push(callout(d.givesNoRoles.title, d.givesNoRoles.body, "warning"));
    } else if (roles.every((role) => role.refused !== null)) {
      // A new server has none but everyone's: without a word the two choices are only empty.
      notes.push(callout(d.noRoleToName.title, d.noRoleToName.body));
    }
  } else {
    // Discord could not list them: an id still names one, and the command checks it.
    memberRole = byId(server.memberRoleId);
    agentRole = byId(server.agentRoleId);
    entrance = byId(server.entranceChannelId);
    notes.push(callout(d.notListed, errorText(listed.refused, words), "warning"));
  }
  const save = submitButton(d.save, "primary");
  const node = form(
    ...notes,
    fields(memberRole.node, agentRole.node, entrance.node),
    inviteField,
    actions(save, button(d.listAgain, again, "secondary")),
    said,
  );
  // Only what was changed is said, so that Discord is asked of nothing that stands as it was.
  const changed = (name: string, naming: Naming, kept: string | null) =>
    naming.value() === (kept ?? NONE) ? {} : { [name]: naming.value() };
  onSubmit(node, async () => {
    await runCommand(frame, save, said, words, "discord-server", {
      server: server.guildId,
      ...changed("member-role", memberRole, server.memberRoleId),
      ...changed("agent-role", agentRole, server.agentRoleId),
      ...changed("entrance", entrance, server.entranceChannelId),
      ...changed(
        "invite",
        {
          node: invite,
          value: () => (invite.value.trim().length === 0 ? NONE : invite.value.trim()),
        },
        server.inviteUrl,
      ),
    });
  });
  return node;
}

/** The agents' channel: by its name, or the way to make it once the server names their role. */
function agentsChannel(
  words: Words,
  server: DiscordServerView,
  listed: Listed | undefined,
  make: (label: string) => HTMLButtonElement,
): Node {
  const d = words.connection.discord;
  const id = server.agentsChannelId;
  if (id !== null) {
    const stands = listed !== undefined && "choices" in listed ? listed.choices.agentsChannel : id;
    if (stands === null) {
      return beside(badge(d.agentsChannelGone, "warning"), make(d.remakeAgentsChannel));
    }
    return typeof stands === "string"
      ? el("span", "mono", stands)
      : beside(el("span", "", `#${stands.name}`), el("span", "sc-fine mono", stands.id));
  }
  return server.agentRoleId === null
    ? el("span", "sc-muted", d.agentsChannelNeedsRole)
    : beside(make(d.makeAgentsChannel), el("span", "sc-fine", d.agentsChannelHint));
}

/** A server: its name, its id and how it stands, then what may be done with it. */
function serverBlock(
  frame: PluginFrame,
  words: Words,
  server: DiscordServerView,
  lists: ServerLists,
): HTMLElement {
  const w = words.connection;
  const d = w.discord;
  const when = dateTimeIn(frame.context.language);
  const pending = server.state === "pending";
  const guildId = server.guildId;
  // One line for every press of the server, kept over the drawing that follows a command.
  const said = statusLine(`discord-${guildId}`);
  const run = (press: HTMLButtonElement, args: Readonly<Record<string, unknown>>): void => {
    void runCommand(frame, press, said, words, "discord-server", { server: guildId, ...args });
  };
  const block = el("div", "discord-server");
  const head = el("div", "discord-server-head");
  head.append(
    beside(
      el("span", "sc-name", server.name ?? guildId),
      el("span", "mono", guildId),
      badge(pending ? w.waiting : d.connected, pending ? "warning" : "success"),
      // The one the workspace names for its agents, in the console's settings.
      ...(server.ofWorkspace ? [badge(d.ofWorkspace, "accent")] : []),
    ),
  );
  block.append(head);
  if (server.problem !== null) {
    block.append(callout(w.problem, `${server.problem} (${when(server.problemAt)})`, "warning"));
  }
  const accept = (kind: "primary" | "secondary"): HTMLButtonElement => {
    const press: HTMLButtonElement = button(
      w.accept,
      () => run(press, { accept: true }),
      kind,
      true,
    );
    return press;
  };
  if (pending) {
    // Accepting it is an administrator's: whoever else keeps the messenger is told so.
    block.append(
      toolbar(
        server.mayAccept ? accept("primary") : el("span", "sc-fine", w.acceptedByAdministrator),
        twice(d.leave, d.leaveSure, (press) => run(press, { leave: true })),
      ),
      said,
    );
    return block;
  }

  // Connected, the way out stands at the right of its name, apart from what is saved below.
  head.append(twice(d.remove, d.removeSure, (press) => run(press, { disconnect: true })));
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
  const channel = el("span", "");
  const names = el("div", "stack");
  const make = (label: string): HTMLButtonElement => {
    const press: HTMLButtonElement = button(
      label,
      () => {
        // The channel made is among those listed next.
        lists.forget(guildId);
        run(press, { "agents-channel": true });
      },
      "secondary",
      true,
    );
    return press;
  };
  const fill = (listed: Listed | undefined): void => {
    channel.replaceChildren(agentsChannel(words, server, listed, make));
    names.replaceChildren(namesForm(frame, words, server, listed, said, read));
  };
  const read = (): void => {
    fill(undefined);
    void lists.read(guildId).then(fill);
  };
  const listed = lists.of(guildId);
  if (listed === undefined) {
    read();
  } else {
    fill(listed);
  }
  block.append(
    names,
    factsBeside([
      [d.agentsChannel, channel],
      [d.accounts, accounts],
      [
        d.acceptedBy,
        by === null
          ? DASH
          : server.acceptedAt === null
            ? personLabel(by)
            : `${personLabel(by)} · ${when(server.acceptedAt)}`,
      ],
    ]),
  );
  return block;
}

/** The press that reads the application and its servers, and the line it says how that went on. */
function reading(
  frame: PluginFrame,
  words: Words,
  label: string,
  kind: "primary" | "secondary",
  before: () => void = () => {},
) {
  const said = statusLine("discord-app");
  const read: HTMLButtonElement = button(
    label,
    () => {
      before();
      void runCommand(frame, read, said, words, "discord-connect");
    },
    kind,
    true,
  );
  return { read, said };
}

/**
 * The steps that set Discord up. The first that is not done is the one open, with what it takes:
 * the ones after it wait folded, as Slack's do.
 */
function setupSteps(
  frame: PluginFrame,
  words: Words,
  status: DiscordStatus,
  installUrl: string | null,
): { readonly node: HTMLElement; readonly done: boolean } {
  const w = words.connection;
  const d = w.discord;
  const when = dateTimeIn(frame.context.language);
  const { app, secrets, servers } = status;
  const secret = secrets.discordClientSecret.set;
  const steps = [
    { name: "token", done: secrets.discordBotToken.set },
    { name: "application", done: app !== null },
    { name: "signIn", done: secret && app?.endpointSet === true && app.redirectSet },
    { name: "server", done: servers.length > 0 },
  ] as const;
  const first = steps.find((one) => !one.done)?.name;

  // Each opened from the press itself, before anything waits, as a frame's links must be.
  const portal = (): HTMLElement =>
    button(d.openPortal, () => frame.open(PORTAL), "secondary", true);
  const settings = (): HTMLElement =>
    button(words.openSettings, () => frame.navigate(SETTINGS), "secondary", true);
  const again = (): HTMLElement[] => {
    const { read, said } = reading(frame, words, d.readAgain, "secondary");
    return [toolbar(read, portal(), settings()), said];
  };
  const address = (url: string | null, set: boolean): Node =>
    url === null
      ? el("span", "mono", DASH)
      : beside(
          el("span", "mono", url),
          badge(set ? d.atDiscord : d.notAtDiscord, set ? "success" : "warning"),
        );

  const body = (name: (typeof steps)[number]["name"], done: boolean): HTMLElement[] => {
    switch (name) {
      case "token":
        return done ? [muted(w.secretPasted)] : [muted(d.tokenHow), toolbar(portal(), settings())];
      case "application": {
        if (app !== null) {
          return [
            beside(
              el("span", "sc-name", app.name),
              el("span", "mono", app.applicationId),
              el("span", "sc-fine", d.checked(when(app.checkedAt))),
            ),
          ];
        }
        const { read, said } = reading(frame, words, d.read, "primary");
        return [muted(d.notRead), toolbar(read), said];
      }
      case "signIn":
        return [
          // Each label over its value: an address is one line there, to be copied whole.
          factsPlain([
            [
              d.clientSecret,
              badge(secret ? w.secretPasted : w.secretUnset, secret ? "success" : "warning"),
            ],
            [d.redirect, address(status.redirectUrl, app?.redirectSet === true)],
            [d.interactions, address(status.interactionsUrl, app?.endpointSet === true)],
          ]),
          ...(done ? [] : [muted(d.pasteHint), ...again()]),
        ];
      case "server": {
        if (done) {
          return [muted(servers.map((one) => one.name ?? one.guildId).join(", "))];
        }
        const { read, said } = reading(frame, words, d.readAgain, "secondary");
        const add =
          installUrl === null
            ? []
            : [button(d.addBot, () => frame.open(installUrl), "primary", true)];
        return [muted(d.addBotHint), toolbar(...add, read), said];
      }
    }
  };
  const node = el("ol", "steps");
  for (const { name, done } of steps) {
    const state = done ? "done" : name === first ? "todo" : "blocked";
    node.append(
      step(state, d.steps[name], words, ...(state === "blocked" ? [] : body(name, done))),
    );
  }
  return { node, done: first === undefined };
}

/** The panes of Discord, for the main column of the connection page. */
export function discordPanels(
  frame: PluginFrame,
  words: Words,
  status: DiscordStatus,
  lists: ServerLists,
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
    // What is left to set up, the line `discord-status` says to an agent too. Set up, with the
    // agents sent to a server that is not accepted here, something is wrong still, and so it is
    // where what it was set up with broke, which the top of the page says.
    ...(status.next === "ready" && status.agentsServer.state === "elsewhere"
      ? [callout(w.next, status.text, "warning")]
      : status.next === "ready" && status.broken.length > 0
        ? []
        : [callout(status.next === "ready" ? w.ready : w.next, status.text)]),
  ];
  if (app !== null && app.problem !== null) {
    parts.push(callout(w.problem, `${app.problem} (${when(app.problemAt)})`, "warning"));
  }
  if (app?.botPublic === true) {
    parts.push(callout(d.botPublic.title, d.botPublic.body, "warning"));
  }
  // The link that adds the bot is opened only where it is Discord's own page of it.
  const installUrl = status.installUrl?.startsWith(DISCORD_AUTHORIZE) ? status.installUrl : null;
  const steps = setupSteps(frame, words, status, installUrl);
  if (steps.done) {
    // Done once, they are looked at now and then: folded under a press, as Slack's app is.
    const more = el("details", "more");
    more.append(
      el("summary", "sc-button sc-button-secondary sc-button-sm", d.showSteps),
      steps.node,
    );
    parts.push(muted(d.linked(String(status.linked.people), String(status.linked.agents))), more);
  } else {
    parts.push(steps.node);
  }
  const panels = [panel(d.title, ...parts)];
  if (status.servers.length > 0) {
    const list = el("div", "sc-divided discord-servers");
    list.append(...status.servers.map((server) => serverBlock(frame, words, server, lists)));
    const has = (state: DiscordServerView["state"]): boolean =>
      status.servers.some((server) => server.state === state);
    // While a step is open the press that reads stands in it, and here once they are all done.
    const { read, said } = reading(frame, words, d.readServers, "secondary", () => lists.forget());
    panels.push(
      panelWith(
        d.servers,
        [
          toolbar(
            ...(steps.done ? [read] : []),
            ...(installUrl === null
              ? []
              : [button(d.addBot, () => frame.open(installUrl), "secondary", true)]),
          ),
        ],
        ...(steps.done ? [said] : []),
        // What a role is given for is said once, over the servers that name one.
        ...(has("connected") ? [muted(d.rolesLead)] : []),
        list,
        ...(has("pending") ? [muted(d.acceptHint)] : []),
      ),
    );
  }
  return panels;
}

/** The pane that stands for Discord's where its status could not be read. */
export function discordFailed(words: Words, error: unknown): HTMLElement {
  return panel(words.connection.discord.title, errorBlock(error, words));
}
