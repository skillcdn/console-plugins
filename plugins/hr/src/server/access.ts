// Who may do and see what, in one place: the roles of the manifest, the person a call acts as, who
// stands above whom in the console and the configuration. Every command and query asks here before
// it reads or writes another person's leave, so that the pages and the command line refuse the
// same things.
import { type PluginContext, PluginError } from "@skillcdn/console/plugin";
import type { ApprovalStep, Config } from "../shared/contracts.js";
import { lineFor, type Staff, type Standing } from "./leave/approval.js";
import type { Directory } from "./store.js";
import { serverWords } from "./words.js";

export const ROLE_MEMBER = "member";
export const ROLE_HR = "hr";

export interface Actor {
  /** The person's id, `console` for a job or a hook, `plugin:<key>` for a plugin calling as itself. */
  readonly id: string;
  readonly login: string;
  readonly name: string | null;
  /** The language to refuse them in. */
  readonly language: string;
  readonly isConsole: boolean;
  /** Whether a person acts: themselves, through their agent, or through a plugin acting for them. */
  readonly isPerson: boolean;
  readonly hr: boolean;
  readonly admin: boolean;
  /** The plugin the call came through, for its person, by key; null where the person called. */
  readonly via: string | null;
}

export function actorOf(ctx: PluginContext): Actor {
  const roles = ctx.caller.roles;
  if (ctx.caller.kind === "console") {
    return {
      id: "console",
      login: "console",
      name: null,
      language: ctx.language,
      isConsole: true,
      isPerson: false,
      hr: true,
      admin: true,
      via: null,
    };
  }
  if (ctx.caller.kind === "plugin") {
    // A plugin calling for a person is that person, with the roles both hold and in their language,
    // never an administrator by that (ADR-0010); calling as itself, it is its granted roles alone.
    const { plugin } = ctx.caller;
    const person = ctx.caller.for;
    if (person !== null) {
      return {
        id: person.id,
        login: person.login,
        name: person.name,
        language: ctx.language,
        isConsole: false,
        isPerson: true,
        hr: roles.includes(ROLE_HR),
        admin: false,
        via: plugin,
      };
    }
    return {
      id: `plugin:${plugin}`,
      login: plugin,
      name: null,
      language: ctx.language,
      isConsole: false,
      isPerson: false,
      hr: roles.includes(ROLE_HR),
      admin: false,
      via: plugin,
    };
  }
  const { person } = ctx.caller;
  return {
    id: person.id,
    login: person.login,
    name: person.name,
    language: ctx.language,
    isConsole: false,
    isPerson: true,
    hr: person.admin || roles.includes(ROLE_HR),
    admin: person.admin,
    via: null,
  };
}

/** Refuses unless the caller is HR. */
export function requireHr(actor: Actor): void {
  if (!actor.hr) {
    throw new PluginError("hr_only", serverWords(actor.language).refused.hrOnly);
  }
}

/**
 * Refuses HR keeping their own leave: a balance given or taken, a line of it reversed, their record
 * written or their last day, or their approved leave cancelled past its kind's rule, are another
 * HR's or an administrator's, as nobody approves their own leave. An administrator of the console,
 * who answers for everything and may grant HR to anyone, keeps their own.
 */
export function requireNotOwn(actor: Actor, personId: string): void {
  if (actor.isPerson && actor.id === personId && !actor.admin) {
    throw new PluginError("own_record", serverWords(actor.language).refused.ownRecord);
  }
}

/** Refuses a job's, a hook's or a plugin's own caller where a person is needed. */
export function requirePerson(actor: Actor): void {
  if (!actor.isPerson) {
    throw new PluginError("person_only", serverWords(actor.language).refused.personOnly);
  }
}

/**
 * Who stands above a person, the nearest first: their manager in the console, that manager's, and
 * on up. Whoever has left is passed through, since the line above them stands.
 */
export function managersOf(personId: string, directory: Directory): string[] {
  const managers: string[] = [];
  const seen = new Set([personId]);
  let at = directory.get(personId)?.managerId ?? null;
  while (at !== null && !seen.has(at)) {
    seen.add(at);
    const known = directory.get(at);
    if (known === undefined) {
      break;
    }
    if (known.status === "active") {
      managers.push(at);
    }
    at = known.managerId ?? null;
  }
  return managers;
}

/** What is known of a person for their line. */
export function standingOf(personId: string, directory: Directory): Standing {
  return { personId, managers: managersOf(personId, directory) };
}

/**
 * The people the actor manages, at any depth: those who stand below them in the console. A
 * manager's manager holds what the manager holds, so that the reach is the whole of what is below.
 */
export function reachOf(actor: Actor, directory: Directory): ReadonlySet<string> {
  const reach = new Set<string>();
  // A plugin calling for a person holds the roles both hold, and `manager`, which follows the
  // reporting line, is never a plugin's: through a plugin, a manager reaches nobody below them.
  if (!actor.isPerson || actor.via !== null) {
    return reach;
  }
  const reports = new Map<string, string[]>();
  for (const person of directory.values()) {
    const manager = person.managerId ?? null;
    if (manager !== null) {
      reports.set(manager, [...(reports.get(manager) ?? []), person.id]);
    }
  }
  const open = [actor.id];
  for (let at = open.pop(); at !== undefined; at = open.pop()) {
    for (const id of reports.get(at) ?? []) {
      if (id !== actor.id && !reach.has(id)) {
        reach.add(id);
        open.push(id);
      }
    }
  }
  return reach;
}

/**
 * Whether the actor may stand in a person's line for leave of a kind: above them in the console,
 * or asked by a step of the default line or of an exception for that kind that takes in the
 * person's teams, whatever its length or lateness. The first question of a request for someone,
 * asked before anything of them is read; `standsInSteps` asks it again of the one line that holds
 * once the request is counted. Such a person may record leave for them, though not through a
 * plugin, which calls as a member (see `reachOf`).
 */
export function standsInLine(
  actor: Actor,
  standing: Standing,
  teams: readonly string[],
  kind: string,
  config: Pick<Config, "line" | "rules">,
  staff: Staff,
): boolean {
  if (actor.via !== null) {
    return false;
  }
  const rules = config.rules.filter(
    (rule) =>
      (rule.kinds.length === 0 || rule.kinds.includes(kind)) &&
      (rule.teams.length === 0 || rule.teams.some((team) => teams.includes(team))),
  );
  return [config.line, ...rules.map((rule) => rule.steps)].some((steps) =>
    standsInSteps(actor, standing, steps, staff),
  );
}

/** Whether the actor is above a person in the console, or asked by a step of a line for them. */
export function standsInSteps(
  actor: Actor,
  standing: Standing,
  steps: readonly ApprovalStep[],
  staff: Staff,
): boolean {
  return (
    actor.via === null &&
    (standing.managers.includes(actor.id) ||
      lineFor(steps, standing, staff).some((step) => step.deciderIds.includes(actor.id)))
  );
}

/**
 * The people the console shows the caller, by id (the console's ADR-0168). The plugin holds the
 * whole directory, for its hooks and its job, and so reads everyone in a person's call too, which
 * is more than that person sees on a console that keeps its people apart: what the configuration
 * opens to "everyone", the calendar and the balances, is everyone of these. Null where nothing
 * narrows an answer: HR, whose role opens everyone, and a job, a hook or a plugin calling as
 * itself, which have no caller whose view it would be. Whom the plugin itself names, a request's
 * line or the people below a manager, is read from the whole directory and never by this.
 */
export type Sight = ReadonlySet<string> | null;

/** Whether the console shows the caller a person. */
export function sees(sight: Sight, personId: string): boolean {
  return sight === null || sight.has(personId);
}

/**
 * Whether the actor may see a person's balance and history, by the configuration: `everyone` is
 * everyone the console shows them, and the people below them whatever it shows.
 */
export function maySeeBalance(
  actor: Actor,
  personId: string,
  reach: ReadonlySet<string>,
  config: Config,
  sight: Sight,
): boolean {
  if (actor.hr || actor.id === personId) {
    return true;
  }
  if (config.balanceVisibility === "everyone") {
    return reach.has(personId) || sees(sight, personId);
  }
  return config.balanceVisibility === "manager" && reach.has(personId);
}

/** Whether the actor may see a person's requests: the same rule, since a request is history too. */
export function maySeeRequests(
  actor: Actor,
  personId: string,
  reach: ReadonlySet<string>,
  config: Config,
  sight: Sight,
): boolean {
  return reach.has(personId) || maySeeBalance(actor, personId, reach, config, sight);
}

export type CalendarScope = "everyone" | "team" | "hr" | "self";

/** The reach of the calendar for the actor: everyone, their team, HR's view, or themselves alone. */
export function calendarScope(
  actor: Actor,
  config: Config,
  reach: ReadonlySet<string>,
): CalendarScope {
  if (actor.hr) {
    return "hr";
  }
  if (config.calendarVisibility === "everyone") {
    return "everyone";
  }
  if (config.calendarVisibility === "team") {
    return "team";
  }
  return reach.size > 0 ? "team" : "self";
}

/**
 * Whom a calendar of the scope `team` shows: the people the actor manages and, where HR opened the
 * calendar to the team, their own manager and the people of their teams in the console, or, for
 * someone in no team, those who report to the same manager.
 */
export function teamOf(
  actor: Actor,
  directory: Directory,
  reach: ReadonlySet<string>,
  config: Config,
): ReadonlySet<string> {
  const team = new Set(reach);
  if (config.calendarVisibility !== "team") {
    return team;
  }
  const manager = directory.get(actor.id)?.managerId ?? null;
  if (manager !== null) {
    team.add(manager);
  }
  const mine = new Set(directory.get(actor.id)?.teams ?? []);
  for (const person of directory.values()) {
    const together =
      mine.size > 0
        ? (person.teams ?? []).some((team) => mine.has(team))
        : manager !== null && person.managerId === manager;
    if (together) {
      team.add(person.id);
    }
  }
  return team;
}

/**
 * Whether a calendar entry of `personId` is shown to the actor under a scope. Everyone, and the
 * people of a team, are those among them the console shows the actor; the people below them are
 * theirs to see whatever it shows, as HR sees everyone.
 */
export function calendarShows(
  scope: CalendarScope,
  actor: Actor,
  personId: string,
  team: ReadonlySet<string>,
  reach: ReadonlySet<string>,
  sight: Sight,
): boolean {
  if (actor.id === personId || reach.has(personId)) {
    return true;
  }
  switch (scope) {
    case "hr":
      return true;
    case "everyone":
      return sees(sight, personId);
    case "team":
      return team.has(personId) && sees(sight, personId);
    default:
      return false;
  }
}
