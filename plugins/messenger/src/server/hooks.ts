// What the console and the other plugins tell the messenger: HR's leave events, which the thread
// and the routes tell in Slack; HR enabled, disabled or upgraded, which puts the leave shortcut in
// the app's manifest and the leave command in Discord's servers, or takes them away; and a person's
// address changed, or their coming back or leaving, which their link to an account follows; and the
// boards' own events, a task given, moved, changed, commented or put away, a run the console ended,
// a decision raised or answered, an agent account standing otherwise, each sent on to whom the
// console told of it, as each chose (ADR-0017).
import {
  type HookHandler,
  type PluginContext,
  PluginError,
  type PluginHookEvent,
} from "@skillcdn/console/plugin";
import { links, preferences, waiting } from "./collections.js";
import { keepManifest } from "./connection.js";
import { dropLink, onPersonGone } from "./discord/links.js";
import { discordLinks, discordProofs, discordStates } from "./discord/records.js";
import { keepCommands } from "./discord/servers.js";
import { linkOfPerson } from "./discord/store.js";
import { HR, refusalCode } from "./integrations/hr/contract.js";
import { leaveHooks } from "./integrations/hr/thread.js";
import { onPersonChanged } from "./matching.js";
import { ownWorkHooks } from "./notices.js";
import { isUnanswered } from "./slack/api.js";
import { noteProblem, removeAll } from "./store.js";

/**
 * HR came, went or changed: the shortcut in Slack and the command at Discord follow, each written
 * only where it differs.
 */
export async function onLifecycle(ctx: PluginContext, event: PluginHookEvent): Promise<void> {
  const data = event.data as { readonly key?: unknown } | null;
  if (data?.key !== HR) {
    return;
  }
  await keepCommands(ctx);
  try {
    await keepManifest(ctx);
  } catch (error) {
    if (error instanceof PluginError && error.code === "rate_limited") {
      throw error;
    }
    // A manifest that cannot be written now is written by the hourly job; the page says why.
    ctx.log.warn("the app's manifest was not written after HR changed", {
      code: refusalCode(error),
    });
    if (isUnanswered(error)) {
      return;
    }
    await noteProblem(ctx, error instanceof Error ? error.message : null);
  }
}

/** A member left: their Slack links follow, and their link at Discord is dropped. */
async function onPersonLeft(ctx: PluginContext, event: PluginHookEvent): Promise<void> {
  await onPersonChanged(ctx, event);
  await onPersonGone(ctx, event);
}

/**
 * A member was erased: what is kept under their id is removed for good, with its versions. The roles
 * their link at Discord gave are taken first, while the link still says which.
 */
async function onPersonErased(ctx: PluginContext, event: PluginHookEvent): Promise<void> {
  const personId = (event.data as { readonly personId?: unknown } | null)?.personId;
  if (typeof personId !== "string") {
    return;
  }
  const link = await linkOfPerson(ctx, personId);
  if (link !== null) {
    await dropLink(ctx, link);
  }
  const where = { personId };
  await removeAll(ctx, discordLinks, where);
  await removeAll(ctx, links, where);
  await removeAll(ctx, preferences, where);
  await removeAll(ctx, waiting, where);
  await removeAll(ctx, discordStates, where);
  await removeAll(ctx, discordProofs, where);
}

export const hooks: Readonly<Record<string, HookHandler>> = {
  ...leaveHooks,
  ...ownWorkHooks,
  "console:plugin.enabled": onLifecycle,
  "console:plugin.disabled": onLifecycle,
  "console:plugin.upgraded": onLifecycle,
  "console:person.email_changed": onPersonChanged,
  "console:person.reactivated": onPersonChanged,
  "console:person.deactivated": onPersonLeft,
  "console:person.erased": onPersonErased,
};
