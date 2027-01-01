// Routes: which kind of which plugin goes to which channel, in which language, under whose name
// (ADR-0008, point 2). The producer emits its events and decides nothing of this; whoever keeps
// the messenger does. A route names a channel by its id, checked with Slack when it is written,
// so that a private channel the app is not in is refused before anything is sent there. An id of
// Discord's is a number, where Slack's is letters: one command writes a route in either, and
// Discord's part of it is its own (discord/channels.ts).
import {
  arg,
  defineCommand,
  defineQuery,
  type PluginContext,
  PluginError,
  z,
} from "@skillcdn/console/plugin";
import {
  type ChannelView,
  LANGUAGES,
  languageOf,
  ROUTE_AS,
  ROUTE_KINDS,
  type RouteView,
} from "../shared/contracts.js";
import { ROLE, requireRole } from "./access.js";
import { routes } from "./collections.js";
import { isSnowflake } from "./discord/api.js";
import {
  channelsAtDiscord,
  onlyServer,
  routesAtDiscord,
  routeToDiscord,
  unrouteAtDiscord,
} from "./discord/channels.js";
import { chosenWorkspace } from "./matching.js";
import { workspaceLanguage } from "./people.js";
import { bot, refusalOf, SlackError, slack } from "./slack/api.js";
import { connectionsOf } from "./store.js";
import { serverWords } from "./words.js";

const channelInfo = z.object({
  id: z.string().regex(/^[CG][A-Z0-9]{2,40}$/),
  name: z.string().max(200).optional(),
  is_private: z.boolean().optional(),
  is_member: z.boolean().optional(),
  is_archived: z.boolean().optional(),
  is_ext_shared: z.boolean().optional(),
  is_pending_ext_shared: z.boolean().optional(),
});

/**
 * Whether a channel is shared with another organization in Slack, or is being: its people there
 * read what is told in it, and they are nobody the console's settings speak of.
 */
export function sharedOutside(channel: z.infer<typeof channelInfo>): boolean {
  return channel.is_ext_shared === true || channel.is_pending_ext_shared === true;
}

/** A channel as Slack says it now, in its workspace: a route's, before it is told. */
export async function channelNow(
  ctx: PluginContext,
  teamId: string,
  channelId: string,
): Promise<z.infer<typeof channelInfo>> {
  const answer = await slack(ctx, "conversations.info", { channel: channelId }, bot(teamId));
  const parsed = channelInfo.safeParse(answer.channel);
  if (!parsed.success) {
    throw new SlackError("channel_not_found", "conversations.info");
  }
  return parsed.data;
}

const channelsPage = z.object({
  channels: z.array(z.unknown()).max(1000),
  response_metadata: z.object({ next_cursor: z.string().max(1000).optional() }).optional(),
});

/** At most this many pages of channels are listed: a thousand channels. */
const CHANNEL_PAGES = 5;

/** A workspace's argument: the one a channel is in, or the server where the channel is Discord's. */
const workspace = arg.text({
  about:
    "the workspace the channel is in (T0123ABCD), as slack-status lists them, needed where the app is in several; at Discord the server's id",
  optional: true,
  max: 40,
});

function viewOf(
  id: string,
  data: z.infer<typeof routes.schema>,
  names: ReadonlyMap<string, string | null>,
): RouteView {
  return {
    id,
    messenger: "slack",
    kind: data.kind,
    teamId: data.teamId,
    teamName: names.get(data.teamId) ?? null,
    connected: names.has(data.teamId),
    channelId: data.channelId,
    channelName: data.channelName,
    language: data.language,
    as: data.as,
    open: false,
  };
}

/** The connected workspaces' names, by id. */
async function teamNames(ctx: PluginContext): Promise<Map<string, string | null>> {
  return new Map(
    (await connectionsOf(ctx)).map((connection) => [
      connection.data.teamId,
      connection.data.teamName,
    ]),
  );
}

export const route = defineCommand({
  about: "Sends a kind of event to a channel in Slack or at Discord, in a language, under a name.",
  args: {
    channel: arg.text({
      about:
        "the channel's id, as the query channels lists it: Slack's (C0123ABCD), or Discord's, a number",
      positional: true,
      max: 40,
    }),
    kind: arg.enum(ROUTE_KINDS, {
      about: "what goes there: hr:leave-approved, leave once it is approved, unless said",
      optional: true,
    }),
    language: arg.enum(LANGUAGES, {
      about: "the language the channel reads it in; the workspace's unless said, else yours",
      optional: true,
    }),
    as: arg.enum(ROUTE_AS, {
      about:
        "under whose name: the person's, where their account is matched (person), or the app's (app); person unless said, and the app's alone at Discord",
      optional: true,
    }),
    workspace,
    open: arg.boolean({
      about: "at Discord, everyone in the server reads the channel, and may read this",
      optional: true,
    }),
  },
  roles: [ROLE],
  async run(ctx, args) {
    requireRole(ctx);
    const words = serverWords(ctx.language);
    if (isSnowflake(args.channel)) {
      return routeToDiscord(ctx, {
        channel: args.channel,
        kind: args.kind ?? "hr:leave-approved",
        language: args.language,
        as: args.as,
        server: args.workspace,
        open: args.open === true,
      });
    }
    const connection = await chosenWorkspace(ctx, args.workspace);
    const teamId = connection.data.teamId;
    if (!/^[CG][A-Z0-9]{2,40}$/.test(args.channel)) {
      throw new PluginError("unknown_channel", words.refused.unknownChannel(args.channel));
    }
    let channel: z.infer<typeof channelInfo>;
    try {
      const answer = await slack(ctx, "conversations.info", { channel: args.channel }, bot(teamId));
      channel = channelInfo.parse(answer.channel);
    } catch (error) {
      if (error instanceof SlackError && error.code === "channel_not_found") {
        throw new PluginError("unknown_channel", words.refused.unknownChannel(args.channel));
      }
      throw refusalOf(ctx, error);
    }
    const name = channel.name ?? channel.id;
    if (channel.is_archived === true) {
      throw new PluginError("unknown_channel", words.refused.unknownChannel(name));
    }
    if (channel.is_private === true && channel.is_member !== true) {
      throw new PluginError("not_member", words.refused.privateNotMember(name));
    }
    if (sharedOutside(channel)) {
      throw new PluginError("shared_channel", words.refused.sharedChannel(name));
    }
    const kind = args.kind ?? "hr:leave-approved";
    const data = {
      kind,
      teamId,
      channelId: channel.id,
      channelName: name,
      language: args.language ?? (await workspaceLanguage(ctx)) ?? languageOf(ctx.language),
      as: args.as ?? "person",
    } as const;
    const found = await ctx.records(routes).list({
      where: { kind, channelId: channel.id, teamId },
      limit: 1,
    });
    const existing = found.items[0];
    const record =
      existing === undefined
        ? await ctx.records(routes).create(data)
        : await ctx.records(routes).update(existing.id, data);
    return {
      text: words.said.routeSaved(record.id, name),
      data: viewOf(record.id, record.data, await teamNames(ctx)),
    };
  },
});

export const unroute = defineCommand({
  about: "Takes a route away: nothing more goes to its channel.",
  args: {
    id: arg.record("routes", {
      about: "the route, as the query routes lists it",
      positional: true,
    }),
  },
  roles: [ROLE],
  async run(ctx, args) {
    requireRole(ctx);
    const words = serverWords(ctx.language);
    const found = await ctx.records(routes).get(args.id);
    if (found !== null && found.archivedAt === null) {
      await ctx.records(routes).archive(found.id);
    } else if (!(await unrouteAtDiscord(ctx, args.id))) {
      throw new PluginError("unknown_route", words.refused.unknownRoute);
    }
    return { text: words.said.routeRemoved(args.id), data: { id: args.id } };
  },
});

export const routesQuery = defineQuery({
  about: "The routes: which kind goes to which channel, in which language, under whose name.",
  roles: [ROLE],
  async run(ctx): Promise<RouteView[]> {
    requireRole(ctx);
    const page = await ctx.records(routes).list({ limit: 200, order: { field: "kind" } });
    const names = await teamNames(ctx);
    return [
      ...page.items.map((record) => viewOf(record.id, record.data, names)),
      ...(await routesAtDiscord(ctx)),
    ];
  },
});

export const channels = defineQuery({
  about: "The channels a route may name, of a Slack workspace or a Discord server.",
  args: {
    search: arg.text({
      about: "only the channels whose name holds these words",
      optional: true,
      max: 80,
    }),
    workspace,
  },
  roles: [ROLE],
  async run(ctx, args): Promise<ChannelView[]> {
    requireRole(ctx);
    const words = (args.search ?? "").trim().toLowerCase();
    const named = (channel: ChannelView) => channel.name.toLowerCase().includes(words);
    // Where none is named and Slack is connected nowhere, the one Discord server is meant.
    const server =
      args.workspace ?? ((await connectionsOf(ctx)).length > 0 ? null : await onlyServer(ctx));
    if (server !== null && isSnowflake(server)) {
      return (await channelsAtDiscord(ctx, server)).filter(named);
    }
    const teamId = (await chosenWorkspace(ctx, args.workspace)).data.teamId;
    const found: ChannelView[] = [];
    let cursor: string | undefined;
    try {
      for (let page = 0; page < CHANNEL_PAGES; page += 1) {
        const answer = channelsPage.parse(
          await slack(
            ctx,
            "conversations.list",
            {
              types: "public_channel,private_channel",
              exclude_archived: true,
              limit: 200,
              ...(cursor === undefined ? {} : { cursor }),
            },
            bot(teamId),
          ),
        );
        for (const raw of answer.channels) {
          const parsed = channelInfo.safeParse(raw);
          if (parsed.success && parsed.data.is_archived !== true && !sharedOutside(parsed.data)) {
            found.push({
              id: parsed.data.id,
              name: parsed.data.name ?? parsed.data.id,
              private: parsed.data.is_private === true,
              member: parsed.data.is_member === true,
              category: null,
            });
          }
        }
        cursor = answer.response_metadata?.next_cursor;
        if (cursor === undefined || cursor.length === 0) {
          break;
        }
      }
    } catch (error) {
      throw refusalOf(ctx, error);
    }
    return found
      .filter(named)
      .filter((channel) => !channel.private || channel.member)
      .sort((a, b) => a.name.localeCompare(b.name));
  },
});
