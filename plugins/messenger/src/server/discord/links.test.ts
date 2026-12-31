// Whose an account at Discord is, for a person: a link is written by a sign-in at Discord that
// came back to the person who began it, and by nothing else. `discord-link` answers an address
// with a state that is theirs alone, good once and for ten minutes, and a proof key; the endpoint
// `discord-oauth` takes a return only for that person, exchanges the code with the application's
// secret, has the console seal the token and withhold the one that renews it, asks Discord once
// whose the token is, then revokes and forgets it. And the link dropped, by its holder, by
// whoever keeps the messenger, or because the member left; and what each reads of it.
import { createHash } from "node:crypto";
import { type PluginCaller, PluginRefusal } from "@skillcdn/console/plugin";
import type { TestContext } from "@skillcdn/console/plugin/testing";
import { describe, expect, it } from "vitest";
import type { DiscordAccountView, DiscordPeopleReport } from "../../shared/contracts.js";
import {
  discordAccount,
  discordLink,
  discordOauthEndpoint,
  discordPeople,
  discordUnlink,
  hooks,
} from "../index.js";
import {
  AGENT_ROLE,
  AGENTS_CHANNEL,
  BOSS,
  brief,
  CONSOLE,
  calling,
  consoleEvent,
  DISCORD_AGENT_BOT,
  DISCORD_APP,
  DISCORD_MINSU,
  DISCORD_ON,
  discordLinked,
  discordMade,
  discordRefusal,
  discordServerOf,
  fakeDiscord,
  GUILD,
  HANA,
  JIHYE,
  KEEPER,
  live,
  MEMBER_JIHYE,
  MEMBER_MINSU,
  MEMBER_ROLE,
  MINSU,
  NOMAIL,
  NOW,
  NURI,
  OTHER_GUILD,
  PUBLIC_URL,
  setup as plain,
  type SetupOptions,
} from "../test-fakes.js";

const PEOPLE = [MINSU, BOSS, HANA, NOMAIL, NURI];
const setup = (options: SetupOptions = {}) =>
  plain({ capabilities: DISCORD_ON, people: PEOPLE, caller: MEMBER_MINSU, ...options });
const AGENT_NURI = calling(NURI, ["member"]);
const PERSON_TOKEN = "test-person-token-value";
const RENEWING_TOKEN = "test-renewing-token-value";
const ROLE_GIVEN = "PUT /guilds/:id/members/:id/roles/:id";
const ROLE_TAKEN = "DELETE /guilds/:id/members/:id/roles/:id";
const EXCHANGE = "POST /oauth2/token";
const WHOSE = "GET /users/@me";
const REVOKE = "POST /oauth2/token/revoke";

/** A sign-in begun by a member: the state Discord is to carry back, read from the address. */
async function begun(ctx: TestContext, as = MEMBER_MINSU): Promise<string> {
  const result = await discordLink.run(ctx.as(as), {});
  const url = new URL((result.data as { url: string }).url);
  return url.searchParams.get("state") ?? "";
}

/** Discord sending the browser back, to the console signed in as someone: Minsu unless said. */
const returned = (ctx: TestContext, query: Record<string, string>, as?: PluginCaller) =>
  discordOauthEndpoint.run(as === undefined ? ctx : ctx.as(as), {
    method: "GET",
    path: "",
    query,
    headers: {},
    body: "",
  });

/** The key a sign-in begun keeps for its code's exchange. */
const verifierOf = (record: { readonly data: unknown } | undefined): string =>
  String((record?.data as { readonly verifier?: unknown } | undefined)?.verifier);

/** Everything the plugin kept or logged, for what must never be among it. */
const keptBy = (ctx: TestContext): string =>
  JSON.stringify([
    ctx.all("discord-links"),
    ctx.all("discord-states"),
    ctx.all("discord-apps"),
    ctx.logged,
  ]);

describe("discord-link", () => {
  it("answers an address at Discord that asks who one is and no more, with a state and a proof key", async () => {
    const { ctx, discord } = setup();
    await discordMade(ctx);
    const result = await discordLink.run(ctx, {});
    const data = result.data as { linked: boolean; url: string; until: string };
    const url = new URL(data.url);
    const params = Object.fromEntries(url.searchParams);
    expect(`${url.origin}${url.pathname}`).toBe("https://discord.com/oauth2/authorize");
    expect(params).toMatchObject({
      response_type: "code",
      client_id: DISCORD_APP,
      // Who they are, and nothing of their address, their servers or their messages.
      scope: "identify",
      redirect_uri: await ctx.endpoints.url("discord-oauth"),
      code_challenge_method: "S256",
    });
    expect(params.state).toMatch(/^[0-9a-f]{64}$/);
    expect(data).toMatchObject({
      linked: false,
      until: new Date(NOW.getTime() + 10 * 60 * 1000).toISOString(),
    });

    // What is kept opens no return: the state's digest, and the key its challenge was made from.
    const [kept] = live(ctx, "discord-states");
    const state = params.state ?? "";
    expect(kept?.data).toMatchObject({
      personId: MINSU.id,
      digest: createHash("sha256").update(state).digest("hex"),
      until: data.until,
    });
    expect(JSON.stringify(ctx.all("discord-states"))).not.toContain(state);
    const verifier = verifierOf(kept);
    expect(params.code_challenge).toBe(createHash("sha256").update(verifier).digest("base64url"));
    // Nothing is asked of Discord to begin.
    expect(discord.calls).toHaveLength(0);
    expect(result.text).toContain(data.url);
  });

  it("begins one sign-in at a time: an address given before opens nothing any more", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    const first = await begun(ctx);
    const second = await begun(ctx);
    expect(second).not.toBe(first);
    expect(live(ctx, "discord-states")).toHaveLength(1);
    const stale = await returned(ctx, { state: first, code: "code-1" });
    expect(stale.status).toBe(200);
    expect(discord.of(EXCHANGE)).toHaveLength(0);
    expect((await returned(ctx, { state: second, code: "code-1" })).status).toBe(302);
  });

  it("tries the roles again for someone linked already, who joined a server since", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx, { agentsChannelId: AGENTS_CHANNEL });
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    const result = await discordLink.run(ctx, {});
    expect(discord.of(ROLE_GIVEN).map((call) => call.ids)).toEqual([
      [GUILD, DISCORD_MINSU, MEMBER_ROLE],
    ]);
    expect(result.data).toMatchObject({
      linked: true,
      account: { userId: DISCORD_MINSU },
      // The agents' channel is said to an agent account alone.
      servers: [{ guildId: GUILD, role: "given", agentsChannelId: null }],
    });
    expect(live(ctx, "discord-states")).toHaveLength(0);
    expect(result.text).toMatch(/역할을 받았습니다/u);
  });

  it("tells an agent account to link its bot, which signs in nowhere", async () => {
    const { ctx } = setup({ caller: AGENT_NURI });
    await discordMade(ctx);
    await expect(discordLink.run(ctx, {})).rejects.toMatchObject({ code: "agent_account" });
    expect(live(ctx, "discord-states")).toHaveLength(0);
  });

  it.each([
    ["the application is not read", {}, false],
    ["no client secret is set", { secrets: { discordBotToken: "test-discord-bot-value" } }, true],
    ["the console has no address to come back to", { url: null }, true],
  ] as const)("is refused while %s", async (_what, options, made) => {
    const { ctx } = setup(options);
    if (made) {
      await discordMade(ctx);
    }
    await expect(discordLink.run(ctx, {})).rejects.toMatchObject({ code: "not_connected" });
    expect(live(ctx, "discord-states")).toHaveLength(0);
  });

  it("is refused where Discord is off", async () => {
    const { ctx } = plain({ caller: MEMBER_MINSU });
    await expect(discordLink.run(ctx, {})).rejects.toMatchObject({ code: "discord_off" });
  });
});

describe("a sign-in's return", () => {
  it("is a person's endpoint, a member's, read with GET alone", () => {
    expect(discordOauthEndpoint).toMatchObject({
      auth: "person",
      roles: ["member"],
      methods: ["GET"],
    });
  });

  it("links the account Discord says the token is of, says it to the console and gives the server's role", async () => {
    const { ctx, discord, accounts } = setup({
      secrets: {
        discordBotToken: "test-discord-bot-value",
        discordClientSecret: "test-discord-client-value",
        discordUserToken: { [MINSU.id]: PERSON_TOKEN },
      },
    });
    await discordServerOf(ctx);
    const state = await begun(ctx);
    const [kept] = live(ctx, "discord-states");
    const answer = await returned(ctx, { state, code: "code-1" });

    // The code is exchanged with the application's secret, which the console puts in the form.
    const [exchange] = discord.of(EXCHANGE);
    expect(exchange?.path).toBe("/oauth2/token");
    expect(exchange?.headers["content-type"]).toBe("application/x-www-form-urlencoded");
    expect(exchange?.body).toEqual({
      grant_type: "authorization_code",
      code: "code-1",
      redirect_uri: await ctx.endpoints.url("discord-oauth"),
      client_id: DISCORD_APP,
      code_verifier: verifierOf(kept),
    });
    expect(exchange?.secrets).toEqual([{ name: "discordClientSecret", as: "body:client_secret" }]);
    // The token is sealed under the person's id before the plugin reads the answer, to expire by
    // itself; the one that renews it is handed to nobody.
    expect(exchange?.seal).toEqual({
      discordUserToken: { path: "$.access_token", key: MINSU.id, expiresIn: 600 },
    });
    expect(exchange?.withhold).toEqual(["$.refresh_token"]);

    // Used once, as the person's own, then revoked at Discord and forgotten here.
    expect(discord.of(WHOSE).map((call) => call.secrets)).toEqual([
      [{ name: "discordUserToken", key: MINSU.id, as: "bearer" }],
    ]);
    const [revoke] = discord.of(REVOKE);
    expect(revoke?.body).toEqual({ client_id: DISCORD_APP, token_type_hint: "access_token" });
    expect(revoke?.secrets).toEqual([
      { name: "discordUserToken", key: MINSU.id, as: "body:token" },
      { name: "discordClientSecret", as: "body:client_secret" },
    ]);
    expect(await ctx.secrets.has("discordUserToken", MINSU.id)).toBe(false);

    expect(live(ctx, "discord-links").map((link) => link.data)).toMatchObject([
      {
        personId: MINSU.id,
        userId: DISCORD_MINSU,
        name: "Minsu at Discord",
        kind: "person",
        given: [{ guildId: GUILD, roleId: MEMBER_ROLE }],
      },
    ]);
    expect(accounts.kept).toEqual([
      { personId: MINSU.id, messenger: "discord", workspace: GUILD, account: DISCORD_MINSU },
    ]);
    expect(discord.of(ROLE_GIVEN).map((call) => call.ids)).toEqual([
      [GUILD, DISCORD_MINSU, MEMBER_ROLE],
    ]);
    // On to the page of one's account, and no token anywhere the plugin keeps or logs.
    expect(answer).toMatchObject({
      status: 302,
      headers: { location: `${PUBLIC_URL}/plugins/messenger/discord`, "cache-control": "no-store" },
    });
    expect(keptBy(ctx)).not.toContain(PERSON_TOKEN);
    expect(keptBy(ctx)).not.toContain(RENEWING_TOKEN);
  });

  it("is good once: a second return of the same state exchanges nothing", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    const state = await begun(ctx);
    await returned(ctx, { state, code: "code-1" });
    const again = await returned(ctx, { state, code: "code-2" });
    expect(again.status).toBe(200);
    expect(String(again.body)).toMatch(/이미 사용했거나/u);
    expect(discord.of(EXCHANGE)).toHaveLength(1);
  });

  it("opens nothing for someone else: a return another person was led to links nobody", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    const state = await begun(ctx);
    // Whoever is signed in to the console as Jihye opens the address Minsu was given.
    const led = await returned(ctx, { state, code: "code-1" }, MEMBER_JIHYE);
    expect(led.status).toBe(200);
    expect(String(led.body)).toContain("begin again");
    expect(discord.calls).toHaveLength(0);
    expect(live(ctx, "discord-links")).toHaveLength(0);
    // It is still the one it was given to's, who comes back with it.
    expect((await returned(ctx, { state, code: "code-1" })).status).toBe(302);
    expect(live(ctx, "discord-links")[0]?.data).toMatchObject({ personId: MINSU.id });
  });

  it("opens nothing past its ten minutes", async () => {
    let now = NOW;
    const { ctx, discord } = setup({ now: () => now });
    await discordServerOf(ctx);
    const state = await begun(ctx);
    now = new Date(NOW.getTime() + 10 * 60 * 1000);
    expect((await returned(ctx, { state, code: "code-1" })).status).toBe(200);
    expect(discord.of(EXCHANGE)).toHaveLength(0);
    expect(live(ctx, "discord-links")).toHaveLength(0);
  });

  it.each([
    ["no state", {}],
    ["a state nobody was given", { state: "a".repeat(64) }],
    ["a state that is no state", { state: "../../etc" }],
    ["a state far too long", { state: "a".repeat(5000) }],
  ])("opens nothing for %s", async (_what, query) => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    await begun(ctx);
    const answer = await returned(ctx, { ...query, code: "code-1" });
    expect(answer.status).toBe(200);
    expect(discord.calls).toHaveLength(0);
    expect(live(ctx, "discord-links")).toHaveLength(0);
  });

  it("opens nothing for the console itself, which is nobody's sign-in", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    const state = await begun(ctx);
    expect((await returned(ctx, { state, code: "code-1" }, CONSOLE)).status).toBe(200);
    expect(discord.calls).toHaveLength(0);
  });

  it("spends the state and links nobody where the person turned Discord down", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    const state = await begun(ctx);
    const answer = await returned(ctx, { state, error: "access_denied" });
    expect(String(answer.body)).toContain("access_denied");
    expect(discord.calls).toHaveLength(0);
    expect((await returned(ctx, { state, code: "code-1" })).status).toBe(200);
    expect(discord.calls).toHaveLength(0);
  });

  it.each([
    ["Discord refuses the code", { [EXCHANGE]: () => discordRefusal(400, 0) }, {}],
    ["Discord answers no token", { [EXCHANGE]: () => ({ body: { token_type: "Bearer" } }) }, {}],
    ["the console did not seal the token", {}, { sealed: { discordUserToken: "too_long" } }],
  ] as const)(
    "links nobody where %s, and asks whose no token is",
    async (_what, given, options) => {
      const discord = fakeDiscord(given, options);
      const { ctx } = setup({ discord });
      await discordServerOf(ctx);
      const state = await begun(ctx);
      const answer = await returned(ctx, { state, code: "code-1" });
      expect(answer.status).toBe(200);
      expect(discord.of(WHOSE)).toHaveLength(0);
      expect(live(ctx, "discord-links")).toHaveLength(0);
    },
  );

  it.each([
    ["a bot's", () => ({ body: { id: DISCORD_AGENT_BOT, username: "bot", bot: true } })],
    ["nobody's Discord says", () => discordRefusal(401, 0)],
    ["an answer that is no account", () => ({ body: { id: "minsu" } })],
  ])(
    "links nobody where the token is %s, and revokes and forgets it all the same",
    async (_what, reply) => {
      const discord = fakeDiscord({ [WHOSE]: reply });
      const { ctx } = setup({
        discord,
        secrets: {
          discordBotToken: "test-discord-bot-value",
          discordClientSecret: "test-discord-client-value",
          discordUserToken: { [MINSU.id]: PERSON_TOKEN },
        },
      });
      await discordServerOf(ctx);
      const state = await begun(ctx);
      expect((await returned(ctx, { state, code: "code-1" })).status).toBe(200);
      expect(live(ctx, "discord-links")).toHaveLength(0);
      expect(discord.of(REVOKE)).toHaveLength(1);
      expect(await ctx.secrets.has("discordUserToken", MINSU.id)).toBe(false);
    },
  );

  it("links all the same where Discord does not take the revoking, and says so in the log by a code", async () => {
    const discord = fakeDiscord({ [REVOKE]: () => discordRefusal(503, 0) });
    const { ctx } = setup({ discord });
    await discordServerOf(ctx);
    const state = await begun(ctx);
    expect((await returned(ctx, { state, code: "code-1" })).status).toBe(302);
    expect(live(ctx, "discord-links")).toHaveLength(1);
    expect(ctx.logged.map((line) => line.message)).toContain(
      "a person's token was not revoked at Discord",
    );
  });

  it("refuses an account that is another member's already, in the reader's language", async () => {
    const { ctx, accounts } = setup();
    await discordServerOf(ctx);
    await discordLinked(ctx, HANA, DISCORD_MINSU);
    const state = await begun(ctx);
    const answer = await returned(ctx, { state, code: "code-1" });
    expect(answer.status).toBe(200);
    expect(String(answer.body)).toBe("그 Discord 계정은 이미 다른 구성원과 연결되어 있습니다.");
    expect(live(ctx, "discord-links").map((link) => link.data.personId)).toEqual([HANA.id]);
    expect(accounts.kept).toEqual([]);
  });

  it("sends the code as the form's value it is, whatever it holds, and no more than five hundred characters of it", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    const state = await begun(ctx);
    const code = `x&client_id=other&redirect_uri=https://evil.example.test#${"c".repeat(600)}`;
    await returned(ctx, { state, code });
    expect(discord.of(EXCHANGE)[0]?.body).toMatchObject({
      code: code.slice(0, 500),
      client_id: DISCORD_APP,
      redirect_uri: await ctx.endpoints.url("discord-oauth"),
    });
  });

  it("keeps the name Discord says as words, the one shown before the handle, cut to what a record holds", async () => {
    const name = `<@&1> @everyone ${"n".repeat(300)}`;
    const discord = fakeDiscord({
      [WHOSE]: () => ({ body: { id: DISCORD_MINSU, username: "minsu", global_name: name } }),
    });
    const { ctx } = setup({ discord });
    await discordServerOf(ctx);
    await returned(ctx, { state: await begun(ctx), code: "code-1" });
    expect(live(ctx, "discord-links")[0]?.data).toMatchObject({ name: name.slice(0, 200) });
  });

  it("says a link under every server an administrator answers for, joined or not, and under no other", async () => {
    const { ctx, accounts } = setup();
    await discordServerOf(ctx);
    await discordServerOf(ctx, { guildId: OTHER_GUILD, name: "Other" });
    // One that waits, and one whoever accepted is no administrator of.
    await discordServerOf(ctx, {
      guildId: "300000000000000003",
      state: "pending",
      acceptedBy: null,
    });
    await discordServerOf(ctx, { guildId: "300000000000000004", acceptedBy: MINSU.id });
    await returned(ctx, { state: await begun(ctx), code: "code-1" });
    expect(accounts.kept.map((one) => one.workspace).sort()).toEqual([GUILD, OTHER_GUILD]);
  });

  it("links without a word to the console where the capability is off", async () => {
    const { ctx, accounts } = setup({
      capabilities: DISCORD_ON.filter((one) => one !== "people:accounts"),
    });
    await discordServerOf(ctx);
    await returned(ctx, { state: await begun(ctx), code: "code-1" });
    expect(live(ctx, "discord-links")).toHaveLength(1);
    expect(accounts.calls).toEqual([]);
  });
});

describe("discord-unlink", () => {
  const linkedIn = async (options: SetupOptions = {}) => {
    const made = setup(options);
    await discordServerOf(made.ctx);
    await discordLinked(made.ctx, MINSU, DISCORD_MINSU, {
      given: [{ guildId: GUILD, roleId: MEMBER_ROLE }],
    });
    made.accounts.kept.push({
      personId: MINSU.id,
      messenger: "discord",
      workspace: GUILD,
      account: DISCORD_MINSU,
    });
    return made;
  };

  it("drops one's own link: the role taken back, the console told, the record put away", async () => {
    const { ctx, discord, accounts } = await linkedIn();
    const result = await discordUnlink.run(ctx, {});
    expect(discord.of(ROLE_TAKEN).map((call) => call.ids)).toEqual([
      [GUILD, DISCORD_MINSU, MEMBER_ROLE],
    ]);
    expect(accounts.kept).toEqual([]);
    expect(live(ctx, "discord-links")).toHaveLength(0);
    expect(result.data).toEqual({ person: MINSU.id, linked: false, rolesKept: [] });
  });

  it("drops anyone's for whoever keeps the messenger, and nobody else's for a member", async () => {
    const { ctx } = await linkedIn();
    await expect(
      discordUnlink.run(ctx.as(MEMBER_JIHYE), { person: brief(MINSU) }),
    ).rejects.toMatchObject({ code: "forbidden" });
    expect(live(ctx, "discord-links")).toHaveLength(1);
    const result = await discordUnlink.run(ctx.as(KEEPER), { person: brief(MINSU) });
    expect(result.data).toEqual({ person: MINSU.id, linked: false, rolesKept: [] });
    expect(live(ctx, "discord-links")).toHaveLength(0);
  });

  it("says so where nobody is linked", async () => {
    const { ctx } = setup();
    await discordServerOf(ctx);
    await expect(discordUnlink.run(ctx, {})).rejects.toMatchObject({ code: "not_linked" });
  });

  it("drops the link where Discord is off or refuses: what it gave there is the server's to clear", async () => {
    const discord = fakeDiscord({
      [ROLE_TAKEN]: () => {
        throw new PluginRefusal("plugin.forbidden", "outbound:discord.com is not turned on");
      },
    });
    const { ctx, accounts } = await linkedIn({ discord });
    const result = await discordUnlink.run(ctx, {});
    expect(live(ctx, "discord-links")).toHaveLength(0);
    expect(accounts.kept).toEqual([]);
    // The role stays at Discord, which whoever asked is told, by the server's name.
    expect(result.data).toMatchObject({ rolesKept: [GUILD] });
    expect(result.text).toMatch(/\nAcme에서는 .* 직접 거두세요/u);
    expect(ctx.logged.map((line) => line.message)).toContain(
      "a role was not taken back at Discord",
    );
  });

  it("keeps the link where Discord asks to wait, so that the role is taken back on the next try", async () => {
    const discord = fakeDiscord({
      [ROLE_TAKEN]: () => ({ status: 429, body: { retry_after: 3 } }),
    });
    const { ctx } = await linkedIn({ discord });
    await expect(discordUnlink.run(ctx, {})).rejects.toMatchObject({
      code: "rate_limited",
      data: { retryAfterMs: 3000 },
    });
    expect(live(ctx, "discord-links")).toHaveLength(1);
  });
});

describe("a member who was erased", () => {
  const erased = hooks["console:person.erased"];

  it("has everything kept under their id removed, and nobody else's", async () => {
    const { ctx, discord } = setup({ caller: CONSOLE });
    await discordServerOf(ctx);
    await discordLinked(ctx, MINSU, DISCORD_MINSU, {
      given: [{ guildId: GUILD, roleId: MEMBER_ROLE }],
    });
    await discordLinked(ctx, HANA, "600000000000000009");
    for (const person of [MINSU, HANA]) {
      await ctx.records("preferences").create({
        personId: person.id,
        off: [],
        cadence: "daily",
        at: "09:00",
        sentOn: null,
      });
    }
    await erased?.(ctx, consoleEvent("person.erased", { personId: MINSU.id }));
    expect(ctx.all("discord-links").map((link) => link.data.personId)).toEqual([HANA.id]);
    expect(ctx.all("preferences").map((one) => one.data.personId)).toEqual([HANA.id]);
    expect(discord.of(ROLE_TAKEN)).toHaveLength(1);
  });

  it.each([
    ["nothing", undefined],
    ["no id", {}],
    ["an id that is no word", { personId: 4 }],
  ])("touches nothing for an event of %s", async (_what, data) => {
    const { ctx } = setup({ caller: CONSOLE });
    await discordLinked(ctx, HANA, "600000000000000009");
    await erased?.(ctx, consoleEvent("person.erased", data as never));
    expect(live(ctx, "discord-links")).toHaveLength(1);
  });
});

describe("a member who left", () => {
  const left = hooks["console:person.deactivated"];

  it("has their link dropped, with its roles and what the console was told", async () => {
    const { ctx, discord, accounts } = setup({ caller: CONSOLE });
    await discordServerOf(ctx);
    await discordLinked(ctx, MINSU, DISCORD_MINSU, {
      given: [{ guildId: GUILD, roleId: MEMBER_ROLE }],
    });
    await discordLinked(ctx, HANA, "600000000000000009");
    accounts.kept.push({
      personId: MINSU.id,
      messenger: "discord",
      workspace: GUILD,
      account: DISCORD_MINSU,
    });
    await left?.(ctx, consoleEvent("person.deactivated", { login: MINSU.login }));
    expect(live(ctx, "discord-links").map((link) => link.data.personId)).toEqual([HANA.id]);
    expect(discord.of(ROLE_TAKEN)).toHaveLength(1);
    expect(accounts.kept).toEqual([]);
  });

  it.each([
    ["someone the console does not know", { login: "nobody@acme.example" }],
    ["an event that names nobody", {}],
    ["a login that is no word", { login: { $ne: null } }],
  ])("drops nothing for %s", async (_what, data) => {
    const { ctx, discord } = setup({ caller: CONSOLE });
    await discordServerOf(ctx);
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    await left?.(ctx, consoleEvent("person.deactivated", data));
    expect(live(ctx, "discord-links")).toHaveLength(1);
    expect(discord.calls).toHaveLength(0);
  });

  it("asks nothing of Discord where it is off", async () => {
    const { ctx, discord } = plain({ caller: CONSOLE });
    await discordServerOf(ctx);
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    await left?.(ctx, consoleEvent("person.deactivated", { login: MINSU.login }));
    expect(discord.calls).toHaveLength(0);
    expect(live(ctx, "discord-links")).toHaveLength(1);
  });
});

describe("discord-account", () => {
  const read = async (ctx: TestContext) =>
    (await discordAccount.run(ctx, {})) as DiscordAccountView;

  it("says to a person not linked that they can link, and where a role waits for them", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    await discordServerOf(ctx, { guildId: OTHER_GUILD, name: "Other", memberRoleId: null });
    await discordServerOf(ctx, { guildId: "300000000000000003", state: "pending" });
    expect(await read(ctx)).toEqual({
      agentAccount: false,
      ready: true,
      account: null,
      servers: [
        {
          guildId: GUILD,
          name: "Acme",
          role: "waiting",
          agentsChannelId: null,
          inviteUrl: null,
          leaveCommand: false,
        },
        {
          guildId: OTHER_GUILD,
          name: "Other",
          role: "none",
          agentsChannelId: null,
          inviteUrl: null,
          leaveCommand: false,
        },
      ],
    });
    expect(discord.calls).toHaveLength(0);
  });

  it("says the way into a server to a person who is not in it, and to no agent account", async () => {
    const INVITE = "https://discord.gg/acme";
    // Nobody here has joined the server yet, as Discord answers of an account it has no member for.
    const { ctx } = setup({
      discord: fakeDiscord({ "GET /guilds/:id/members/:id": () => discordRefusal(404, 10007) }),
    });
    await discordServerOf(ctx, { inviteUrl: INVITE });
    // Not linked yet: the way in stands beside the server a role waits in.
    expect((await read(ctx)).servers).toMatchObject([{ role: "waiting", inviteUrl: INVITE }]);
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    expect((await read(ctx)).servers).toMatchObject([{ role: "waiting", inviteUrl: INVITE }]);
    // Their agent reads it in words, with the address to open.
    const again = await discordLink.run(ctx, {});
    expect(again.text).toContain(`아직 서버에 없다면 여기로 들어오세요: ${INVITE}`);
    // Once the role is theirs they are in the server, and the words lead nowhere.
    const joined = setup();
    await discordServerOf(joined.ctx, { inviteUrl: INVITE });
    await discordLinked(joined.ctx, MINSU, DISCORD_MINSU);
    expect((await discordLink.run(joined.ctx, {})).text).not.toContain(INVITE);
    // A bot is added to a server and joins by no invite.
    await discordLinked(ctx, NURI, DISCORD_AGENT_BOT, { kind: "agent" });
    const agent = await read(ctx.as(AGENT_NURI));
    expect(agent.servers).toMatchObject([{ inviteUrl: null }]);
    expect(JSON.stringify(agent)).not.toContain("discord.gg");
  });

  it("says where leave is asked for to a person, and to no agent account, whose bot types nothing", async () => {
    const { ctx } = setup();
    await discordServerOf(ctx, { leaveCommand: true });
    await discordServerOf(ctx, { guildId: OTHER_GUILD, name: "Other" });
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    expect((await read(ctx)).servers.map((server) => server.leaveCommand)).toEqual([true, false]);
    expect((await discordLink.run(ctx, {})).text).toContain("/휴가");
    await discordLinked(ctx, NURI, DISCORD_AGENT_BOT, { kind: "agent" });
    const agent = await read(ctx.as(AGENT_NURI));
    expect(agent.servers.map((server) => server.leaveCommand)).toEqual([false, false]);
  });

  it("says one's own account and one's role in each server, and nobody else's", async () => {
    const { ctx } = setup();
    await discordServerOf(ctx, { agentsChannelId: AGENTS_CHANNEL });
    await discordLinked(ctx, MINSU, DISCORD_MINSU, {
      given: [{ guildId: GUILD, roleId: MEMBER_ROLE }],
    });
    await discordLinked(ctx, HANA, "600000000000000009");
    const view = await read(ctx);
    expect(view.account).toEqual({
      userId: DISCORD_MINSU,
      name: MINSU.name,
      linkedAt: NOW.toISOString(),
    });
    expect(view.servers).toEqual([
      {
        guildId: GUILD,
        name: "Acme",
        role: "given",
        agentsChannelId: null,
        inviteUrl: null,
        leaveCommand: false,
      },
    ]);
    expect(JSON.stringify(view)).not.toContain("600000000000000009");
    // Another member reads their own, which is nothing.
    expect((await read(ctx.as(MEMBER_JIHYE))).account).toBeNull();
  });

  it("says the agents' channel to an agent account, whose bot the role is for", async () => {
    const { ctx } = setup({ caller: AGENT_NURI });
    await discordServerOf(ctx, { agentsChannelId: AGENTS_CHANNEL });
    await discordLinked(ctx, NURI, DISCORD_AGENT_BOT, {
      given: [{ guildId: GUILD, roleId: AGENT_ROLE }],
    });
    expect(await read(ctx)).toMatchObject({
      agentAccount: true,
      ready: true,
      servers: [{ guildId: GUILD, role: "given", agentsChannelId: AGENTS_CHANNEL }],
    });
  });

  it("says that nothing can be begun while Discord is not set up", async () => {
    const { ctx } = setup();
    expect(await read(ctx)).toMatchObject({ ready: false, account: null, servers: [] });
    const off = plain({ caller: MEMBER_MINSU });
    await discordMade(off.ctx);
    expect(await read(off.ctx)).toMatchObject({ ready: false });
  });
});

describe("discord-people", () => {
  it("lists who is linked, by name, each with how many of the servers' roles are theirs", async () => {
    const { ctx, discord } = setup({ caller: KEEPER });
    await discordServerOf(ctx);
    await discordServerOf(ctx, { guildId: OTHER_GUILD, name: "Other", agentRoleId: null });
    await discordLinked(ctx, NURI, DISCORD_AGENT_BOT, {
      given: [{ guildId: GUILD, roleId: AGENT_ROLE }],
    });
    await discordLinked(ctx, MINSU, DISCORD_MINSU, {
      given: [{ guildId: GUILD, roleId: MEMBER_ROLE }],
    });
    // Someone who is no longer among the console's people is not listed.
    await discordLinked(
      ctx,
      { ...JIHYE, id: "0199a000-0000-7000-8000-00000000dead" },
      "600000000000000008",
    );
    const report = (await discordPeople.run(ctx, {})) as DiscordPeopleReport;
    expect(report.total).toBe(2);
    expect(report.people).toEqual([
      {
        person: brief(MINSU),
        kind: "person",
        userId: DISCORD_MINSU,
        name: MINSU.name,
        linkedAt: NOW.toISOString(),
        roles: { given: 1, of: 2 },
      },
      {
        person: brief(NURI),
        kind: "agent",
        userId: DISCORD_AGENT_BOT,
        name: NURI.name,
        linkedAt: NOW.toISOString(),
        roles: { given: 1, of: 1 },
      },
    ]);
    expect(discord.calls).toHaveLength(0);
    const one = (await discordPeople.run(ctx, { limit: 1 })) as DiscordPeopleReport;
    expect(one).toMatchObject({ total: 2, people: [{ person: { id: MINSU.id } }] });
  });

  it("lists who is asked to link and has not, people first, and nobody who left", async () => {
    const gone = { ...NOMAIL, status: "deactivated" as const };
    const { ctx } = setup({ caller: KEEPER, people: [MINSU, BOSS, HANA, gone, NURI] });
    await discordServerOf(ctx);
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    const report = (await discordPeople.run(ctx, {})) as DiscordPeopleReport;
    // What it says of each is their name and their login, as the linked are said, and no more.
    expect(report.unlinked).toEqual([
      { person: brief(BOSS), kind: "person" },
      { person: brief(HANA), kind: "person" },
      { person: brief(NURI), kind: "agent" },
    ]);
    expect(report.unlinkedTotal).toBe(3);
    // The same bound as the linked: what is left out is counted.
    const one = (await discordPeople.run(ctx, { limit: 1 })) as DiscordPeopleReport;
    expect(one).toMatchObject({ unlinked: [{ person: { id: BOSS.id } }], unlinkedTotal: 3 });
  });

  it("lists as not linked only whom the front page asks: nobody of a kind that cannot link", async () => {
    // No server names anything for agent accounts: none of them is asked, and none is listed.
    const people = setup({ caller: KEEPER });
    await discordServerOf(people.ctx, { agentRoleId: null });
    const report = (await discordPeople.run(people.ctx, {})) as DiscordPeopleReport;
    expect(report.unlinked.map((one) => one.kind)).toEqual([
      "person",
      "person",
      "person",
      "person",
    ]);
    // No server accepted: nobody can link, and nobody is behind.
    const waiting = setup({ caller: KEEPER });
    await discordServerOf(waiting.ctx, { state: "pending" });
    expect(await discordPeople.run(waiting.ctx, {})).toMatchObject({
      unlinked: [],
      unlinkedTotal: 0,
    });
  });

  it("is the keeper's alone", async () => {
    const { ctx } = setup();
    await discordServerOf(ctx);
    await expect(discordPeople.run(ctx, {})).rejects.toMatchObject({ code: "forbidden" });
  });
});
