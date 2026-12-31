// The module as the console loads it, held to its design: every command, query, endpoint, hook
// and job the default export defines is a row of README.md's table, each needs a capability the
// manifest declares, and the manifest asks nothing the module does not use; and every door of it
// tried by whoever may not open it. The rows themselves are proven in the test files beside this
// one.
import { readFileSync } from "node:fs";
import {
  describePlugin,
  descriptionProblems,
  type PluginCaller,
  type PluginContext,
  parsePluginManifest,
} from "@skillcdn/console/plugin";
import { describe, expect, it } from "vitest";
import plugin from "./index.js";
import {
  CONSOLE,
  connected,
  DISCORD_MINSU,
  DISCORD_ON,
  discordLinked,
  discordServerOf,
  JIHYE,
  linked,
  MEMBER_MINSU,
  MINSU,
  STRANGER,
  setup,
} from "./test-fakes.js";

const package_ = new URL("../../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, package_), "utf8");
const readme = read("README.md");
const design = readme.slice(readme.indexOf("## The design"), readme.indexOf("## Where things are"));
const parsed = parsePluginManifest(JSON.parse(read("console-plugin.json")));

describe("the module", () => {
  it("is what the manifest declares, as the console reads both", () => {
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) {
      return;
    }
    expect(descriptionProblems(describePlugin(plugin), parsed.manifest)).toEqual([]);
  });

  it("names in the design every command, query, endpoint, hook and job it defines", () => {
    const named = [
      ...Object.keys(plugin.commands),
      ...Object.keys(plugin.queries),
      ...Object.keys(plugin.endpoints),
      ...Object.keys(plugin.jobs),
      ...Object.keys(plugin.on).filter((hook) => hook.startsWith("console:")),
    ];
    expect(named.filter((name) => !design.includes(`\`${name}\``))).toEqual([]);
    expect(design).toContain("`plugin:hr:leave-requested`");
  });

  it("hears every leave event of HR's contract, the lifecycle of HR, and the boards' events the console tells a member of", () => {
    expect(Object.keys(plugin.on).sort()).toEqual(
      [
        "console:agent.state_changed",
        "console:agent.move_changed",
        "console:decision.addressed",
        "console:decision.answered",
        "console:decision.raised",
        "console:run.ended",
        "console:task.archived",
        "console:task.commented",
        "console:task.created",
        "console:task.moved",
        "console:task.updated",
        "console:plugin.notified",
        "console:workspace.notified",
        "console:workspace.notes_waiting",
        "console:project.member_added",
        "console:person.deactivated",
        "console:person.email_changed",
        "console:person.erased",
        "console:person.reactivated",
        "console:plugin.disabled",
        "console:plugin.enabled",
        "console:plugin.upgraded",
        "plugin:hr:leave-advanced",
        "plugin:hr:leave-approved",
        "plugin:hr:leave-cancelled",
        "plugin:hr:leave-cancelling",
        "plugin:hr:leave-kept",
        "plugin:hr:leave-rejected",
        "plugin:hr:leave-requested",
        "plugin:hr:leave-returned",
      ].sort(),
    );
  });

  it("asks nothing of the console the design has no row for", () => {
    if (!parsed.ok) {
      return;
    }
    const asked = [...parsed.manifest.capabilities, ...parsed.manifest.optionalCapabilities];
    expect(asked.filter((capability) => !design.includes(`\`${capability}\``))).toEqual([]);
    expect(parsed.manifest.board.needs).toBe("none");
    // Every member chooses what of the console's notifications reaches them in Slack, and links
    // their own account at Discord; the rest is the messenger role's.
    expect(Object.keys(parsed.manifest.roles)).toEqual(["member", "messenger"]);
    expect(parsed.manifest.defaultRole).toBe("member");
  });
});

describe("who may call what", () => {
  /**
   * What a member chooses and reads of their own: their notices, and their account at Discord.
   * Every other door is the keeper's, but the one below.
   */
  const MEMBERS = new Set([
    "notify",
    "notices",
    "project-notices",
    "discord-link",
    "discord-bot",
    "discord-account",
  ]);
  /** A member's for their own link, the keeper's for anyone's. */
  const BOTH = "discord-unlink";
  /** Another plugin that calls this one as itself, holding a role an administrator granted it. */
  const crm = (role: string): PluginCaller => ({
    kind: "plugin",
    plugin: "crm",
    roles: [role],
    for: null,
    project: null,
  });
  const doors = Object.entries({ ...plugin.commands, ...plugin.queries }) as [
    string,
    {
      readonly roles?: readonly string[];
      readonly run: (ctx: PluginContext, args: Record<string, unknown>) => Promise<unknown>;
    },
  ][];
  const of = (members: boolean) =>
    doors.filter(([name]) => name !== BOTH && MEMBERS.has(name) === members);
  /** The plugin connected, so that a door that opened would find something to read and to do. */
  const standing = async () => {
    const made = setup({ caller: STRANGER, capabilities: DISCORD_ON });
    await connected(made.ctx);
    await linked(made.ctx, MINSU, "U0MINSU01");
    await discordServerOf(made.ctx);
    await discordLinked(made.ctx, JIHYE, DISCORD_MINSU);
    return made;
  };

  it.each(of(false))("opens %s to whoever keeps the messenger alone", async (_name, door) => {
    expect(door.roles).toEqual(["messenger"]);
    const { ctx, slack, discord } = await standing();
    // Refused before what they gave is read, which here is nothing.
    for (const [who, caller] of [
      ["someone with no role", STRANGER],
      ["a member", MEMBER_MINSU],
      ["a plugin granted the role", crm("messenger")],
    ] as const) {
      await expect(door.run(ctx.as(caller), {}), who).rejects.toMatchObject({ code: "forbidden" });
    }
    expect(slack.calls).toHaveLength(0);
    expect(discord.calls).toHaveLength(0);
  });

  it.each(of(true))(
    "opens %s to a member, never to the console itself nor to whoever holds no role",
    async (_name, door) => {
      expect(door.roles).toEqual(["member"]);
      const { ctx, slack, discord } = await standing();
      for (const [who, caller, code] of [
        ["someone with no role", STRANGER, "forbidden"],
        ["a plugin without the role", crm("messenger"), "forbidden"],
        ["the console itself", CONSOLE, "no_person"],
      ] as const) {
        await expect(door.run(ctx.as(caller), {}), who).rejects.toMatchObject({ code });
      }
      expect(slack.calls).toHaveLength(0);
      expect(discord.calls).toHaveLength(0);
    },
  );

  it("opens discord-unlink to a member for their own link, and to the keeper for another's", async () => {
    const door = doors.find(([name]) => name === BOTH)?.[1];
    expect(door?.roles).toEqual(["member", "messenger"]);
    const { ctx, slack, discord } = await standing();
    const jihye = { person: { id: JIHYE.id, login: JIHYE.login, name: JIHYE.name } };
    for (const [who, caller, args, code] of [
      ["someone with no role", STRANGER, {}, "forbidden"],
      ["a plugin granted the role", crm("messenger"), jihye, "forbidden"],
      ["a member, of another's link", MEMBER_MINSU, jihye, "forbidden"],
      ["the console itself, naming nobody", CONSOLE, {}, "no_person"],
    ] as const) {
      await expect(door?.run(ctx.as(caller), args), who).rejects.toMatchObject({ code });
    }
    expect(slack.calls).toHaveLength(0);
    expect(discord.calls).toHaveLength(0);
  });
});
