// The endpoint Discord posts to. A request is taken only where its signature holds with the
// application's public key, over the timestamp and the body as they were sent, and is not old:
// anything else is answered 401 before a word of it is read. It answers Discord's check of the
// address, and `/link`: to whoever typed it and nobody else, where to link their account, or,
// linked already, the server's role given now. It answers the request and writes nothing besides.
import type { TestContext } from "@skillcdn/console/plugin/testing";
import { describe, expect, it } from "vitest";
import { discordEndpoint } from "../index.js";
import {
  BOSS,
  CONSOLE,
  DISCORD_MINSU,
  DISCORD_ON,
  discordLinked,
  discordMade,
  discordRefusal,
  discordServerOf,
  fakeDiscord,
  GUILD,
  HANA,
  live,
  MEMBER_ROLE,
  MINSU,
  NOW,
  NURI,
  OTHER_GUILD,
  PUBLIC_URL,
  setup as plain,
  type SetupOptions,
  signedInteraction,
  strangerKey,
} from "../test-fakes.js";

const setup = (options: SetupOptions = {}) =>
  plain({
    capabilities: DISCORD_ON,
    people: [MINSU, BOSS, HANA, NURI],
    caller: CONSOLE,
    ...options,
  });
const ROLE_GIVEN = "PUT /guilds/:id/members/:id/roles/:id";
const PAGE = `${PUBLIC_URL}/plugins/messenger/discord`;
const PING = { type: 1 };
/** `/link` as Discord sends it from a server, typed by Minsu's account unless said. */
const link = (more: Record<string, unknown> = {}) => ({
  type: 2,
  guild_id: GUILD,
  locale: "en-US",
  member: { user: { id: DISCORD_MINSU } },
  data: { name: "link" },
  ...more,
});
type Request = Omit<ReturnType<typeof signedInteraction>, "headers"> & {
  readonly headers: Readonly<Record<string, string>>;
};
const sent = (ctx: TestContext, request: Request) => discordEndpoint.run(ctx, request);
const saidTo = (answer: Awaited<ReturnType<typeof sent>>): string =>
  String((answer.body as { data?: { content?: unknown } } | undefined)?.data?.content);

describe("what Discord sends", () => {
  it("comes to a webhook's endpoint that takes a POST and reads the two headers Discord signs with", () => {
    expect(discordEndpoint).toMatchObject({
      auth: "webhook",
      methods: ["POST"],
      headers: ["x-signature-ed25519", "x-signature-timestamp"],
    });
  });

  it("is answered when it checks that the address answers", async () => {
    const { ctx, discord } = setup();
    await discordMade(ctx);
    expect(await sent(ctx, signedInteraction(PING))).toEqual({
      status: 200,
      headers: { "content-type": "application/json" },
      body: { type: 1 },
    });
    expect(discord.calls).toHaveLength(0);
  });

  it.each([
    ["signed with another key", () => signedInteraction(link(), { key: strangerKey() })],
    [
      "whose body is not the one signed",
      () => ({ ...signedInteraction(PING), body: JSON.stringify(link()) }),
    ],
    [
      "whose timestamp is not the one signed",
      () => {
        const request = signedInteraction(link());
        return {
          ...request,
          headers: {
            ...request.headers,
            "x-signature-timestamp": String(Math.floor(NOW.getTime() / 1000) + 1),
          },
        };
      },
    ],
    [
      "signed six minutes ago",
      () => signedInteraction(link(), { at: new Date(NOW.getTime() - 6 * 60 * 1000) }),
    ],
    [
      "signed six minutes ahead",
      () => signedInteraction(link(), { at: new Date(NOW.getTime() + 6 * 60 * 1000) }),
    ],
    ["with a signature that is no signature", () => signedInteraction(link(), { signature: "zz" })],
    [
      "with a signature of the wrong length",
      () => signedInteraction(link(), { signature: "ab".repeat(63) }),
    ],
    ["with no signature at all", () => ({ ...signedInteraction(link()), headers: {} })],
  ])("is refused with 401 %s, and nothing of it is read", async (_what, request) => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    const before = JSON.stringify(ctx.all("discord-links"));
    expect(await sent(ctx, request())).toEqual({
      status: 401,
      headers: { "content-type": "application/json" },
      body: { error: "invalid_signature" },
    });
    expect(discord.calls).toHaveLength(0);
    expect(JSON.stringify(ctx.all("discord-links"))).toBe(before);
  });

  it("is refused with 401 before the application is read, whatever it is signed with", async () => {
    const { ctx } = setup();
    expect((await sent(ctx, signedInteraction(PING))).status).toBe(401);
  });

  it.each([
    ["words", "link me"],
    ["a list", [1, 2]],
    ["a kind that is no number", { type: "PING" }],
    ["an account whose id is no id", link({ member: { user: { id: "../@me" } } })],
    ["a command whose name is far too long", link({ data: { name: "l".repeat(500) } })],
  ])("is answered 400 where what was signed is %s", async (_what, payload) => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    expect(await sent(ctx, signedInteraction(payload))).toMatchObject({
      status: 400,
      body: { error: "no_interaction" },
    });
    expect(discord.calls).toHaveLength(0);
  });
});

describe("/link", () => {
  it("tells whoever typed it, alone, where to link their account on the console", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    const answer = await sent(ctx, signedInteraction(link()));
    expect(answer).toMatchObject({
      status: 200,
      body: { type: 4, data: { flags: 64, allowed_mentions: { parse: [] } } },
    });
    expect(saidTo(answer)).toContain(PAGE);
    // Nothing is linked from Discord's side: the sign-in begins on the console, as oneself.
    expect(live(ctx, "discord-links")).toHaveLength(0);
    expect(live(ctx, "discord-states")).toHaveLength(0);
    expect(discord.calls).toHaveLength(0);
  });

  it("answers in the language Discord says its reader reads", async () => {
    const { ctx } = setup();
    await discordServerOf(ctx);
    const answer = await sent(ctx, signedInteraction(link({ locale: "ko" })));
    expect(saidTo(answer)).toMatch(/^이 계정은 아직 콘솔과 연결되지 않았습니다/u);
  });

  it("names the page where the console has no address to say", async () => {
    const { ctx } = setup({ url: null });
    await discordServerOf(ctx);
    expect(saidTo(await sent(ctx, signedInteraction(link())))).toContain("My Discord account");
  });

  it("gives someone linked the server's role now, and says it is theirs", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    const answer = await sent(ctx, signedInteraction(link()));
    expect(discord.of(ROLE_GIVEN).map((call) => call.ids)).toEqual([
      [GUILD, DISCORD_MINSU, MEMBER_ROLE],
    ]);
    expect(saidTo(answer)).toContain("this server's role is yours");
    expect(live(ctx, "discord-links")[0]?.data.given).toEqual([
      { guildId: GUILD, roleId: MEMBER_ROLE },
    ]);
    // Asked again, there is nothing left to give.
    await sent(ctx, signedInteraction(link()));
    expect(discord.of(ROLE_GIVEN)).toHaveLength(1);
  });

  it("says the role could not be given where the bot may not, and notes it on the server", async () => {
    const discord = fakeDiscord({ [ROLE_GIVEN]: () => discordRefusal(403, 50013) });
    const { ctx } = setup({ discord });
    await discordServerOf(ctx);
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    const answer = await sent(ctx, signedInteraction(link()));
    expect(saidTo(answer)).toContain("could not be given yet");
    expect(live(ctx, "discord-servers")[0]?.data.problem).toBe("role_order");
  });

  it("gives the role again to who left the server and came back, and touches no other server", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx);
    await discordServerOf(ctx, { guildId: OTHER_GUILD });
    await discordLinked(ctx, MINSU, DISCORD_MINSU, {
      given: [{ guildId: GUILD, roleId: MEMBER_ROLE }],
    });
    expect(saidTo(await sent(ctx, signedInteraction(link())))).toContain("role is yours");
    expect(discord.of(ROLE_GIVEN).map((call) => call.ids[0])).toEqual([GUILD]);
  });

  it("says a server names no role, and that the account is linked, where there is none to give", async () => {
    const { ctx, discord } = setup();
    await discordServerOf(ctx, { memberRoleId: null });
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    expect(saidTo(await sent(ctx, signedInteraction(link())))).toContain("names no role");
    expect(discord.calls).toHaveLength(0);
  });

  it.each([
    ["a server nobody accepted", { guild_id: OTHER_GUILD }],
    [
      "a conversation with the bot",
      { guild_id: undefined, member: undefined, user: { id: DISCORD_MINSU } },
    ],
  ])("says only that the account is linked, typed in %s", async (_what, more) => {
    const { ctx } = setup();
    await discordServerOf(ctx);
    await discordServerOf(ctx, { guildId: OTHER_GUILD, state: "pending" });
    await discordLinked(ctx, MINSU, DISCORD_MINSU, {
      given: [{ guildId: GUILD, roleId: MEMBER_ROLE }],
    });
    expect(saidTo(await sent(ctx, signedInteraction(link(more))))).toBe(
      "Your account here is linked to the console.",
    );
  });

  it("says it did not go through where Discord asks to wait, and leaves the link as it was", async () => {
    const discord = fakeDiscord({
      [ROLE_GIVEN]: () => ({ status: 429, body: { retry_after: 2 } }),
    });
    const { ctx } = setup({ discord });
    await discordServerOf(ctx);
    await discordLinked(ctx, MINSU, DISCORD_MINSU);
    const answer = await sent(ctx, signedInteraction(link()));
    expect(answer.status).toBe(200);
    expect(saidTo(answer)).toContain("did not go through");
    expect(live(ctx, "discord-links")[0]?.data.given).toEqual([]);
  });

  it.each([
    ["another command", link({ data: { name: "unlink" } })],
    ["a button pressed", { ...link(), type: 3, data: { name: "link" } }],
    ["a command with no name", link({ data: {} })],
  ])(
    "answers %s that it has nothing by that name, to its presser alone",
    async (_what, payload) => {
      const { ctx, discord } = setup();
      await discordServerOf(ctx);
      await discordLinked(ctx, MINSU, DISCORD_MINSU);
      const answer = await sent(ctx, signedInteraction(payload));
      expect(answer).toMatchObject({ status: 200, body: { type: 4, data: { flags: 64 } } });
      expect(saidTo(answer)).toContain("nothing by that name");
      expect(discord.calls).toHaveLength(0);
    },
  );
});
