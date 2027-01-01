// The people page: each person and how they stand with Slack, matched to an account by email or
// why not, with the way to match everyone again now; and under them whoever linked an account at
// Discord, a person by a sign-in there and an agent account by its bot's mark, with how their
// roles stand and the way to drop a link, and whoever is asked to link and has not. The pictures
// come through the bridge.
import type { PluginFrame } from "@skillcdn/console/plugin/web";
import type { DiscordPeopleReport, MatchState, PeopleReport } from "../../shared/contracts.js";
import {
  badge,
  beside,
  button,
  callout,
  DASH,
  dateTimeIn,
  el,
  empty,
  errorBlock,
  group,
  muted,
  page,
  pageHead,
  panel,
  panelWith,
  pills,
  row,
  runCommand,
  sequenced,
  statusLine,
  type Tone,
  table,
  toolbar,
  twice,
  watch,
  who,
} from "../ui.js";
import type { Words } from "../words.js";

/** The states of whoever has no account, each with what mends it; then the one of who has. */
const UNMATCHED = ["no_email", "no_account", "not_checked"] as const;
const STATES: readonly MatchState[] = [...UNMATCHED, "matched"];
const TONES: Readonly<Record<MatchState, Tone>> = {
  matched: "success",
  no_email: "warning",
  no_account: "neutral",
  not_checked: "neutral",
};

/** What each state in the list means for whoever has no account, where someone stands in it. */
function hintsOf(
  report: PeopleReport,
  chosen: MatchState | "all",
  words: Words,
): HTMLParagraphElement[] {
  const w = words.people;
  return UNMATCHED.filter(
    (state) => report.counts[state] > 0 && (chosen === "all" || chosen === state),
  ).map((state) => {
    const line = muted("");
    line.append(badge(w.states[state], TONES[state]), ` ${w.stateHints[state]}`);
    return line;
  });
}

/**
 * Who is asked to link at Discord and has not, by name, people before agent accounts: whom whoever
 * keeps the messenger would otherwise find by holding the links against the console's people.
 */
function unlinkedPart(
  frame: PluginFrame,
  words: Words,
  report: DiscordPeopleReport,
): HTMLElement[] {
  const w = words.people;
  const d = w.discord;
  if (report.unlinkedTotal === 0) {
    return [];
  }
  const people = report.unlinked.map((one) =>
    one.kind === "agent"
      ? beside(who(frame, one.person), badge(d.kinds.agent, "accent"))
      : who(frame, one.person),
  );
  return [
    group(d.unlinked(String(report.unlinkedTotal)), toolbar(...people), muted(d.unlinkedHint)),
    ...(report.unlinkedTotal > report.unlinked.length
      ? [muted(w.more(String(report.unlinked.length), String(report.unlinkedTotal)))]
      : []),
  ];
}

/** Who is linked at Discord: a row each, with the press that drops the link; then who is not. */
function discordPanel(frame: PluginFrame, words: Words, report: DiscordPeopleReport): HTMLElement {
  const w = words.people;
  const d = w.discord;
  const when = dateTimeIn(frame.context.language);
  if (report.total === 0) {
    return panel(d.title, muted(d.nobody), ...unlinkedPart(frame, words, report));
  }
  // One line for every press of the panel, kept over the drawing that follows a command.
  const said = statusLine("discord-people");
  const rows = report.people.map((link) => {
    const account = el("span", "accounts");
    account.append(el("span", "", link.name), el("span", "mono discord-id", link.userId));
    const unlink = twice(d.unlink, d.unlinkSure, (press) => {
      void runCommand(frame, press, said, words, "discord-unlink", { person: link.person.login });
    });
    return row([
      who(frame, link.person),
      badge(d.kinds[link.kind], link.kind === "agent" ? "accent" : "neutral"),
      account,
      el("span", "when", when(link.linkedAt)),
      link.roles.of === 0 ? DASH : d.rolesOf(String(link.roles.given), String(link.roles.of)),
      unlink,
    ]);
  });
  // Six columns: the table reads at a width wider than a table's own, and scrolls in its pane.
  const list = el("div", "discord-links");
  list.append(table([w.person, d.kind, d.account, d.linkedAt, d.roles, ""], rows));
  return panel(
    d.title,
    muted(d.lead),
    list,
    ...(report.total > report.people.length
      ? [muted(w.more(String(report.people.length), String(report.total)))]
      : []),
    said,
    ...unlinkedPart(frame, words, report),
  );
}

export async function renderPeople(
  root: HTMLElement,
  frame: PluginFrame,
  words: Words,
): Promise<void> {
  const w = words.people;
  const when = dateTimeIn(frame.context.language);
  const node = page();
  root.replaceChildren(node);
  let chosen: MatchState | "all" = "all";
  const draw = sequenced(async (fresh) => {
    let report: PeopleReport;
    // Discord's links are asked beside Slack's, and their refusal costs Slack's part nothing.
    const asked = frame.query("discord-people", { limit: 200 }).then(
      (answer) => discordPanel(frame, words, answer as DiscordPeopleReport),
      (error: unknown) => panel(words.people.discord.title, errorBlock(error, words)),
    );
    try {
      report = (await frame.query("slack-people", {
        ...(chosen === "all" ? {} : { state: chosen }),
        limit: 200,
      })) as PeopleReport;
    } catch (error) {
      node.replaceChildren(errorBlock(error, words));
      return;
    }
    const discord = await asked;
    if (!fresh()) {
      return;
    }
    const matchStatus = statusLine("match");
    const matchNow = button(w.matchNow, () => {
      void runCommand(frame, matchNow, matchStatus, words, "slack-match");
    });
    matchNow.disabled = !report.connected;
    const parts: HTMLElement[] = [pageHead(w.title, w.lead, matchNow)];
    parts.push(matchStatus);
    if (!report.connected) {
      parts.push(callout(w.notConnected.title, w.notConnected.body, "warning"));
    }
    // The counts are on the filter's chips; the bar says beside them when the matching last ran.
    const lastMatched = el(
      "span",
      "sc-muted small",
      `${w.lastMatched}: ${report.matchedAt === null ? w.neverMatched : w.matchedAt(when(report.matchedAt))}`,
    );
    const filter = pills<MatchState | "all">(
      [
        { value: "all", label: w.all },
        ...STATES.map((state) => ({
          value: state,
          label: `${w.states[state]} ${report.counts[state]}`,
        })),
      ],
      chosen,
      w.state,
      (value) => {
        chosen = value;
        void draw();
      },
    );
    // One account by its name; several each with its workspace, one under another.
    const teamName = new Map(
      report.workspaces.map((workspace) => [
        workspace.teamId,
        workspace.teamName ?? workspace.teamId,
      ]),
    );
    const accounts = (slack: PeopleReport["people"][number]["slack"]): HTMLElement => {
      if (report.workspaces.length <= 1) {
        return el("span", "", slack.map((account) => account.name).join(", "));
      }
      const list = el("span", "accounts");
      for (const account of slack) {
        list.append(
          el("span", "", w.accountIn(account.name, teamName.get(account.teamId) ?? account.teamId)),
        );
      }
      return list;
    };
    // A person, and beside them their account or the word for why they have none. What that word
    // means, and what mends it, is one sentence for everyone of a state: said once over the table,
    // which a phone then shows whole.
    const rows = report.people.map((match) => {
      const state = badge(w.states[match.state], TONES[match.state]);
      return row([
        who(frame, match.person),
        match.slack.length === 0 ? state : beside(state, accounts(match.slack)),
      ]);
    });
    const list = el("div", "matches");
    list.append(table([w.person, w.account], rows));
    parts.push(
      panelWith(
        null,
        [filter.node, lastMatched],
        ...hintsOf(report, chosen, words),
        rows.length === 0 ? empty(w.nobody) : list,
        ...(report.total > report.people.length
          ? [muted(w.more(String(report.people.length), String(report.total)))]
          : []),
      ),
      discord,
    );
    node.replaceChildren(...parts);
  });
  await draw();
  watch(frame, draw);
}
