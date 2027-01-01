// The routes page: which kind goes to which channel of which workspace or Discord server, in which
// language and under whose name, with the way to take one away, and a form that adds one, its
// channels listed from Slack or Discord for the place chosen. A channel at Discord that everyone in
// the server reads is saved only once it is said, in the form, that they may.
import type { PluginFrame } from "@skillcdn/console/plugin/web";
import {
  type ChannelView,
  type DiscordStatus,
  LANGUAGES,
  type Language,
  languageOf,
  type Messenger,
  ROUTE_AS,
  ROUTE_KINDS,
  type RouteAs,
  type RouteKind,
  type RouteView,
  type StatusReport,
} from "../../shared/contracts.js";
import {
  actions,
  button,
  callout,
  check,
  clear,
  columns,
  empty,
  errorBlock,
  errorText,
  field,
  form,
  group,
  muted,
  onSubmit,
  optionCards,
  page,
  pageHead,
  panel,
  pills,
  row,
  runCommand,
  say,
  select,
  sequenced,
  statusLine,
  submitButton,
  table,
  watch,
} from "../ui.js";
import type { Words } from "../words.js";

const MESSENGERS: Readonly<Record<Messenger, string>> = { slack: "Slack", discord: "Discord" };

/** Where a route may go: a Slack workspace, or a Discord server an administrator accepted. */
interface Place {
  readonly id: string;
  readonly name: string;
  readonly messenger: Messenger;
}

function placesOf(status: StatusReport, discord: DiscordStatus | null): Place[] {
  return [
    ...status.workspaces.map(({ teamId, teamName }) => ({
      id: teamId,
      name: teamName ?? teamId,
      messenger: "slack" as const,
    })),
    ...(discord?.servers ?? [])
      .filter((server) => server.state === "connected")
      .map(({ guildId, name }) => ({
        id: guildId,
        name: name ?? guildId,
        messenger: "discord" as const,
      })),
  ];
}

/** A place where both messengers have some: two may go by one name. */
const placeIn = (name: string, messenger: Messenger): string =>
  `${name} · ${MESSENGERS[messenger]}`;

const bothIn = (where: readonly { readonly messenger: Messenger }[]): boolean =>
  new Set(where.map((one) => one.messenger)).size > 1;

function routeRows(
  frame: PluginFrame,
  words: Words,
  routes: readonly RouteView[],
  withPlace: boolean,
  both: boolean,
): HTMLTableRowElement[] {
  const w = words.routes;
  return routes.map((route) => {
    const status = statusLine();
    const remove = button(
      w.remove,
      () => {
        void runCommand(frame, remove, status, words, "unroute", { id: route.id });
      },
      "ghost",
      true,
    );
    const cellContent = document.createElement("span");
    cellContent.append(remove, status);
    const place = route.teamName ?? route.teamId;
    const where = both ? placeIn(place, route.messenger) : place;
    return row([
      w.kinds[route.kind],
      `#${route.channelName}`,
      ...(withPlace ? [route.connected ? where : `${where} (${w.placeGone})`] : []),
      words.languages[route.language],
      w.asNames[route.as],
      cellContent,
    ]);
  });
}

function addForm(
  frame: PluginFrame,
  words: Words,
  language: Language,
  places: readonly Place[],
): HTMLElement {
  const w = words.routes;
  const connected = places.length > 0;
  const both = bothIn(places);
  const where = select(
    places.map((place) => ({
      value: place.id,
      label: both ? placeIn(place.name, place.messenger) : place.name,
    })),
    places[0]?.id,
  );
  const chosen = () => places.find((place) => place.id === where.value) ?? null;
  const atDiscord = () => chosen()?.messenger === "discord";
  const kind = select(
    ROUTE_KINDS.map((value) => ({ value, label: w.kinds[value] })),
    ROUTE_KINDS[0],
  );
  const kindHint = muted(w.kindHints[ROUTE_KINDS[0]]);
  kind.addEventListener("change", () => {
    kindHint.textContent = w.kindHints[kind.value as RouteKind] ?? "";
  });
  const said = statusLine("add");
  let channel = select([]);
  let channelRow: HTMLElement = field(w.channel, channel);
  let channels: readonly ChannelView[] = [];
  // Everyone in a Discord server reads a channel nobody closed to them, whoever the console does
  // not know among them: that they may read of someone's leave is said by a person, of this channel.
  const open = () =>
    atDiscord() && channels.some((one) => one.id === channel.value && !one.private);
  let mayRead = check(w.openMay, false);
  let warning = callout(w.open.title, w.open.body, "warning", mayRead.node);
  const drawWarning = () => {
    mayRead = check(w.openMay, false);
    const next = callout(w.open.title, w.open.body, "warning", mayRead.node);
    next.hidden = !open();
    warning.replaceWith(next);
    warning = next;
  };
  const drawChannels = (first: string) => {
    channel = select(
      [
        { value: "", label: first },
        ...channels.map((found) => ({
          value: found.id,
          label: `#${found.name}${
            atDiscord()
              ? found.private
                ? ""
                : ` (${w.channelOpen})`
              : found.private
                ? ` (${w.channelPrivate})`
                : ""
          }`,
          ...(found.category === null ? {} : { group: found.category }),
        })),
      ],
      "",
    );
    channel.disabled = channels.length === 0;
    channel.addEventListener("change", drawWarning);
    const next = field(w.channel, channel, atDiscord() ? w.channelMissing : undefined);
    channelRow.replaceWith(next);
    channelRow = next;
    drawWarning();
  };
  // The channels are the messenger's to list, of the place chosen: before one is connected there
  // are none to ask for.
  const listChannels = () => {
    const asked = where.value;
    channels = [];
    drawChannels(w.channelPick);
    void frame
      .query("channels", { workspace: asked })
      .then((answer) => {
        // Another place may have been chosen while this one's were read.
        if (where.value === asked) {
          channels = answer as readonly ChannelView[];
          drawChannels(channels.length === 0 ? w.noChannels : w.channelPick);
        }
      })
      .catch((error: unknown) => {
        if (where.value === asked) {
          say(said, errorText(error, words), "error");
        }
      });
  };
  const languages = pills<Language>(
    LANGUAGES.map((value) => ({ value, label: words.languages[value] })),
    language,
    w.language,
  );
  const as = optionCards<RouteAs>(
    ROUTE_AS.map((value) => ({ value, label: w.asNames[value], hint: w.asHints[value] })),
    "person",
    w.as,
  );
  // A bot writes at Discord under its own name alone, so that there is nothing to choose there.
  const asChosen = group(w.as, as.node);
  const asBot = group(w.as, muted(w.asAtDiscord));
  const drawPlace = () => {
    asChosen.hidden = atDiscord();
    asBot.hidden = !atDiscord();
  };
  drawPlace();
  if (connected) {
    listChannels();
    where.addEventListener("change", () => {
      clear(said);
      drawPlace();
      listChannels();
    });
  } else {
    drawChannels(w.connectFirst);
  }
  const submit = submitButton(w.save);
  // Before a messenger is connected, the form shows what a route is, and saves nothing.
  submit.disabled = !connected;
  const node = form(
    field(w.kind, kind),
    kindHint,
    ...(places.length > 1 ? [field(both || atDiscord() ? w.place : w.workspace, where)] : []),
    channelRow,
    warning,
    group(w.language, languages.node),
    asChosen,
    asBot,
    actions(submit),
    said,
  );
  onSubmit(node, async () => {
    if (channel.value === "") {
      say(said, w.channelPick, "error");
      return;
    }
    if (open() && !mayRead.checked()) {
      say(said, w.openFirst, "error");
      return;
    }
    await runCommand(frame, submit, said, words, "route", {
      workspace: where.value,
      channel: channel.value,
      kind: kind.value,
      language: languages.value(),
      ...(atDiscord() ? { open: open() } : { as: as.value() }),
    });
  });
  return panel(w.add, node);
}

export async function renderRoutes(
  root: HTMLElement,
  frame: PluginFrame,
  words: Words,
): Promise<void> {
  const w = words.routes;
  const node = page();
  root.replaceChildren(node);
  const draw = sequenced(async (fresh) => {
    let routes: readonly RouteView[];
    let status: StatusReport;
    let discord: DiscordStatus | null;
    try {
      [routes, status, discord] = await Promise.all([
        frame.query("routes") as Promise<readonly RouteView[]>,
        frame.query("slack-status") as Promise<StatusReport>,
        // Slack's routes are kept without it: what is wrong at Discord is the Connection page's.
        (frame.query("discord-status") as Promise<DiscordStatus>).catch(() => null),
      ]);
    } catch (error) {
      node.replaceChildren(errorBlock(error, words));
      return;
    }
    if (!fresh()) {
      return;
    }
    const places = placesOf(status, discord);
    // Where each route goes is said where there is more than one place to tell apart.
    const withPlace = places.length > 1 || routes.some((route) => !route.connected);
    const both = bothIn([...places, ...routes]);
    const parts: HTMLElement[] = [pageHead(w.title, w.lead)];
    // The routes there are lead, under the note that no messenger is connected, as every page's note
    // stands at the top of its main column; the form that adds one stands beside them.
    parts.push(
      columns(
        [
          ...(places.length > 0
            ? []
            : [callout(w.notConnected.title, w.notConnected.body, "warning")]),
          panel(
            w.list,
            routes.length === 0
              ? empty(w.none)
              : table(
                  [
                    w.kind,
                    w.channel,
                    ...(withPlace
                      ? [
                          routes.some((one) => one.messenger === "discord") || both
                            ? w.place
                            : w.workspace,
                        ]
                      : []),
                    w.language,
                    w.as,
                    "",
                  ],
                  routeRows(frame, words, routes, withPlace, both),
                ),
          ),
        ],
        [
          addForm(
            frame,
            words,
            status.workspaceLanguage ?? languageOf(frame.context.language),
            places,
          ),
        ],
      ),
    );
    node.replaceChildren(...parts);
  });
  await draw();
  watch(frame, draw);
}
