// What is kept of a member who was erased, removed for good with its versions: the console tells a
// plugin so once, by their id alone (`console:person.erased`), and finds them by no read afterwards.
// First everything that asks nothing of anybody, so that a Discord that does not answer keeps none
// of it: what they chose, what waited for them, the messages that asked them a decision, their
// accounts in Slack, taken off the conversations they were in before the links go. Then Discord's
// side: a bot's proof still open taken down, the roles their link gave taken back, and the link
// only once they are: those of a link put away before too, which is put away whatever Discord
// answered as its roles were taken back. A role Discord does not give up is kept as what is left
// of the link, put away and naming nobody, and tried again every hour for a month. The same is done
// every hour for whoever the console no longer has, since an event that failed five times is not
// sent again.
import {
  type CollectionDefinition,
  type PluginContext,
  type PluginHookEvent,
  type PluginRecord,
  type RecordSchema,
  z,
} from "@skillcdn/console/plugin";
import { asked, links, preferences, threads, waiting } from "./collections.js";
import { DiscordError, discord, discordOn, route } from "./discord/api.js";
import {
  discordAsked,
  discordLinks,
  discordPosts,
  discordProofs,
  discordStates,
} from "./discord/records.js";
import { takeRoles } from "./discord/roles.js";
import { type DiscordLinkRecord, discordAppOf, linksOfUser } from "./discord/store.js";
import { removeAll, removeOne } from "./store.js";

/** At most this many pages of two hundred are read of one collection: every record a plugin may keep. */
const PAGES_AT_MOST = 500;
/** The members the console no longer lists that one hour asks it of, each by themselves. */
const GONE_AN_HOUR = 20;
/** For how long a role Discord refuses to give up is tried again before what is left of its link goes. */
const ROLE_TRIED_MS = 30 * 24 * 60 * 60 * 1000;

/** The event as the console sends it: the member's id, and nothing else of them. */
const erasure = z.object({ personId: z.string().min(1).max(64) });

/**
 * Every record of a collection the filter takes, put away or not. Where more are left than it
 * reads it throws, as `removeAll` does: what was not read is never taken for nothing.
 */
async function everyRecord<S extends RecordSchema>(
  ctx: PluginContext,
  collection: CollectionDefinition<S>,
  where?: Readonly<Record<string, unknown>>,
) {
  const records = ctx.records(collection);
  const found: Awaited<ReturnType<typeof records.list>>["items"][number][] = [];
  let after: string | undefined;
  for (let page = 0; page < PAGES_AT_MOST; page += 1) {
    const read = await records.list({
      limit: 200,
      archived: true,
      ...(where === undefined ? {} : { where: where as never }),
      ...(after === undefined ? {} : { after }),
    });
    found.push(...read.items);
    after = read.after ?? undefined;
    if (after === undefined) {
      return found;
    }
  }
  throw new Error(`records of ${collection.name} are left to read`);
}

/**
 * Takes a member's Slack accounts off the conversations kept, their own requests' and those they
 * were asked in: a thread is read by who is in its conversation, and names them by that id alone.
 */
async function leaveThreads(
  ctx: PluginContext,
  accounts: readonly { readonly teamId: string; readonly memberId: string }[],
): Promise<void> {
  for (const teamId of new Set(accounts.map((account) => account.teamId))) {
    const theirs = new Set(
      accounts.filter((account) => account.teamId === teamId).map((account) => account.memberId),
    );
    for (const thread of await everyRecord(ctx, threads, { teamId })) {
      const others = thread.data.members.filter((memberId) => !theirs.has(memberId));
      if (others.length !== thread.data.members.length) {
        await ctx.records(threads).update(thread.id, { members: others });
      }
    }
  }
}

/** What is left of a link whose roles Discord did not give up: put away, and naming nobody. */
const isLeft = (link: PluginRecord<{ readonly name: string }>): boolean =>
  link.archivedAt !== null && link.data.name === "";

/**
 * Discord's side of a member who was erased. A call Discord does not answer is thrown once
 * everything else is gone, so that it is tried again with only the roles left to take.
 */
async function leaveDiscord(ctx: PluginContext, personId: string): Promise<void> {
  const where = { personId };
  const kept = await everyRecord(ctx, discordLinks, where);
  // An account someone else holds by now is theirs: what names it, and the roles it holds by their
  // link, are theirs to keep.
  const theirs = new Set<string>();
  for (const userId of new Set(kept.map((link) => link.data.userId))) {
    if ((await linksOfUser(ctx, userId)).some((link) => link.data.personId !== personId)) {
      theirs.add(userId);
    } else {
      await removeAll(ctx, discordPosts, { userId });
    }
  }
  const asks = discordOn(ctx) && (await discordAppOf(ctx)) !== null;
  const off = (): void =>
    ctx.log.warn("the roles of an account linked no more were not taken back: Discord is off");
  // What is left of an account's links is written before they go, so that a try ending here loses
  // no role: every role a link of theirs gave, once, a link put away among them, since one is put
  // away whatever Discord answered as its roles were taken back.
  const left: DiscordLinkRecord[] = kept.filter(isLeft);
  const links = kept.filter((one) => !isLeft(one));
  for (const userId of new Set(links.map((link) => link.data.userId))) {
    const ofAccount = links.filter((link) => link.data.userId === userId);
    const given: DiscordLinkRecord["data"]["given"] = [];
    for (const one of ofAccount.flatMap((link) => link.data.given)) {
      const known = given.some(
        (other) => other.guildId === one.guildId && other.roleId === one.roleId,
      );
      if (one.byHand !== true && !known) {
        given.push(one);
      }
    }
    const [first] = ofAccount;
    if (first !== undefined && given.length > 0 && !theirs.has(userId)) {
      if (asks) {
        const { kind, linkedAt } = first.data;
        const rest = await ctx
          .records(discordLinks)
          .create({ personId, userId, name: "", kind, linkedAt, given, triedAt: null });
        await ctx.records(discordLinks).archive(rest.id);
        left.push(rest);
      } else {
        off();
      }
    }
    for (const link of ofAccount) {
      await removeOne(ctx, discordLinks, link.id);
    }
  }
  for (const proof of asks ? await everyRecord(ctx, discordProofs, where) : []) {
    if (proof.archivedAt === null) {
      try {
        const { channelId, messageId } = proof.data;
        await discord(ctx, "DELETE", route`/channels/${channelId}/messages/${messageId}`);
      } catch (error) {
        // A message Discord will not take down stays there; one it did not answer for is tried again.
        if (!(error instanceof DiscordError)) {
          throw error;
        }
      }
    }
    await removeOne(ctx, discordProofs, proof.id);
  }
  await removeAll(ctx, discordProofs, where);
  const since = ctx.now().getTime() - ROLE_TRIED_MS;
  for (const rest of left) {
    if (theirs.has(rest.data.userId)) {
      // Nothing to take back.
    } else if (!asks) {
      off();
    } else if ((await takeRoles(ctx, rest)).length > 0) {
      if (Date.parse(rest.createdAt) >= since) {
        ctx.log.warn("a role is still to take back at Discord from an account linked no more");
        continue;
      }
      ctx.log.warn(
        "a role stays at Discord with an account linked no more: it was refused for a month",
      );
    }
    await removeOne(ctx, discordLinks, rest.id);
  }
}

/** Removes everything kept of one member, whom the console has no more. */
export async function forgetPerson(ctx: PluginContext, personId: string): Promise<void> {
  const where = { personId };
  await removeAll(ctx, preferences, where);
  await removeAll(ctx, waiting, where);
  await removeAll(ctx, asked, where);
  await removeAll(ctx, discordAsked, where);
  await removeAll(ctx, discordStates, where);
  // Their links say which account a conversation names them by, so they go after it.
  await leaveThreads(
    ctx,
    (await everyRecord(ctx, links, where)).map((link) => link.data),
  );
  await removeAll(ctx, links, where);
  await leaveDiscord(ctx, personId);
}

/** A member was erased: what is kept of them is removed; an event that names nobody does nothing. */
export async function onPersonErased(ctx: PluginContext, event: PluginHookEvent): Promise<void> {
  const told = erasure.safeParse(event.data);
  if (told.success) {
    await forgetPerson(ctx, told.data.personId);
  }
}

/**
 * Forgets whoever something is kept of and the console has no more, an hour's share of them: a
 * member erased whose event failed, or was never sent. Nobody is forgotten but on the console's own
 * answer that no such member is there, asked of each alone since its list is bounded; a read that
 * fails is thrown, and says nothing of anybody, and neither does a list that names nobody. One
 * whom the console or Discord did not answer for keeps nobody after them waiting: the rest of the
 * hour's share is gone through, and the first failure thrown at its end.
 */
export async function forgetGone(ctx: PluginContext): Promise<void> {
  const listed = new Set((await ctx.console.people.list()).map((person) => person.id));
  if (listed.size === 0) {
    return;
  }
  const kept = [
    ...(await everyRecord(ctx, links)),
    ...(await everyRecord(ctx, preferences)),
    ...(await everyRecord(ctx, asked)),
    ...(await everyRecord(ctx, discordAsked)),
    ...(await everyRecord(ctx, discordLinks)),
  ].map((record) => record.data.personId);
  const unlisted = [...new Set(kept.filter((personId) => !listed.has(personId)))].sort();
  // Where more are unlisted than an hour asks of, each hour begins where the one before ended.
  const from = Math.floor(ctx.now().getTime() / (60 * 60 * 1000)) * GONE_AN_HOUR;
  let failed: { readonly error: unknown } | undefined;
  for (let index = 0; index < Math.min(GONE_AN_HOUR, unlisted.length); index += 1) {
    const personId = unlisted[(from + index) % unlisted.length];
    try {
      if (personId !== undefined && (await ctx.console.people.get(personId)) === null) {
        await forgetPerson(ctx, personId);
      }
    } catch (error) {
      failed ??= { error };
    }
  }
  if (failed !== undefined) {
    throw failed.error;
  }
}
