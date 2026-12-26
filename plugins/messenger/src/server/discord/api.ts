// Discord's HTTP API over the console's `ctx.fetch`: a route of https://discord.com/api/v10, its
// body as JSON, with a message's files beside it where it has any, or, for a token, a form, the
// bot's token put in by the console as
// `Authorization: Bot`, and the answer read as JSON. The plugin never holds a token: the console
// places the bot's and the application's secret from the settings, and seals a person's from the
// answer that hands it over. Nothing is listened to: Discord's gateway is a socket, which a server
// module has none of, so that what comes in comes to the endpoint and everything else is asked.
// Discord asking to wait is told to the console as `retryAfterMs`, so that a hook's next try
// waits that long; Discord refusing is a `DiscordError` with its status and Discord's own code,
// which the callers turn into words. An id goes into an address only as the digits it is.
import {
  type PluginContext,
  PluginError,
  type PluginFetchInit,
  type PluginFetchResponse,
  type SecretSeal,
  type SecretUse,
} from "@skillcdn/console/plugin";
import { discordWords } from "./words.js";

export const DISCORD_API = "https://discord.com/api/v10";
const DISCORD_OAUTH = "https://discord.com/api";
/** The capability the whole of it stands on, optional: off, the messenger is Slack's alone. */
export const DISCORD = "outbound:discord.com";
/** The secrets: the bot's token, the application's client secret, and a person's token while they link. */
export const BOT_TOKEN = "discordBotToken";
export const CLIENT_SECRET = "discordClientSecret";
export const USER_TOKEN = "discordUserToken";
/** Discord asks every client to say what it is, and may refuse one that does not. */
const USER_AGENT = "DiscordBot (https://github.com/skillcdn/console-plugins, 1)";

const SNOWFLAKE = /^\d{17,20}$/;

export function isSnowflake(value: unknown): value is string {
  return typeof value === "string" && SNOWFLAKE.test(value);
}

/**
 * A route with its ids put in: each has to be the digits an id of Discord's is, so that nothing a
 * person, a record or an answer carries reaches an address as anything else.
 */
export function route(strings: TemplateStringsArray, ...ids: readonly string[]): string {
  let path = strings[0] ?? "";
  ids.forEach((id, index) => {
    if (!isSnowflake(id)) {
      throw new PluginError("invalid", "an id of Discord's is a number of 17 to 20 digits");
    }
    path += id + (strings[index + 1] ?? "");
  });
  return path;
}

/** Discord's codes the callers tell apart. */
export const UNKNOWN_CHANNEL = 10003;
export const UNKNOWN_GUILD = 10004;
export const UNKNOWN_MEMBER = 10007;
export const UNKNOWN_MESSAGE = 10008;
export const UNKNOWN_ROLE = 10011;
export const UNKNOWN_USER = 10013;
/** Pictures Discord reads as explicit, for a reader who takes none such. */
export const EXPLICIT_CONTENT = 20009;
/** The bot opens direct messages too fast, whoever they are for. */
export const OPENS_TOO_FAST = 40003;
export const MISSING_ACCESS = 50001;
export const MISSING_PERMISSIONS = 50013;

/**
 * What Discord says of an account that takes no message of the bot's: it cannot be written to, it
 * shares no server with the bot, it is none a message goes to, it is gone.
 */
const TAKES_NONE = new Set([50007, 50278, 50033, UNKNOWN_USER]);

/** Discord's refusal of a call: the status, and its own code where the answer carried one. */
export class DiscordError extends Error {
  readonly status: number;
  readonly code: number | null;

  constructor(status: number, code: number | null, what: string) {
    super(`${what}: ${code ?? `http ${status}`}`);
    this.name = "DiscordError";
    this.status = status;
    this.code = code;
  }

  /** What a line says of it: Discord's code, else the status. */
  get word(): string {
    return this.code === null ? `http_${this.status}` : String(this.code);
  }
}

/** Whether Discord no longer takes the bot's token: reset, or the application deleted. */
export function isTokenGone(error: unknown): boolean {
  return error instanceof DiscordError && error.status === 401;
}

/**
 * Whether an account takes no message of the bot's: it closed its direct messages, blocked the bot
 * or shares no server with it, or is gone. Discord's code says so, whose status its documentation
 * does not give and which a real one answered with 400; forbidden with a code not known here is the
 * same, but for the bot being too fast, which says nothing of the account.
 */
export function isClosed(error: unknown): boolean {
  return (
    error instanceof DiscordError &&
    (TAKES_NONE.has(error.code ?? 0) || (error.status === 403 && error.code !== OPENS_TOO_FAST))
  );
}

/** Whether what a call named is not there for the bot: gone, or out of its reach. */
export function isGone(error: unknown): boolean {
  return (
    error instanceof DiscordError &&
    (error.status === 404 || error.code === MISSING_ACCESS || error.code === UNKNOWN_GUILD)
  );
}

/** A file a message carries, by the name the message finds it by. */
export interface DiscordFile {
  readonly name: string;
  readonly contentType: string;
  readonly bytes: Uint8Array;
}

export interface DiscordCallOptions {
  /** The bot's token unless said: `none` for a token's exchange, a key for a person's own token. */
  readonly auth?: "bot" | "none" | { readonly user: string };
  readonly json?: unknown;
  /** The files that go beside the JSON, the message's own, in the order it names them. */
  readonly files?: readonly DiscordFile[];
  /** A form's fields, which is how Discord takes a token's exchange. */
  readonly form?: Readonly<Record<string, string>>;
  readonly query?: Readonly<Record<string, string>>;
  readonly secrets?: readonly SecretUse[];
  readonly seal?: Readonly<Record<string, SecretSeal>>;
  readonly withhold?: readonly string[];
}

export interface DiscordAnswer {
  readonly status: number;
  /** The answer's JSON; nothing where Discord answered with no content. */
  readonly body: unknown;
  readonly sealed: PluginFetchResponse["sealed"];
}

function tokenOf(auth: NonNullable<DiscordCallOptions["auth"]>): SecretUse[] {
  if (auth === "none") {
    return [];
  }
  return auth === "bot"
    ? [{ name: BOT_TOKEN, as: "authorization:Bot" }]
    : [{ name: USER_TOKEN, key: auth.user, as: "bearer" }];
}

/** Letters and marks a header's value takes as they are: a file's name of this plugin's own. */
const FILE_NAME = /^[A-Za-z0-9._-]{1,100}$/;

/** The JSON of a call and its files as one body, each file a part Discord finds by its place. */
function multipart(
  json: unknown,
  files: readonly DiscordFile[],
): { readonly type: string; readonly body: Uint8Array } {
  const boundary = `console-${crypto.randomUUID()}`;
  const text = new TextEncoder();
  const parts: Uint8Array[] = [
    text.encode(
      `--${boundary}\r\ncontent-disposition: form-data; name="payload_json"\r\ncontent-type: application/json\r\n\r\n${JSON.stringify(json)}\r\n`,
    ),
  ];
  files.forEach((file, index) => {
    if (!FILE_NAME.test(file.name)) {
      throw new PluginError("invalid", "a file's name is letters, digits, dots and dashes");
    }
    parts.push(
      text.encode(
        `--${boundary}\r\ncontent-disposition: form-data; name="files[${index}]"; filename="${file.name}"\r\ncontent-type: ${file.contentType}\r\n\r\n`,
      ),
      file.bytes,
      text.encode("\r\n"),
    );
  });
  parts.push(text.encode(`--${boundary}--\r\n`));
  const body = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    body.set(part, at);
    at += part.length;
  }
  return { type: `multipart/form-data; boundary=${boundary}`, body };
}

/** What a call carries, and what it says that is: a form, JSON alone or with files, or nothing. */
function carriedBy(
  options: DiscordCallOptions,
): { readonly type: string; readonly body: string | Uint8Array } | null {
  if (options.form !== undefined) {
    return {
      type: "application/x-www-form-urlencoded",
      body: new URLSearchParams(options.form).toString(),
    };
  }
  if (options.json === undefined) {
    return null;
  }
  return options.files === undefined || options.files.length === 0
    ? { type: "application/json", body: JSON.stringify(options.json) }
    : multipart(options.json, options.files);
}

/** The seconds a 429 asks to wait, from its body, else its header; five where it says none. */
function retryAfterOf(response: PluginFetchResponse, body: unknown): number {
  const said = (body as { readonly retry_after?: unknown } | null)?.retry_after;
  const header = Object.entries(response.headers).find(
    ([name]) => name.toLowerCase() === "retry-after",
  )?.[1];
  const seconds = typeof said === "number" ? said : Number(header);
  return Number.isFinite(seconds) && seconds > 0 ? Math.min(Math.ceil(seconds), 3600) : 5;
}

/**
 * Calls a route and answers its JSON; throws a `DiscordError` where Discord refuses, and
 * `rate_limited` with `retryAfterMs` where it asks to wait.
 */
export async function discordCall(
  ctx: PluginContext,
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  options: DiscordCallOptions = {},
): Promise<DiscordAnswer> {
  const secrets = [...tokenOf(options.auth ?? "bot"), ...(options.secrets ?? [])];
  const query =
    options.query === undefined ? "" : `?${new URLSearchParams(options.query).toString()}`;
  const carried = carriedBy(options);
  const init: PluginFetchInit = {
    method,
    headers: {
      accept: "application/json",
      "user-agent": USER_AGENT,
      ...(carried === null ? {} : { "content-type": carried.type }),
    },
    ...(carried === null ? {} : { body: carried.body }),
    ...(secrets.length === 0 ? {} : { secrets }),
    ...(options.seal === undefined ? {} : { seal: options.seal }),
    ...(options.withhold === undefined ? {} : { withhold: [...options.withhold] }),
  };
  const what = `${method} ${path.replace(/\d{17,20}/g, ":id")}`;
  // A token is exchanged and revoked at the address Discord's documents name, which has no version.
  const base = path.startsWith("/oauth2/") ? DISCORD_OAUTH : DISCORD_API;
  const response = await ctx.fetch(`${base}${path}${query}`, init);
  let answer: unknown = null;
  if (response.status !== 204 && response.bytes.length > 0) {
    try {
      answer = response.json();
    } catch {
      throw new DiscordError(response.status, null, what);
    }
  }
  if (response.status === 429) {
    const seconds = retryAfterOf(response, answer);
    throw new PluginError(
      "rate_limited",
      discordWords(ctx.language).refused.wait(String(seconds)),
      { retryAfterMs: seconds * 1000 },
    );
  }
  if (response.status < 200 || response.status > 299) {
    const code = (answer as { readonly code?: unknown } | null)?.code;
    throw new DiscordError(response.status, typeof code === "number" ? code : null, what);
  }
  return { status: response.status, body: answer, sealed: response.sealed };
}

/** The same, for the answer alone. */
export async function discord(
  ctx: PluginContext,
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  options: DiscordCallOptions = {},
): Promise<unknown> {
  return (await discordCall(ctx, method, path, options)).body;
}

/** Whether an administrator turned Discord on for the messenger. */
export function discordOn(ctx: PluginContext): boolean {
  return ctx.plugin.capabilities.includes(DISCORD);
}

/** Refuses where Discord is off: nothing is asked of a host the plugin may not reach. */
export function requireDiscord(ctx: PluginContext): void {
  if (!discordOn(ctx)) {
    throw new PluginError("discord_off", discordWords(ctx.language).refused.off);
  }
}

/** The console's code of a refusal, where it is one. */
export function codeOf(error: unknown): string | null {
  const code = (error as { readonly code?: unknown } | null)?.code;
  return typeof code === "string" ? code : null;
}

/** A refusal in the caller's words, from what Discord said. */
export function refusalOfDiscord(ctx: PluginContext, error: unknown): PluginError {
  if (error instanceof PluginError) {
    return error;
  }
  const words = discordWords(ctx.language).refused;
  if (codeOf(error) === "plugin.secret_unset") {
    return new PluginError("no_bot_token", words.noBotToken);
  }
  if (error instanceof DiscordError) {
    if (error.status === 401) {
      return new PluginError("bot_token", words.botTokenRefused);
    }
    if (error.code === MISSING_PERMISSIONS || error.code === MISSING_ACCESS) {
      return new PluginError("discord_forbidden", words.forbidden(error.word));
    }
    return new PluginError("discord", words.discordSaid(error.word));
  }
  throw error;
}
