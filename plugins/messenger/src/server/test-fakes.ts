// For the tests alone, never imported by the module: a Slack that answers what a test gives it,
// keeps every call and seals what a call asks as the console would, so that a test reads the
// sealed outcome and never a secret; an HR that answers as its contract says, for itself or for a
// person; the console's people; and a context of the console around them, with a signed request
// from Slack and an event of the console's as a test sends one, and the records most tests begin
// from; and a Discord that answers the same way, with a request signed as Discord signs one, by a
// key made for the tests. Every value here is invented.
import { createHmac, generateKeyPairSync, type KeyObject, sign } from "node:crypto";
import { readFileSync } from "node:fs";
import type {
  PluginCaller,
  PluginContext,
  PluginFetchInit,
  PluginFetchResponse,
  PluginHookEvent,
  PluginRecord,
  PluginWorkspace,
  SealOutcome,
} from "@skillcdn/console/plugin";
import { isPreviewEdge, PluginRefusal } from "@skillcdn/console/plugin";
import { createTestContext, type TestContext } from "@skillcdn/console/plugin/testing";
import { collections, type RouteData, routes, type ThreadData, threads } from "./collections.js";
import {
  type DiscordLinkData,
  type DiscordServerData,
  discordLinks,
  discordServers,
} from "./discord/records.js";

export const NOW = new Date("2026-11-09T01:00:00Z");
export const PUBLIC_URL = "https://console.example.test";
export const SIGNING = "test-signing-value-0001";
export const TEAM = "T0TEST01";
/** Another workspace the app is installed in, beside the tests' own. */
export const OTHER = { id: "T0OTHER01", name: "Other" } as const;

export interface SlackCall {
  readonly method: string;
  readonly url: string;
  readonly params: Readonly<Record<string, string>>;
  readonly json: unknown;
  readonly secrets: readonly {
    readonly name: string;
    readonly key?: string | undefined;
    readonly as: string;
  }[];
  readonly seal: Readonly<Record<string, unknown>> | undefined;
  readonly withhold: readonly string[] | undefined;
}

/** What a fake method answers: Slack's JSON, or a status of its own with headers. */
export type SlackReply =
  | Record<string, unknown>
  | {
      readonly status: number;
      readonly headers?: Readonly<Record<string, string>>;
      readonly body?: unknown;
    };

function answer(
  status: number,
  headers: Readonly<Record<string, string>>,
  body: unknown,
  sealed?: Readonly<Record<string, SealOutcome>>,
): PluginFetchResponse {
  const text = body === undefined ? "" : typeof body === "string" ? body : JSON.stringify(body);
  return {
    status,
    headers,
    bytes: new TextEncoder().encode(text),
    ...(sealed === undefined ? {} : { sealed }),
    text: () => text,
    json: () => JSON.parse(text) as unknown,
  };
}

/** The value at a path of an answer (`$.team.id`), and the object that holds it. */
function at(
  body: Record<string, unknown>,
  path: string,
): { readonly parent: Record<string, unknown> | undefined; readonly last: string } {
  const parts = path.replace(/^\$\.?/, "").split(".");
  let parent: Record<string, unknown> | undefined = body;
  for (const part of parts.slice(0, -1)) {
    const next: unknown = parent?.[part];
    parent =
      typeof next === "object" && next !== null ? (next as Record<string, unknown>) : undefined;
  }
  return { parent, last: parts.at(-1) ?? "" };
}

/**
 * Seals what `seal` names as the console does: the value out, `[sealed]` in its place; a keyed
 * secret's key read from the same answer, `no_key` where it is not there. An outcome a test gives
 * stands in for the console's (`too_many`, say).
 */
function sealed(
  body: unknown,
  seal: Readonly<Record<string, unknown>>,
  forced: Readonly<Record<string, SealOutcome>>,
): { readonly body: unknown; readonly outcomes: Record<string, SealOutcome> } {
  const copy = structuredClone(body) as Record<string, unknown>;
  const outcomes: Record<string, SealOutcome> = {};
  for (const [name, spec] of Object.entries(seal)) {
    const path = typeof spec === "string" ? spec : (spec as { path: string }).path;
    const key = typeof spec === "string" ? undefined : (spec as { key?: string }).key;
    const { parent, last } = at(copy, path);
    const value = parent?.[last];
    const keyFound =
      key === undefined || !key.startsWith("$")
        ? true
        : (() => {
            const place = at(copy, key);
            const found = place.parent?.[place.last];
            return typeof found === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(found);
          })();
    const force = forced[name];
    if (force !== undefined && parent !== undefined && value !== undefined) {
      outcomes[name] = force;
      parent[last] = force === "sealed" ? "[sealed]" : "[withheld]";
    } else if (parent === undefined || value === undefined || value === null || value === "") {
      outcomes[name] = "absent";
    } else if (!keyFound) {
      outcomes[name] = "no_key";
      parent[last] = "[withheld]";
    } else if (typeof value !== "string") {
      outcomes[name] = "not_a_string";
      parent[last] = "[withheld]";
    } else {
      outcomes[name] = "sealed";
      parent[last] = "[sealed]";
    }
  }
  return { body: copy, outcomes };
}

/** A Slack for a test: the methods it gives, the usual answers for the rest, every call kept. */
export function fakeSlack(
  given: Readonly<Record<string, (params: Readonly<Record<string, string>>) => SlackReply>> = {},
  options: { readonly sealed?: Readonly<Record<string, SealOutcome>> } = {},
) {
  const calls: SlackCall[] = [];
  let counter = 1000;
  let conversations = 0;
  const usual: Record<string, (params: Readonly<Record<string, string>>) => SlackReply> = {
    "chat.postMessage": (params) => {
      counter += 1;
      return { ok: true, channel: params.channel, ts: `1794186${counter}.000100` };
    },
    "chat.update": (params) => ({ ok: true, channel: params.channel, ts: params.ts }),
    "conversations.open": (params) => {
      conversations += 1;
      const several = (params.users ?? "").includes(",");
      return { ok: true, channel: { id: `${several ? "G" : "D"}0CONV${conversations}` } };
    },
    "views.open": () => ({ ok: true }),
    // An upload address of Slack's for each file, the bytes taken there, and the files shared.
    "files.getUploadURLExternal": () => {
      counter += 1;
      return {
        ok: true,
        upload_url: `https://files.slack.com/upload/v1/A${counter}`,
        file_id: `F0FILE${counter}`,
      };
    },
    upload: () => ({ status: 200, headers: { "content-type": "text/plain" }, body: "OK" }),
    "files.completeUploadExternal": () => ({ ok: true, files: [] }),
    // A channel of the workspace's own, which a route's telling asks about first.
    "conversations.info": (params) => ({
      ok: true,
      channel: { id: params.channel, name: "general", is_private: false },
    }),
  };
  const fetch = async (url: string, init?: PluginFetchInit): Promise<PluginFetchResponse> => {
    const slackApi = "https://slack.com/api/";
    const method = url.startsWith(slackApi)
      ? url.slice(slackApi.length)
      : url.startsWith("https://files.slack.com/")
        ? "upload"
        : "response_url";
    const text =
      typeof init?.body === "string"
        ? init.body
        : init?.body === undefined
          ? ""
          : new TextDecoder().decode(init.body);
    const params =
      method === "response_url"
        ? {}
        : method === "upload"
          ? { bytes: String(init?.body === undefined ? 0 : init.body.length) }
          : Object.fromEntries(new URLSearchParams(text));
    let json: unknown = null;
    if (method === "response_url") {
      try {
        json = JSON.parse(text);
      } catch {
        json = null;
      }
    }
    calls.push({
      method,
      url,
      params,
      json,
      secrets: [...(init?.secret === undefined ? [] : [init.secret]), ...(init?.secrets ?? [])],
      seal: init?.seal,
      withhold: init?.withhold,
    });
    const handler = given[method] ?? usual[method] ?? (() => ({ ok: true }));
    const reply = handler(params);
    const own =
      typeof (reply as { status?: unknown }).status === "number" && !("ok" in reply)
        ? (reply as { status: number; headers?: Record<string, string>; body?: unknown })
        : null;
    const status = own?.status ?? 200;
    const headers = own?.headers ?? { "content-type": "application/json" };
    const body = own === null ? reply : own.body;
    if (init?.seal !== undefined && typeof body === "object" && body !== null) {
      const done = sealed(body, init.seal, options.sealed ?? {});
      return answer(status, headers, done.body, done.outcomes);
    }
    return answer(status, headers, body);
  };
  return {
    fetch,
    calls,
    of: (method: string) => calls.filter((call) => call.method === method),
  };
}

export type FakeSlack = ReturnType<typeof fakeSlack>;

/** The blocks a message was sent or drawn with, as Slack was given them. */
export const blocksOf = (
  call: { readonly params: Readonly<Record<string, string>> } | undefined,
): string => call?.params.blocks ?? "";

/** An account of a workspace as Slack lists its members, of the tests' own unless said. */
export const member = (id: string, email: string, extra: Record<string, unknown> = {}) => ({
  id,
  team_id: TEAM,
  name: id.toLowerCase(),
  profile: {
    email,
    real_name: `Real ${id}`,
    display_name: `Shown ${id}`,
    image_192: `https://avatars.example.test/${id}.png`,
  },
  ...extra,
});

/** A Slack whose workspace has these members: listed all at once, and found by address. */
export const directoryOf = (
  members: readonly { readonly profile: { readonly email: string } }[],
): FakeSlack =>
  fakeSlack({
    "users.list": () => ({ ok: true, members: [...members] }),
    "users.lookupByEmail": (params) => {
      const user = members.find((one) => one.profile.email === params.email);
      return user === undefined ? { ok: false, error: "users_not_found" } : { ok: true, user };
    },
  });

export interface FakePerson {
  readonly id: string;
  readonly login: string;
  readonly name: string | null;
  readonly email: string | null;
  readonly language: string | null;
  readonly status?: "active" | "deactivated";
  readonly role?: "admin" | "member";
  /** An agent account, where it says so. */
  readonly kind?: "agent";
  readonly managerId?: string | null;
}

/** A person as the console hands one to a plugin. */
export function restPerson(person: FakePerson) {
  return {
    id: person.id,
    login: person.login,
    name: person.name,
    avatar: null,
    role: person.role ?? ("member" as const),
    status: person.status ?? ("active" as const),
    source: "organization" as const,
    deactivatedAt: null,
    managerId: person.managerId ?? null,
    teams: [],
    language: person.language,
    email: person.email,
    kind: person.kind ?? ("person" as const),
    handle: person.kind === "agent" ? person.login : null,
    title: null,
    avatarParts: null,
  };
}

export const MINSU: FakePerson = {
  id: "0199a000-0000-7000-8000-000000000001",
  login: "minsu@acme.example",
  name: "Kim Minsu",
  email: "minsu@acme.example",
  language: "ko",
};
export const JIHYE: FakePerson = {
  id: "0199a000-0000-7000-8000-000000000002",
  login: "jihye@acme.example",
  name: "Lee Jihye",
  email: "jihye@acme.example",
  language: "en",
};
export const HANA: FakePerson = {
  id: "0199a000-0000-7000-8000-000000000003",
  login: "hana@acme.example",
  name: "Park Hana",
  email: "hana@acme.example",
  language: "ko",
};
export const NOMAIL: FakePerson = {
  id: "0199a000-0000-7000-8000-000000000004",
  login: "octo",
  name: "Octo",
  email: null,
  language: null,
};

/** A person as others are said of them: who they are, and nothing else the console knows. */
export const brief = ({ id, login, name }: FakePerson) => ({ id, login, name });

type Decision = NonNullable<Awaited<ReturnType<PluginContext["console"]["decisions"]["get"]>>>;

/** A decision's answer as the console gives it: the option by its id, where its event says its label. */
export const answeredBy = (
  person: FakePerson,
  option: string,
  note: string | null = null,
): NonNullable<Decision["answer"]> => ({
  option,
  note,
  by: restPerson(person),
  at: NOW.toISOString(),
  agent: null,
});

/** A picture's preview as the console answers one of a comment's picture, or of a run's. */
export type Preview = NonNullable<
  Awaited<ReturnType<PluginContext["console"]["comments"]["file"]>>
>;

/**
 * The console's `comments.file` or `runs.file`, around what a test says each picture's preview
 * is: the preview is all a plugin reads there, so a call that asks for the file itself, or for a
 * size the console does not draw, is refused as the console refuses it.
 */
export function previewsOf(
  drawn: (id: string, fileId: string, edge: number) => Preview | null,
): (id: string, fileId: string, read?: { readonly preview?: unknown }) => Promise<Preview | null> {
  return async (id, fileId, read) => {
    const edge = read?.preview;
    if (typeof edge !== "number" || !isPreviewEdge(edge)) {
      throw new PluginRefusal("plugin.invalid_args", "preview is one of 512, 1024, 1600, 2048");
    }
    return drawn(id, fileId, edge);
  };
}

/** A person calling, in the language they read: whoever keeps the messenger unless said. */
export function calling(
  person: FakePerson,
  roles: readonly string[] = ["messenger"],
): PluginCaller {
  return {
    kind: "person",
    person: {
      ...brief(person),
      language: person.language ?? "en",
      admin: person.role === "admin",
    },
    agent: null,
    roles: [...roles],
    run: null,
    project: null,
  };
}

export const KEEPER = calling(JIHYE);
/** Whoever keeps the messenger and administers the console, who alone accepts a workspace. */
export const KEEPER_ADMIN = calling({ ...JIHYE, role: "admin" });
/** Whoever keeps the messenger, reading in Korean. */
export const KEEPER_KO = calling(MINSU);
/** Someone who holds no role at all. */
export const STRANGER = calling(HANA, []);
/** A member, who holds the role every member holds and no other. */
export const MEMBER_MINSU = calling(MINSU, ["member"]);
/** Another member, reading in English. */
export const MEMBER_JIHYE = calling(JIHYE, ["member"]);

export const CONSOLE: PluginCaller = { kind: "console", roles: ["messenger"], project: null };

let events = 0;
/** An event of the console's as its hook hears it, by a kind without the console's prefix. */
export function consoleEvent(
  kind: string,
  data: unknown,
  more: Partial<PluginHookEvent> = {},
): PluginHookEvent {
  events += 1;
  return {
    source: "console",
    id: `console:${1000 + events}`,
    attempt: 1,
    kind: `console:${kind}`,
    at: NOW.toISOString(),
    plugin: null,
    project: null,
    data,
    ...more,
  };
}

/** HR as its contract answers, for itself or for a person, every call kept. */
export function fakeHr(
  options: {
    readonly version?: string;
    readonly views?: Record<string, unknown>;
    readonly request?: (personId: string | null, input: unknown) => unknown;
    /** Whether HR is off, or the code the console refuses every call on it with. */
    readonly absent?: boolean | string;
    /** Whether HR keeps leave for the person: not, and their balance says `leave: false`. */
    readonly enrolled?: boolean;
    /** One's requests as HR's `requests` answers them; this HR has no `requests` unless given. */
    readonly requests?: readonly unknown[];
    /** HR's `cancel`, for a person; this HR has no `cancel` unless given. */
    readonly cancel?: (personId: string | null, input: unknown) => unknown;
    /** The kinds HR's `types` answers, in place of the four below. */
    readonly kinds?: readonly unknown[];
  } = {},
) {
  const calls: { readonly as: string | null; readonly name: string; readonly input: unknown }[] =
    [];
  const views = options.views ?? {};
  // As the console does, whichever of its queries and commands is called.
  const called = (personId: string | null, name: string, input: unknown) => {
    calls.push({ as: personId, name, input });
    if (options.absent !== undefined && options.absent !== false) {
      const code = options.absent === true ? "plugin.disabled" : options.absent;
      throw new PluginRefusal(code, `hr: ${code}`);
    }
  };
  // In HR's order: a kind in whole days that asks a reason first, annual leave in quarters, one in
  // halves that keeps no reason, and one disabled, which HR answers a person never.
  const kinds = [
    {
      key: "sick",
      name: { en: "Sick leave", ko: "병가" },
      unit: "day",
      reason: "required",
      order: 1,
      enabled: true,
      summary: "Sick leave rules, in a sentence.",
    },
    {
      key: "annual",
      name: { en: "Annual leave", ko: "연차" },
      unit: "quarter",
      reason: "optional",
      order: 2,
      enabled: true,
      summary: "Annual leave rules, in a sentence.",
    },
    {
      key: "comp",
      name: { en: "Compensatory leave", ko: "보상휴가" },
      unit: "half",
      reason: "hidden",
      order: 3,
      enabled: true,
    },
    {
      key: "retired",
      name: { en: "Retired leave", ko: "폐지된 휴가" },
      unit: "day",
      reason: "optional",
      order: 4,
      enabled: false,
    },
  ];
  const apiFor = (personId: string | null) => ({
    "request-view": async (input: unknown) => {
      called(personId, "request-view", input);
      const view = views[(input as { id: string }).id];
      if (view === undefined) {
        throw new PluginRefusal("plugin.not_found", "no such request");
      }
      return view;
    },
    types: async (input: unknown) => {
      called(personId, "types", input);
      return options.kinds ?? kinds;
    },
    balance: async (input: unknown) => {
      called(personId, "balance", input);
      return {
        leave: options.enrolled !== false,
        types: [
          {
            type: "annual",
            name: { en: "Annual leave", ko: "연차" },
            balance: "annual",
            available: 12.5,
          },
          { type: "sick", name: { en: "Sick leave", ko: "병가" }, balance: "none", available: 0 },
        ],
      };
    },
    request: async (input: unknown) => {
      called(personId, "request", input);
      return options.request === undefined
        ? { text: "Requested.", request: { id: "req-new" }, waiting: null }
        : options.request(personId, input);
    },
    ...(options.requests === undefined
      ? {}
      : {
          requests: async (input: unknown) => {
            called(personId, "requests", input);
            return options.requests;
          },
        }),
    ...(options.cancel === undefined
      ? {}
      : {
          cancel: async (input: unknown) => {
            called(personId, "cancel", input);
            return options.cancel?.(personId, input);
          },
        }),
  });
  return {
    plugin: {
      version: options.version ?? "0.12.0",
      api: apiFor(null),
      for: (personId: string) => ({ version: options.version ?? "0.12.0", api: apiFor(personId) }),
    },
    calls,
  };
}

export type FakeHr = ReturnType<typeof fakeHr>;

/** The Discord of the tests: its application, its bot, a server with its channels and roles. */
export const DISCORD_APP = "200000000000000001";
export const DISCORD_BOT = "200000000000000002";
export const GUILD = "300000000000000001";
export const OTHER_GUILD = "300000000000000002";
export const ENTRANCE = "400000000000000001";
export const AGENTS_CHANNEL = "400000000000000002";
export const MEMBER_ROLE = "500000000000000001";
export const AGENT_ROLE = "500000000000000002";
/** A role that manages the server, and one an app holds: neither is one the plugin gives. */
export const ADMIN_ROLE = "500000000000000003";
export const MANAGED_ROLE = "500000000000000004";
/** The role the plugin's bot holds, and one that stands above it. */
export const BOT_ROLE = "500000000000000005";
export const HIGH_ROLE = "500000000000000006";
/** A category of the server and the channels beside the entrance: one unseen, one read alone, a voice one. */
export const CATEGORY = "400000000000000003";
export const SECRET_CHANNEL = "400000000000000004";
export const NEWS_CHANNEL = "400000000000000005";
export const VOICE_CHANNEL = "400000000000000006";
/** A channel the organization's people alone see, the bot among them; in no list unless given. */
export const TEAM_CHANNEL = "400000000000000007";
/** What the plugin's bot is let in with: to see and write, to make channels and to give roles. */
const BOT_MAY = String((1n << 10n) | (1n << 11n) | (1n << 4n) | (1n << 28n));
/** Minsu's account at Discord, and the bot of the tests' agent account. */
export const DISCORD_MINSU = "600000000000000001";
export const DISCORD_AGENT_BOT = "600000000000000002";
/** The capabilities with Discord on, and the console told of accounts. */
export const DISCORD_ON = [
  "people:read",
  "people:read:all",
  "people:read:email",
  "jobs",
  "endpoints",
  "outbound:slack.com",
  "outbound:discord.com",
  "people:accounts",
];

const discordKeys = generateKeyPairSync("ed25519");
/** The public key of the tests' application, in hex, as Discord says one. */
export const DISCORD_PUBLIC_KEY = discordKeys.publicKey
  .export({ format: "der", type: "spki" })
  .subarray(-32)
  .toString("hex");

export interface DiscordCall {
  /** The method and the route with every id as `:id`: `PUT /guilds/:id/members/:id/roles/:id`. */
  readonly route: string;
  readonly method: string;
  readonly path: string;
  /** The ids of the path, in order. */
  readonly ids: readonly string[];
  readonly query: Readonly<Record<string, string>>;
  /** The body: JSON as it was sent, or a form's fields. */
  readonly body: unknown;
  readonly headers: Readonly<Record<string, string>>;
  readonly secrets: readonly {
    readonly name: string;
    readonly key?: string | undefined;
    readonly as: string;
  }[];
  readonly seal: Readonly<Record<string, unknown>> | undefined;
  readonly withhold: readonly string[] | undefined;
}

/** What a fake route answers: a status with its body, 200 unless said; or Discord's refusal. */
export interface DiscordReply {
  readonly status?: number;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
}

/** Discord's refusal of a call, by its status and its own code. */
export const discordRefusal = (status: number, code: number): DiscordReply => ({
  status,
  body: { code, message: "refused" },
});

/** The application as Discord answers it, with what a test says of it. */
export const applicationWith = (more: Record<string, unknown>) => ({
  "GET /applications/@me": () => ({
    body: {
      id: DISCORD_APP,
      name: "Console",
      verify_key: DISCORD_PUBLIC_KEY,
      bot_public: false,
      bot: { id: DISCORD_BOT },
      interactions_endpoint_url: null,
      redirect_uris: [],
      ...more,
    },
  }),
});

/** The conversation an account's direct messages with the bot are in. */
export const dmOf = (userId: string): string => `9${userId.slice(1)}`;

/** A message sent with its files, as Discord reads it: the JSON, and each file by its field. */
export interface SentWithFiles {
  readonly payload: unknown;
  readonly files: readonly {
    readonly field: string;
    readonly name: string;
    readonly type: string;
    readonly bytes: string;
  }[];
}

/** A multipart body taken apart, its bytes a letter each. */
function partsOf(body: Uint8Array, type: string): SentWithFiles {
  const boundary = /boundary=(.+)$/.exec(type)?.[1] ?? "";
  const parts = Buffer.from(body)
    .toString("latin1")
    .split(`--${boundary}`)
    .slice(1, -1)
    .map((part) => {
      const at = part.indexOf("\r\n\r\n");
      return { head: part.slice(0, at), content: part.slice(at + 4, -2) };
    });
  const said = (head: string, pattern: RegExp) => pattern.exec(head)?.[1] ?? "";
  const [json, ...files] = parts;
  return {
    payload: JSON.parse(Buffer.from(json?.content ?? "null", "latin1").toString("utf8")) as unknown,
    files: files.map(({ head, content }) => ({
      field: said(head, / name="([^"]*)"/),
      name: said(head, /filename="([^"]*)"/),
      type: said(head, /content-type: (\S+)/),
      bytes: content,
    })),
  };
}

/** A Discord for a test: the routes it gives, the usual answers for the rest, every call kept. */
export function fakeDiscord(
  given: Readonly<Record<string, (call: DiscordCall) => DiscordReply>> = {},
  options: {
    readonly sealed?: Readonly<Record<string, SealOutcome>>;
    /** Whether the server has the channel its people alone see (`TEAM_CHANNEL`). */
    readonly team?: boolean;
  } = {},
) {
  const calls: DiscordCall[] = [];
  let counter = 0;
  // What each account holds in the server, as the roles given and taken leave it: by hand where a
  // test put one there itself.
  const held = new Map<string, Set<string>>();
  const holding = (userId: string, guildId = GUILD): Set<string> => {
    const at = `${guildId} ${userId}`;
    const roles = held.get(at) ?? new Set<string>(userId === DISCORD_BOT ? [BOT_ROLE] : []);
    held.set(at, roles);
    return roles;
  };
  const role = (
    id: string,
    name: string,
    permissions: string,
    position: number,
    managed = false,
  ) => ({ id, name, permissions, position, managed });
  const channel = (id: string, name: string, position: number, more: object = {}) => ({
    id,
    type: 0,
    name,
    position,
    parent_id: CATEGORY,
    guild_id: GUILD,
    permission_overwrites: [],
    ...more,
  });
  const channelsOf = (everyone: string) => [
    { id: CATEGORY, type: 4, name: "Work", position: 0 },
    channel(NEWS_CHANNEL, "news", 1, {
      // Everyone reads it, and nobody writes there but whoever is let to.
      permission_overwrites: [{ id: everyone, type: 0, allow: "0", deny: "2048" }],
    }),
    channel(SECRET_CHANNEL, "secret", 2, {
      permission_overwrites: [{ id: everyone, type: 0, allow: "0", deny: "1024" }],
    }),
    channel(VOICE_CHANNEL, "standup", 3, { type: 2 }),
    channel(ENTRANCE, "general", 0, { parent_id: null }),
    ...(options.team === true
      ? [
          channel(TEAM_CHANNEL, "team", 4, {
            permission_overwrites: [
              { id: everyone, type: 0, allow: "0", deny: "1024" },
              { id: MEMBER_ROLE, type: 0, allow: "1024", deny: "0" },
              { id: DISCORD_BOT, type: 1, allow: "3072", deny: "0" },
            ],
          }),
        ]
      : []),
  ];
  const usual: Record<string, (call: DiscordCall) => DiscordReply> = {
    "GET /applications/@me": () => ({
      body: {
        id: DISCORD_APP,
        name: "Console",
        verify_key: DISCORD_PUBLIC_KEY,
        bot_public: false,
        bot: { id: DISCORD_BOT, username: "console", bot: true },
        interactions_endpoint_url: null,
        redirect_uris: [],
      },
    }),
    "PATCH /applications/@me": () => ({ body: {} }),
    // The direct messages of an account, opened as often as asked: the same conversation each time.
    "POST /users/@me/channels": (call) => ({
      body: { id: dmOf((call.body as { recipient_id: string }).recipient_id), type: 1 },
    }),
    "GET /users/@me/guilds": () => ({ body: [{ id: GUILD, name: "Acme" }] }),
    "GET /guilds/:id": (call) => ({
      body: { id: call.ids[0], name: "Acme", system_channel_id: ENTRANCE },
    }),
    "GET /guilds/:id/roles": (call) => ({
      body: [
        role(call.ids[0] ?? GUILD, "@everyone", "1024", 0),
        role(MEMBER_ROLE, "member", "1024", 1),
        role(AGENT_ROLE, "agent", "1024", 2),
        // Administrator, and a role an app holds.
        role(ADMIN_ROLE, "admin", "8", 3),
        role(MANAGED_ROLE, "some app", "1024", 4, true),
        role(BOT_ROLE, "Console", BOT_MAY, 5, true),
        role(HIGH_ROLE, "founders", "1024", 6),
      ],
    }),
    "GET /guilds/:id/channels": (call) => ({ body: channelsOf(call.ids[0] ?? GUILD) }),
    "GET /guilds/:id/members/:id": (call) => ({
      body: { user: { id: call.ids[1] }, roles: [...holding(call.ids[1] ?? "", call.ids[0])] },
    }),
    "DELETE /users/@me/guilds/:id": () => ({ status: 204 }),
    "PUT /channels/:id/permissions/:id": () => ({ status: 204 }),
    "DELETE /channels/:id/permissions/:id": () => ({ status: 204 }),
    "PUT /applications/:id/guilds/:id/commands": () => ({ body: [] }),
    "PUT /guilds/:id/members/:id/roles/:id": () => ({ status: 204 }),
    "DELETE /guilds/:id/members/:id/roles/:id": () => ({ status: 204 }),
    "GET /channels/:id": (call) => ({
      body: channelsOf(GUILD).find((one) => one.id === call.ids[0]) ?? {
        id: call.ids[0],
        type: 0,
        guild_id: GUILD,
      },
    }),
    "POST /guilds/:id/channels": (call) => ({
      body: { id: AGENTS_CHANNEL, type: 0, guild_id: call.ids[0] },
    }),
    "POST /channels/:id/messages": () => {
      counter += 1;
      return { body: { id: `70000000000000000${counter}` } };
    },
    "DELETE /channels/:id/messages/:id": () => ({ status: 204 }),
    "GET /channels/:id/messages/:id/reactions/%E2%9C%85": () => ({ body: [] }),
    "GET /users/:id": (call) => ({ body: { id: call.ids[0], username: "nuri-bot", bot: true } }),
    "POST /oauth2/token": () => ({
      body: {
        access_token: "test-person-token-value",
        token_type: "Bearer",
        expires_in: 604800,
        refresh_token: "test-renewing-token-value",
        scope: "identify",
      },
    }),
    "GET /users/@me": () => ({
      body: { id: DISCORD_MINSU, username: "minsu", global_name: "Minsu at Discord" },
    }),
    "POST /oauth2/token/revoke": () => ({ body: {} }),
  };
  const fetch = async (url: string, init?: PluginFetchInit): Promise<PluginFetchResponse> => {
    const parsed = new URL(url);
    const path = parsed.pathname.replace(/^\/api(\/v10)?/, "");
    const method = init?.method ?? "GET";
    const text =
      typeof init?.body === "string"
        ? init.body
        : init?.body === undefined
          ? ""
          : new TextDecoder().decode(init.body);
    const headers = Object.fromEntries(
      Object.entries(init?.headers ?? {}).map(([name, value]) => [name.toLowerCase(), value]),
    );
    let body: unknown = null;
    if (text.length > 0) {
      const type = headers["content-type"] ?? "";
      body = type.startsWith("multipart/")
        ? partsOf(init?.body as Uint8Array, type)
        : type.includes("json")
          ? (JSON.parse(text) as unknown)
          : Object.fromEntries(new URLSearchParams(text));
    }
    const call: DiscordCall = {
      route: `${method} ${path.replace(/\d{17,20}/g, ":id")}`,
      method,
      path,
      ids: path.match(/\d{17,20}/g) ?? [],
      query: Object.fromEntries(parsed.searchParams),
      body,
      headers,
      secrets: [...(init?.secret === undefined ? [] : [init.secret]), ...(init?.secrets ?? [])],
      seal: init?.seal,
      withhold: init?.withhold,
    };
    calls.push(call);
    const reply = (given[call.route] ?? usual[call.route] ?? ((): DiscordReply => ({ body: {} })))(
      call,
    );
    const status = reply.status ?? 200;
    const answered = reply.headers ?? { "content-type": "application/json" };
    const [guildId = "", userId = "", roleId = ""] = call.ids;
    if (status < 300 && call.route === "PUT /guilds/:id/members/:id/roles/:id") {
      holding(userId, guildId).add(roleId);
    } else if (status < 300 && call.route === "DELETE /guilds/:id/members/:id/roles/:id") {
      holding(userId, guildId).delete(roleId);
    }
    if (status === 204) {
      return answer(status, answered, undefined);
    }
    if (init?.seal !== undefined && typeof reply.body === "object" && reply.body !== null) {
      const done = sealed(reply.body, init.seal, options.sealed ?? {});
      return answer(status, answered, done.body, done.outcomes);
    }
    return answer(status, answered, reply.body);
  };
  return {
    fetch,
    calls,
    of: (route: string) => calls.filter((call) => call.route === route),
    /** The roles an account holds in the server, for a test to give one by hand or take it. */
    holding,
  };
}

export type FakeDiscord = ReturnType<typeof fakeDiscord>;

export interface Setup {
  readonly ctx: TestContext;
  readonly slack: FakeSlack;
  readonly discord: FakeDiscord;
  readonly hr: FakeHr;
  readonly answered: { decisionId: string; answer: unknown; for: string }[];
  /** What the console keeps of whose an account is, as the plugin said it, and each call made. */
  readonly accounts: FakeAccounts;
  /** The notices as the plugin showed and cleared them, and each call made. */
  readonly notices: FakeNotices;
}

/**
 * The console's `notices`, in memory, for a notice that is for everyone or for the administrators:
 * shown or not, who it is over for by name, and each item that stands of one that is about several
 * things, with its occasion and its values. Cleared for everyone, it keeps who that was, as the console does: a plugin
 * that does not say whose link was dropped meanwhile is caught leaving them out once it is shown
 * again.
 */
export interface FakeNotices {
  /**
   * Each call as words: `show discord-account`, `clear discord-account <id>,<id>`, and with an item
   * `show disconnected/slack-T0123ABCD`.
   */
  readonly calls: string[];
  /** A code the console refuses every call with while it is set. */
  refuse: string | null;
  /** Whether a notice stands for a member. */
  standsFor(notice: string, personId: string): boolean;
  /** The items of a notice that stand, each with the occasion and the values it was shown with. */
  items(notice: string): {
    readonly item: string;
    readonly occasion: string | undefined;
    readonly values: Readonly<Record<string, string | number>>;
  }[];
}

/** The console's `accounts`, in memory: what was said, and what the plugin asked of it. */
export interface FakeAccounts {
  readonly kept: { personId: string; messenger: string; workspace: string; account: string }[];
  readonly calls: string[];
  /** A code the console refuses the next `put` of an account with, once. */
  refuse: { account: string; code: string } | null;
}

/**
 * The notices the manifest declares, by key, each with the values its words have room for: the
 * console refuses any other notice and any other values, as the tests' does.
 */
const NOTICES_DECLARED: ReadonlyMap<string, ReadonlySet<string>> = new Map(
  (
    JSON.parse(readFileSync(new URL("../../console-plugin.json", import.meta.url), "utf8")) as {
      readonly notices?: readonly {
        readonly key: string;
        readonly description: Readonly<Record<string, string>>;
      }[];
    }
  ).notices?.map(({ key, description }) => [
    key,
    new Set(
      Object.values(description).flatMap((text) =>
        [...text.matchAll(/\{([a-z][A-Za-z0-9]*)\}/g)].map((found) => found[1] ?? ""),
      ),
    ),
  ]) ?? [],
);

/** What a test asks of the console around the plugin; the usual for the rest. */
export interface SetupOptions {
  readonly caller?: PluginCaller;
  readonly people?: readonly FakePerson[];
  readonly slack?: FakeSlack;
  readonly discord?: FakeDiscord;
  readonly hr?: FakeHr;
  readonly secrets?: Readonly<Record<string, string | Readonly<Record<string, string>>>>;
  readonly url?: string | null;
  readonly capabilities?: readonly string[];
  /** How many accounts the console answers in one page of what it keeps; two hundred unless said. */
  readonly accountsPage?: number;
  readonly grants?: readonly { readonly plugin: string; readonly role: string }[];
  /** The projects the messenger is placed on, by key; every one unless said. */
  readonly placed?: readonly string[];
  readonly answer?: (decisionId: string, personId: string) => void;
  /**
   * What the caller chose to be told of, as the console answers it; refused unless given, as the
   * console refuses a caller who is no member.
   */
  readonly settings?: () => Promise<{
    readonly kinds: Readonly<Record<string, boolean>>;
    readonly defaults: Readonly<Record<string, boolean>>;
    readonly projectsOff: { readonly key: string; readonly name: string }[];
    readonly ownAgents: boolean;
  }>;
  /** The language an administrator set for the workspace; none set unless said. */
  readonly workspaceLanguage?: "en" | "ko";
  /** The workspace's categories of tasks; none unless said. */
  readonly categories?: readonly { readonly key: string; readonly name: string }[];
  /** The services the workspace names for its agents, as the console answers them; none unless said. */
  readonly services?: PluginWorkspace["services"];
  /** The console's clock; the tests' moment unless said. */
  readonly now?: () => Date;
  /** The boards as the console answers them: tasks, decisions and projects. */
  readonly board?: {
    readonly tasks?: { readonly get?: (project: string, number: number) => Promise<unknown> };
    readonly decisions?: {
      readonly get?: (id: string) => Promise<unknown>;
      readonly file?: (
        decisionId: string,
        fileId: string,
        read?: { readonly preview: number },
      ) => Promise<unknown>;
    };
    /** A comment and a run by id, and their pictures (`previewsOf`), refused unless given. */
    readonly comments?: {
      readonly get?: (id: string) => Promise<unknown>;
      readonly file?: ReturnType<typeof previewsOf>;
    };
    readonly runs?: {
      readonly get?: (id: string) => Promise<unknown>;
      readonly file?: ReturnType<typeof previewsOf>;
    };
    readonly projects?: { readonly list?: () => Promise<unknown[]> };
  };
}

/** A console around the plugin: the people, HR, Slack and the secrets a test asks for. */
export function setup(options: SetupOptions = {}): Setup {
  const people = (options.people ?? [MINSU, JIHYE, HANA, NOMAIL]).map(restPerson);
  const slack = options.slack ?? fakeSlack();
  const discord = options.discord ?? fakeDiscord();
  const hr = options.hr ?? fakeHr();
  const answered: Setup["answered"] = [];
  const accounts: FakeAccounts = { kept: [], calls: [], refuse: null };
  type Item = ReturnType<FakeNotices["items"]>[number];
  const standing = new Map<
    string,
    { shown: boolean; over: Set<string>; items: Map<string, Item> }
  >();
  const standingOf = (notice: string) => {
    const found = standing.get(notice) ?? {
      shown: false,
      over: new Set<string>(),
      items: new Map<string, Item>(),
    };
    standing.set(notice, found);
    return found;
  };
  const notices: FakeNotices = {
    calls: [],
    refuse: null,
    standsFor: (notice, personId) =>
      standingOf(notice).shown && !standingOf(notice).over.has(personId),
    items: (notice) => [...standingOf(notice).items.values()],
  };
  const noticed = (
    word: "show" | "clear",
    notice: string,
    whose: {
      readonly people?: readonly string[] | undefined;
      readonly item?: string | undefined;
      readonly occasion?: string | undefined;
      readonly values?: Readonly<Record<string, string | number>> | undefined;
    } = {},
  ): void => {
    if (notices.refuse !== null) {
      throw new PluginRefusal(notices.refuse, "refused");
    }
    const room = NOTICES_DECLARED.get(notice);
    if (room === undefined) {
      throw new PluginRefusal("plugin.invalid_args", `${notice} is no notice of the manifest`);
    }
    const named = whose.people;
    const { item, occasion, values = {} } = whose;
    if (
      (item !== undefined && (item.length > 200 || item === "." || item === "..")) ||
      (occasion !== undefined && occasion.length > 100) ||
      (word === "show" &&
        named === undefined &&
        (Object.keys(values).length !== room.size ||
          Object.keys(values).some((name) => !room.has(name))))
    ) {
      throw new PluginRefusal("plugin.invalid_args", `${notice} is not shown so`);
    }
    notices.calls.push(
      `${word} ${notice}${item === undefined ? "" : `/${item}`}${named === undefined ? "" : ` ${named.join(",")}`}`,
    );
    const found = standingOf(notice);
    if (item !== undefined) {
      if (word === "show") {
        found.items.set(item, { item, occasion, values });
      } else {
        found.items.delete(item);
      }
      return;
    }
    if (named !== undefined) {
      for (const id of named) {
        if (word === "show") {
          found.over.delete(id);
        } else {
          found.over.add(id);
        }
      }
    } else if (word === "show") {
      found.shown = true;
    } else {
      found.shown = false;
      found.items.clear();
    }
  };
  const allowed = (): void => {
    // As the console does: without the capability, the call is refused.
    if (!(options.capabilities ?? []).includes("people:accounts")) {
      throw new PluginRefusal("plugin.forbidden", "people:accounts is not turned on");
    }
  };
  const url = options.url === undefined ? PUBLIC_URL : options.url;
  const ctx = createTestContext({
    collections,
    caller: options.caller ?? KEEPER,
    plugin: {
      key: "messenger",
      capabilities: options.capabilities ?? [
        "people:read",
        "people:read:all",
        "people:read:email",
        "people:act",
        "events:console",
        "events:plugins",
        "jobs",
        "endpoints",
        "outbound:slack.com",
        "outbound:hooks.slack.com",
        "plugins:hr",
      ],
      grants: options.grants ?? [{ plugin: "hr", role: "hr" }],
      ...(options.placed === undefined ? {} : { projects: options.placed }),
    },
    console: {
      workspace: async () => ({
        name: "Acme",
        language: options.workspaceLanguage ?? "en",
        languageSet: options.workspaceLanguage !== undefined,
        languages: options.workspaceLanguage === "ko" ? ["ko", "en"] : ["en", "ko"],
        timeZone: "Asia/Seoul",
        timeZoneSet: true,
        weekStart: "auto",
        peopleVisibility: "everyone",
        url,
        services: options.services ?? [],
        categories: (options.categories ?? []).map((one) => ({ ...one, color: "blue" })),
      }),
      people: {
        list: async (query) =>
          people.filter(
            (person) =>
              query?.q === undefined ||
              person.login.toLowerCase().includes(query.q.toLowerCase()) ||
              (person.name ?? "").toLowerCase().includes(query.q.toLowerCase()),
          ),
        get: async (id) => people.find((person) => person.id === id) ?? null,
      },
      accounts: {
        list: async (where) => {
          allowed();
          accounts.calls.push(
            `list ${where.workspace}${where.after === undefined ? "" : ` after ${where.after}`}`,
          );
          const all = accounts.kept.filter(
            (one) => one.messenger === where.messenger && one.workspace === where.workspace,
          );
          const from = where.after === undefined ? 0 : Number(where.after);
          const limit = Math.min(where.limit ?? 200, options.accountsPage ?? 200);
          return {
            items: all.slice(from, from + limit).map((one, index) => ({
              ...one,
              id: String(from + index + 1),
              since: NOW.toISOString(),
            })),
            after: from + limit < all.length ? String(from + limit) : null,
          };
        },
        put: async (said) => {
          allowed();
          accounts.calls.push(`put ${said.workspace} ${said.personId} ${said.account}`);
          if (accounts.refuse?.account === said.account) {
            const code = accounts.refuse.code;
            accounts.refuse = null;
            throw new PluginRefusal(code, "refused");
          }
          for (let index = accounts.kept.length - 1; index >= 0; index -= 1) {
            const one = accounts.kept[index];
            if (
              one !== undefined &&
              one.messenger === said.messenger &&
              one.workspace === said.workspace &&
              (one.personId === said.personId || one.account === said.account)
            ) {
              accounts.kept.splice(index, 1);
            }
          }
          accounts.kept.push({ ...said });
          return { ...said, id: String(accounts.kept.length), since: NOW.toISOString() };
        },
        remove: async (gone) => {
          allowed();
          accounts.calls.push(`remove ${gone.workspace} ${gone.personId}`);
          const index = accounts.kept.findIndex(
            (one) =>
              one.messenger === gone.messenger &&
              one.workspace === gone.workspace &&
              one.personId === gone.personId,
          );
          if (index === -1) {
            return false;
          }
          accounts.kept.splice(index, 1);
          return true;
        },
      },
      notices: {
        list: async () =>
          [...NOTICES_DECLARED.keys()].map((key) => ({
            key,
            shown: standingOf(key).shown || standingOf(key).items.size > 0,
          })),
        show: async (notice, shown) => {
          noticed("show", notice, shown);
          return { gaveWay: 0 };
        },
        clear: async (notice, whose) => {
          noticed("clear", notice, whose);
        },
      },
      ...(options.settings === undefined
        ? {}
        : { notifications: { settings: options.settings as never } }),
      ...(options.board?.tasks === undefined ? {} : { tasks: options.board.tasks as never }),
      projects: (options.board?.projects ?? { list: async () => [] }) as never,
      ...(options.board?.comments === undefined
        ? {}
        : { comments: options.board.comments as never }),
      ...(options.board?.runs === undefined ? {} : { runs: options.board.runs as never }),
      decisions: {
        ...(options.board?.decisions?.get === undefined
          ? {}
          : { get: options.board.decisions.get as never }),
        ...(options.board?.decisions?.file === undefined
          ? {}
          : { file: options.board.decisions.file as never }),
        answer: async (decisionId, given, as) => {
          options.answer?.(decisionId, as.for);
          answered.push({ decisionId, answer: given, for: as.for });
          return {} as never;
        },
      },
    },
    fetch: (url, init) =>
      url.startsWith("https://discord.com/") ? discord.fetch(url, init) : slack.fetch(url, init),
    secrets: options.secrets ?? {
      slackConfigToken: "test-config-value",
      slackConfigRefreshToken: "test-refresh-value",
      slackClientSecret: "test-client-value",
      slackSigningSecret: SIGNING,
      slackBotToken: { [TEAM]: "test-bot-value" },
      discordBotToken: "test-discord-bot-value",
      discordClientSecret: "test-discord-client-value",
      discordUserToken: {},
    },
    plugins: { hr: hr.plugin },
    ...(url === null ? {} : { publicUrl: url }),
    endpoints: ["slack", "slack-oauth", "discord", "discord-oauth"],
    now: options.now ?? (() => NOW),
  });
  return { ctx, slack, discord, hr, answered, accounts, notices };
}

/** A request from Discord as it arrives at the endpoint: JSON, signed with the application's key. */
export function signedInteraction(
  payload: unknown,
  options: { readonly key?: KeyObject; readonly at?: Date; readonly signature?: string } = {},
) {
  const body = JSON.stringify(payload);
  const timestamp = String(Math.floor((options.at ?? NOW).getTime() / 1000));
  const signature =
    options.signature ??
    sign(null, Buffer.from(`${timestamp}${body}`), options.key ?? discordKeys.privateKey).toString(
      "hex",
    );
  return {
    method: "POST",
    path: "",
    query: {},
    headers: {
      "content-type": "application/json",
      "x-signature-ed25519": signature,
      "x-signature-timestamp": timestamp,
    },
    body,
  };
}

/** A key that is not the application's, for a request someone else signed. */
export const strangerKey = (): KeyObject => generateKeyPairSync("ed25519").privateKey;

/** An agent account of the console, whose own account at Discord is a bot. */
export const NURI: FakePerson = {
  id: "0199a000-0000-7000-8000-000000000005",
  login: "nuri",
  name: "Nuri",
  email: null,
  language: "ko",
  kind: "agent",
};
/** Jihye as an administrator of the console, who alone accepts a server. */
export const BOSS: FakePerson = { ...JIHYE, role: "admin" };

/** The Discord application read, as `discord-connect` leaves it. */
export async function discordMade(ctx: TestContext): Promise<void> {
  if (ctx.all("discord-apps").length > 0) {
    return;
  }
  await ctx.records("discord-apps").create({
    applicationId: DISCORD_APP,
    publicKey: DISCORD_PUBLIC_KEY,
    name: "Console",
    botUserId: DISCORD_BOT,
    botPublic: false,
    endpointSet: true,
    redirectSet: true,
    checkedAt: NOW.toISOString(),
    connectedBy: JIHYE.id,
    problem: null,
    problemDetail: null,
    problemAt: null,
  });
}

/** A server the bot is in, accepted by the tests' administrator and naming both roles unless said. */
export async function discordServerOf(
  ctx: TestContext,
  server: Partial<DiscordServerData> = {},
): Promise<PluginRecord<DiscordServerData>> {
  await discordMade(ctx);
  return ctx.records(discordServers).create({
    guildId: GUILD,
    name: "Acme",
    state: "connected",
    acceptedBy: JIHYE.id,
    acceptedAt: NOW.toISOString(),
    memberRoleId: MEMBER_ROLE,
    agentRoleId: AGENT_ROLE,
    entranceChannelId: ENTRANCE,
    agentsChannelId: null,
    inviteUrl: null,
    commandsAt: NOW.toISOString(),
    problem: null,
    problemDetail: null,
    problemAt: null,
    seenAt: NOW.toISOString(),
    ...server,
  });
}

/** A member linked to an account at Discord, as a sign-in or a bot's proof leaves them. */
export function discordLinked(
  ctx: TestContext,
  person: FakePerson,
  userId: string,
  link: Partial<DiscordLinkData> = {},
): Promise<PluginRecord<DiscordLinkData>> {
  return ctx.records(discordLinks).create({
    personId: person.id,
    userId,
    name: person.name ?? person.login,
    kind: person.kind === "agent" ? "agent" : "person",
    linkedAt: NOW.toISOString(),
    given: [],
    triedAt: null,
    ...link,
  });
}

/** A request from Slack as it arrives at the endpoint: a form with the payload, signed. */
export function signedRequest(
  payload: unknown,
  options: { readonly secret?: string; readonly at?: Date; readonly signature?: string } = {},
) {
  const body = new URLSearchParams({ payload: JSON.stringify(payload) }).toString();
  const timestamp = String(Math.floor((options.at ?? NOW).getTime() / 1000));
  const signature =
    options.signature ??
    `v0=${createHmac("sha256", options.secret ?? SIGNING)
      .update(`v0:${timestamp}:${body}`)
      .digest("hex")}`;
  return {
    method: "POST",
    path: "",
    query: {},
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      "x-slack-signature": signature,
      "x-slack-request-timestamp": timestamp,
    },
    body,
  };
}

/** The app made, as `slack-connect` leaves it. */
export async function made(ctx: TestContext, language: "en" | "ko" = "ko"): Promise<void> {
  if (ctx.all("apps").length > 0) {
    return;
  }
  await ctx.records("apps").create({
    provider: "slack",
    appId: "A0TESTAPP",
    clientId: "1111.2222",
    language,
    appName: null,
    botName: null,
    iconUrl: null,
    iconSetUrl: null,
    iconProblem: null,
    shortcut: true,
    manifestDigest: null,
    manifestAt: null,
    installs: [],
    problem: null,
    problemAt: null,
    rotatedAt: null,
  });
}

/**
 * The app made and installed in a workspace, as an installation leaves it: the test's own unless
 * said, the default where it is the first.
 */
export async function connected(
  ctx: TestContext,
  language: "en" | "ko" = "ko",
  team: { readonly id: string; readonly name: string; readonly bot?: string } = {
    id: TEAM,
    name: "Acme",
  },
): Promise<void> {
  await made(ctx, language);
  const first = ctx.all("connections").length === 0;
  await ctx.records("connections").create({
    provider: "slack",
    teamId: team.id,
    teamName: team.name,
    botUserId: team.bot ?? "U0BOT0001",
    botHandle: "console",
    state: "connected",
    default: first,
    projects: [],
    connectedAt: NOW.toISOString(),
    connectedBy: JIHYE.id,
    installedBy: null,
    problem: null,
    problemAt: null,
    matchedAt: NOW.toISOString(),
    matched: 0,
    unmatched: 0,
  });
}

/** A person matched to an account, as the matching leaves them. */
export async function linked(
  ctx: TestContext,
  person: FakePerson,
  memberId: string,
  image: string | null = "https://avatars.example.test/a.png",
  team: string = TEAM,
): Promise<void> {
  await ctx.records("links").create({
    personId: person.id,
    memberId,
    teamId: team,
    name: person.name ?? person.login,
    image,
    matchedAt: NOW.toISOString(),
  });
}

/** A route of approved leave to a channel of the tests' workspace, in the person's name unless said. */
export function routed(
  ctx: TestContext,
  route: Partial<RouteData> = {},
): Promise<PluginRecord<RouteData>> {
  return ctx.records(routes).create({
    kind: "hr:leave-approved",
    teamId: TEAM,
    channelId: "C0GENERAL",
    channelName: "general",
    language: "en",
    as: "person",
    ...route,
  });
}

/** Minsu's request told in a conversation of the tests' workspace, nothing asked in it yet. */
export function threaded(
  ctx: TestContext,
  thread: Partial<ThreadData> = {},
): Promise<PluginRecord<ThreadData>> {
  return ctx.records(threads).create({
    plugin: "hr",
    thing: "0199a000-0000-7000-8000-0000000000aa",
    personId: MINSU.id,
    teamId: TEAM,
    channelId: "G0CONV1",
    members: ["U0MINSU01"],
    rootTs: "1794186000.000100",
    rootAs: "person",
    language: "ko",
    steps: [],
    posts: [],
    state: "open",
    ...thread,
  });
}

/** The records of a collection that stand: all but those put away. */
export const live = (ctx: TestContext, collection: string) =>
  ctx.all(collection).filter((record) => record.archivedAt === null);
