// The organization's application at Discord: `discord-connect` reads it by the bot's token, which
// the console places and the plugin never holds, sets where it sends what is pressed and lists
// the servers its bot is in; and `discord-status` says how it all stands and the one thing to do
// next, from the records and the console alone.
import { PluginRefusal } from "@skillcdn/console/plugin";
import { describe, expect, it } from "vitest";
import type { DiscordStatus } from "../../shared/contracts.js";
import { discordConnect, discordStatus } from "../index.js";
import {
  applicationWith,
  BOSS,
  calling,
  DISCORD_AGENT_BOT,
  DISCORD_APP,
  DISCORD_BOT,
  DISCORD_MINSU,
  DISCORD_ON,
  DISCORD_PUBLIC_KEY,
  discordLinked,
  discordMade,
  discordRefusal,
  discordServerOf,
  fakeDiscord,
  GUILD,
  HANA,
  JIHYE,
  KEEPER,
  KEEPER_ADMIN,
  KEEPER_KO,
  live,
  MINSU,
  NOMAIL,
  NURI,
  OTHER_GUILD,
  setup as plain,
  type SetupOptions,
} from "../test-fakes.js";
import { discordApps } from "./records.js";

const PEOPLE = [MINSU, BOSS, HANA, NOMAIL, NURI];
const setup = (options: SetupOptions = {}) =>
  plain({ capabilities: DISCORD_ON, people: PEOPLE, ...options });

const SECRETS = {
  discordBotToken: "test-discord-bot-value",
  discordClientSecret: "test-discord-client-value",
};

describe("discord-connect", () => {
  it("reads the application by the bot's token, sets where it sends what is pressed, and lists the servers", async () => {
    const { ctx, discord } = setup();
    const result = await discordConnect.run(ctx, {});
    const interactions = await ctx.endpoints.url("discord");
    const redirect = await ctx.endpoints.url("discord-oauth");

    // The console places the bot's token; the plugin names it and says what it is to Discord.
    const [read] = discord.of("GET /applications/@me");
    expect(read?.secrets).toEqual([{ name: "discordBotToken", as: "authorization:Bot" }]);
    expect(read?.headers["user-agent"]).toMatch(/^DiscordBot \(https:\/\/\S+, \d+\)$/);
    expect(read?.headers.authorization).toBeUndefined();
    expect(discord.of("PATCH /applications/@me").map((call) => call.body)).toEqual([
      { interactions_endpoint_url: interactions },
    ]);
    expect(discord.of("GET /users/@me/guilds")[0]?.query).toEqual({ limit: "200" });

    const [app] = live(ctx, "discord-apps");
    expect(app?.data).toMatchObject({
      applicationId: DISCORD_APP,
      publicKey: DISCORD_PUBLIC_KEY,
      name: "Console",
      botUserId: DISCORD_BOT,
      botPublic: false,
      endpointSet: true,
      redirectSet: false,
      connectedBy: JIHYE.id,
      problem: null,
    });
    // The server the bot is in waits: nobody has said it is the organization's.
    expect(live(ctx, "discord-servers").map((server) => server.data)).toMatchObject([
      { guildId: GUILD, name: "Acme", state: "pending", acceptedBy: null },
    ]);
    // What no call can set is said next, with the address to paste.
    const report = result.data as DiscordStatus;
    expect(report.next).toBe("redirect");
    expect(report.text).toContain(redirect);
    expect(result.text).toContain("Console");
    expect(JSON.stringify(result)).not.toContain("test-discord-bot-value");
  });

  it("asks Discord to set nothing where it has the address already, and says the redirect is there", async () => {
    const made = setup();
    const interactions = await made.ctx.endpoints.url("discord");
    const redirect = await made.ctx.endpoints.url("discord-oauth");
    const discord = fakeDiscord({
      ...applicationWith({
        interactions_endpoint_url: interactions,
        redirect_uris: ["https://elsewhere.example.test/back", redirect],
      }),
      "GET /users/@me/guilds": () => ({ body: [] }),
    });
    const { ctx } = setup({ discord });
    const result = await discordConnect.run(ctx, {});
    expect(discord.of("PATCH /applications/@me")).toHaveLength(0);
    expect(live(ctx, "discord-apps")[0]?.data).toMatchObject({
      endpointSet: true,
      redirectSet: true,
    });
    expect((result.data as DiscordStatus).next).toBe("install");
  });

  it("says to paste the address where Discord does not take it, and still reads the rest", async () => {
    const discord = fakeDiscord({ "PATCH /applications/@me": () => discordRefusal(400, 50035) });
    const { ctx } = setup({ discord });
    const result = await discordConnect.run(ctx, {});
    const report = result.data as DiscordStatus;
    expect(report.next).toBe("endpoint");
    expect(report.text).toContain(await ctx.endpoints.url("discord"));
    expect(report.app).toMatchObject({ endpointSet: false });
    expect(report.app?.problem).toContain("50035");
    expect(report.servers).toHaveLength(1);
    // What is wrong is said in the language of whoever reads it, not of whoever ran into it.
    const read = (await discordStatus.run(ctx.as(KEEPER_KO), {})) as DiscordStatus;
    expect(read.app?.problem).toMatch(/받지 않았습니다\(50035\)/u);
  });

  it("reads it again without a second record, and takes the last problem off", async () => {
    const { ctx } = setup();
    await discordMade(ctx);
    const [before] = live(ctx, "discord-apps");
    await ctx
      .records(discordApps)
      .update(before?.id ?? "", { problem: "failed", problemAt: "2026-11-01T00:00:00.000Z" });
    await discordConnect.run(ctx.as(KEEPER_KO), {});
    const apps = live(ctx, "discord-apps");
    expect(apps).toHaveLength(1);
    expect(apps[0]?.data).toMatchObject({ problem: null, problemAt: null, connectedBy: MINSU.id });
  });

  it("takes every server away where the token is of another application, and lets them wait again", async () => {
    const other = "200000000000000009";
    const discord = fakeDiscord({
      "GET /applications/@me": () => ({
        body: {
          id: other,
          name: "Another",
          verify_key: DISCORD_PUBLIC_KEY,
          bot: { id: DISCORD_BOT },
        },
      }),
    });
    const { ctx, accounts } = setup({ discord });
    await discordServerOf(ctx);
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    accounts.kept.push({
      personId: MINSU.id,
      messenger: "discord",
      workspace: GUILD,
      account: DISCORD_MINSU,
    });
    await discordConnect.run(ctx.as(KEEPER_ADMIN), {});
    expect(live(ctx, "discord-apps")[0]?.data).toMatchObject({ applicationId: other });
    // Accepted for a bot that is no longer the plugin's: nothing is said of it until accepted again.
    expect(accounts.kept).toEqual([]);
    expect(live(ctx, "discord-servers")[0]?.data).toMatchObject({
      guildId: GUILD,
      state: "pending",
      acceptedBy: null,
      acceptedAt: null,
    });
  });

  it("is refused where Discord is off, before anything is asked of it", async () => {
    const { ctx, discord } = plain();
    await expect(discordConnect.run(ctx, {})).rejects.toMatchObject({ code: "discord_off" });
    expect(discord.calls).toHaveLength(0);
  });

  it.each([
    ["no public address", null],
    ["an address on this machine", "http://localhost:3000"],
    ["an address over http", "http://console.example.test"],
  ])("is refused on a console with %s, which Discord cannot reach", async (_what, url) => {
    const { ctx, discord } = setup({ url });
    await expect(discordConnect.run(ctx, {})).rejects.toMatchObject({ code: "no_address" });
    expect(discord.calls).toHaveLength(0);
    expect(live(ctx, "discord-apps")).toHaveLength(0);
  });

  it("says that no bot token is set, where the console holds none to use", async () => {
    const discord = fakeDiscord({
      "GET /applications/@me": () => {
        throw new PluginRefusal("plugin.secret_unset", "discordBotToken holds no value to use", {
          secret: "discordBotToken",
        });
      },
    });
    const { ctx } = setup({ discord });
    await expect(discordConnect.run(ctx, {})).rejects.toMatchObject({ code: "no_bot_token" });
    expect(live(ctx, "discord-apps")).toHaveLength(0);
  });

  it("says that Discord does not take the token", async () => {
    const discord = fakeDiscord({ "GET /applications/@me": () => discordRefusal(401, 0) });
    const { ctx } = setup({ discord });
    await expect(discordConnect.run(ctx, {})).rejects.toMatchObject({ code: "bot_token" });
  });

  it("hands on Discord's asking to wait, with how long", async () => {
    const discord = fakeDiscord({
      "GET /applications/@me": () => ({
        status: 429,
        body: { message: "You are being rate limited.", retry_after: 1.2, global: false },
      }),
    });
    const { ctx } = setup({ discord });
    await expect(discordConnect.run(ctx, {})).rejects.toMatchObject({
      code: "rate_limited",
      data: { retryAfterMs: 2000 },
    });
  });

  it.each([
    ["an id that is no id", { id: "../../users/@me" }],
    ["a key that is no key", { verify_key: "<script>" }],
    ["nothing of an application", { id: undefined, verify_key: undefined }],
  ])("keeps nothing of an answer with %s", async (_what, more) => {
    const { ctx } = setup({ discord: fakeDiscord(applicationWith(more)) });
    await expect(discordConnect.run(ctx, {})).rejects.toMatchObject({ code: "discord" });
    expect(live(ctx, "discord-apps")).toHaveLength(0);
  });

  it("keeps a name Discord says as words, cut to what a record holds", async () => {
    const name = `<b>${"x".repeat(400)}`;
    const { ctx } = setup({ discord: fakeDiscord(applicationWith({ name })) });
    await discordConnect.run(ctx, {});
    expect(live(ctx, "discord-apps")[0]?.data).toMatchObject({ name: name.slice(0, 200) });
  });
});

describe("discord-status", () => {
  const status = async (
    options: SetupOptions = {},
    before?: (ctx: ReturnType<typeof setup>["ctx"]) => Promise<void>,
  ) => {
    const made = setup(options);
    await before?.(made.ctx);
    return { ...made, report: (await discordStatus.run(made.ctx, {})) as DiscordStatus };
  };

  it("says Discord is off where the capability is, and asks nothing", async () => {
    const made = plain();
    const report = (await discordStatus.run(made.ctx, {})) as DiscordStatus;
    expect(report).toMatchObject({ on: false, next: "off", app: null, servers: [] });
    expect(report.text).toContain("outbound:discord.com");
    expect(made.discord.calls).toHaveLength(0);
  });

  // The console's settings page names a capability in words and shows its code nowhere.
  it.each([
    ["en", KEEPER, '"Requests to discord.com" (outbound:discord.com)'],
    ["ko", KEEPER_KO, '"discord.com으로 요청"(outbound:discord.com)'],
  ] as const)(
    "names what to turn on as the settings page does (%s)",
    async (_language, caller, name) => {
      const made = plain({ caller });
      expect(((await discordStatus.run(made.ctx, {})) as DiscordStatus).text).toContain(name);
      await expect(discordConnect.run(made.ctx, {})).rejects.toMatchObject({
        code: "discord_off",
        message: expect.stringContaining(name),
      });
    },
  );

  it.each([null, "http://127.0.0.1:11199", "https://10.0.0.8"])(
    "says the address first, on a console Discord cannot reach (%s)",
    async (url) => {
      const { report } = await status({ url });
      // No address to paste at Discord's page either: it could send nothing there.
      expect(report).toMatchObject({ next: "address", interactionsUrl: null, redirectUrl: null });
    },
  );

  it("says the bot's token next, as the console says each secret and never its value", async () => {
    const { report } = await status({ secrets: {} });
    expect(report.next).toBe("bot_token");
    expect(report.secrets).toMatchObject({
      discordBotToken: { set: false },
      discordClientSecret: { set: false },
    });
  });

  it("says to run discord-connect once the token is set", async () => {
    const { report } = await status({ secrets: { discordBotToken: "test-discord-bot-value" } });
    expect(report).toMatchObject({ next: "connect", app: null, installUrl: null });
    expect(report.text).toContain("discord-connect");
  });

  it("says the client secret next, once the application is read", async () => {
    const { report } = await status(
      { secrets: { discordBotToken: "test-discord-bot-value" } },
      discordMade,
    );
    expect(report.next).toBe("client_secret");
    expect(report.app).toMatchObject({ applicationId: DISCORD_APP, name: "Console" });
  });

  it.each([
    ["endpoint", { endpointSet: false }, "discord"],
    ["redirect", { redirectSet: false }, "discord-oauth"],
  ] as const)(
    "says %s with the address to paste at Discord's page",
    async (next, patch, endpoint) => {
      const { ctx, report } = await status({}, async (made) => {
        await discordMade(made);
        const [app] = live(made, "discord-apps");
        await made.records(discordApps).update(app?.id ?? "", patch);
      });
      expect(report.next).toBe(next);
      expect(report.text).toContain(await ctx.endpoints.url(endpoint));
    },
  );

  it("says to add the bot, with a link that asks for what it needs and to administer nothing", async () => {
    const { report } = await status({}, discordMade);
    expect(report.next).toBe("install");
    const url = new URL(report.installUrl ?? "");
    expect(`${url.origin}${url.pathname}`).toBe("https://discord.com/oauth2/authorize");
    expect(url.searchParams.get("client_id")).toBe(DISCORD_APP);
    expect(url.searchParams.get("scope")).toBe("bot applications.commands");
    const asked = BigInt(url.searchParams.get("permissions") ?? "0");
    // Administrator, Manage Server, Mention Everyone: none of them.
    expect(asked & ((1n << 3n) | (1n << 5n) | (1n << 17n))).toBe(0n);
    // View Channels, Send Messages, Manage Roles and Manage Channels, which it works with.
    for (const bit of [10n, 11n, 28n, 4n]) {
      expect(asked & (1n << bit)).not.toBe(0n);
    }
  });

  it("says who is to accept a server that waits, by its name", async () => {
    const { report } = await status({}, async (ctx) => {
      await discordServerOf(ctx, { state: "pending", acceptedBy: null, acceptedAt: null });
    });
    expect(report.next).toBe("accept");
    expect(report.text).toContain("Acme");
    expect(report.servers).toMatchObject([{ guildId: GUILD, state: "pending", mayAccept: false }]);
  });

  it("says it is ready once a server is accepted, the connected first and one taken away not at all", async () => {
    const { ctx, discord } = setup({ caller: KEEPER_ADMIN });
    await discordServerOf(ctx, {
      guildId: OTHER_GUILD,
      name: "Waiting",
      state: "pending",
      acceptedBy: null,
    });
    await discordServerOf(ctx);
    await discordServerOf(ctx, { guildId: "300000000000000003", name: "Gone", state: "removed" });
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    await discordLinked(ctx, NURI, DISCORD_AGENT_BOT);
    const report = (await discordStatus.run(ctx, {})) as DiscordStatus;
    expect(report.next).toBe("ready");
    expect(report.servers.map((server) => [server.name, server.state])).toEqual([
      ["Acme", "connected"],
      ["Waiting", "pending"],
    ]);
    expect(report.servers[0]).toMatchObject({
      acceptedBy: { id: JIHYE.id, login: JIHYE.login },
      accounts: "told",
      mayAccept: true,
    });
    expect(report.linked).toEqual({ people: 1, agents: 1 });
    expect(discord.calls).toHaveLength(0);
  });

  describe("where the workspace sends its agents", () => {
    const named = (...ids: string[]): SetupOptions["services"] =>
      ids.map((server) => ({ role: "messenger", service: { kind: "discord", server } }));
    const read = async (services: SetupOptions["services"]) =>
      status({ caller: KEEPER_ADMIN, services }, async (ctx) => {
        await discordServerOf(ctx);
        await discordServerOf(ctx, {
          guildId: OTHER_GUILD,
          name: "Waiting",
          state: "pending",
          acceptedBy: null,
        });
      });

    it("says the accepted server the workspace names, and marks that one alone", async () => {
      const { report } = await read(named(GUILD));
      expect(report.next).toBe("ready");
      expect(report.agentsServer).toEqual({ state: "accepted", elsewhere: [] });
      expect(report.servers.map((server) => [server.guildId, server.ofWorkspace])).toEqual([
        [GUILD, true],
        [OTHER_GUILD, false],
      ]);
      expect(report.text).toBe(
        "Discord is set up. The workspace sends its agent accounts to Acme.",
      );
    });

    it("says the id to write where the workspace names no Discord server", async () => {
      // Another messenger, and Discord named as something else than a messenger, are none.
      const { report } = await read([
        { role: "messenger", service: { kind: "slack", server: GUILD } },
        { role: "identity", service: { kind: "discord", server: GUILD } },
      ]);
      expect(report.next).toBe("ready");
      expect(report.agentsServer).toEqual({ state: "none", elsewhere: [] });
      expect(report.servers.every((server) => !server.ofWorkspace)).toBe(true);
      // The id to write is the accepted server's, and never one that waits.
      expect(report.text).toContain(`(${GUILD})`);
      expect(report.text).not.toContain(OTHER_GUILD);
    });

    it("says so where the workspace names a server that is not accepted here", async () => {
      const unknown = "300000000000000009";
      const { report } = await read(named(OTHER_GUILD, unknown));
      expect(report.next).toBe("ready");
      expect(report.agentsServer).toEqual({
        state: "elsewhere",
        elsewhere: [OTHER_GUILD, unknown],
      });
      // A server that waits is marked as the workspace's, so that whoever accepts it sees why.
      expect(report.servers.map((server) => server.ofWorkspace)).toEqual([false, true]);
      expect(report.text).toContain(`(${OTHER_GUILD}, ${unknown})`);
      expect(report.text).not.toContain("Discord is set up");
      expect(report.text).toContain(`(${GUILD})`);
    });

    it("is accepted where one of several it names is, and names the rest", async () => {
      const { report } = await read(named(OTHER_GUILD, GUILD, OTHER_GUILD));
      expect(report.agentsServer).toEqual({ state: "accepted", elsewhere: [OTHER_GUILD] });
    });

    it("reads twenty of the servers the workspace names, and no more", async () => {
      const many = Array.from(
        { length: 25 },
        (_, at) => `7000000000000000${String(at).padStart(2, "0")}`,
      );
      const { report } = await read(named(...many));
      expect(report.agentsServer.elsewhere).toEqual(many.slice(0, 20));
    });

    it("takes what is no id of Discord's for no server, and says it back to nobody", async () => {
      const hostile = '<img src=x onerror="1">';
      const { report } = await read([
        ...(named(hostile, "9".repeat(5000), "") ?? []),
        { role: "messenger", service: { kind: "discord" } },
      ]);
      expect(report.agentsServer).toEqual({ state: "none", elsewhere: [] });
      expect(JSON.stringify(report)).not.toContain("onerror");
      expect(JSON.stringify(report)).not.toContain("9".repeat(21));
    });

    it("says it in the caller's language", async () => {
      const { ctx } = await read(named(GUILD));
      const ko = (await discordStatus.run(ctx.as(KEEPER_KO), {})) as DiscordStatus;
      expect(ko.text).toBe(
        "Discord 설정이 끝났습니다. 워크스페이스가 에이전트 계정을 보내는 서버: Acme.",
      );
    });
  });

  it("says a server's accounts wait for an administrator, where whoever accepted it is none", async () => {
    const { report } = await status({ people: [MINSU, JIHYE, HANA] }, async (ctx) => {
      await discordServerOf(ctx);
    });
    expect(report.servers[0]).toMatchObject({ accounts: "administrator" });
  });

  it("says a server's accounts are not told, where the capability is off", async () => {
    const { report } = await status(
      { capabilities: DISCORD_ON.filter((one) => one !== "people:accounts") },
      async (ctx) => {
        await discordServerOf(ctx);
      },
    );
    expect(report.servers[0]).toMatchObject({ accounts: "off" });
  });

  it("says what is next in the caller's language", async () => {
    const { ctx } = setup({ caller: KEEPER_KO, secrets: SECRETS });
    const report = (await discordStatus.run(ctx, {})) as DiscordStatus;
    expect(report.text).toMatch(/^연결 페이지에서 또는 `discord-connect`로 /u);
  });

  it("is the keeper's alone", async () => {
    const { ctx } = setup({ caller: calling(MINSU, ["member"]) });
    await expect(discordStatus.run(ctx, {})).rejects.toMatchObject({ code: "forbidden" });
    expect(KEEPER.roles).toEqual(["messenger"]);
  });
});
