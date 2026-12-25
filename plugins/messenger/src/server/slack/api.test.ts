// A call of Slack's Web API and what its answer is read as: Slack asking to wait, for as long as
// it says and within bounds; an answer that is no answer of Slack's; a refusal by Slack's own code;
// and the bot's token moved under its workspace where the console holds it from before, and there
// alone.
import { PluginRefusal } from "@skillcdn/console/plugin";
import { describe, expect, it } from "vitest";
import { fakeSlack, type SlackReply, setup, TEAM } from "../test-fakes.js";
import { bot, slack as call } from "./api.js";

/** A Slack that answers `auth.test` so, and what the call of it came to. */
function answering(reply: SlackReply) {
  const slack = fakeSlack({ "auth.test": () => reply });
  const { ctx } = setup({ slack });
  return call(ctx, "auth.test", {}, bot(TEAM));
}

describe("a call of Slack's", () => {
  it.each([
    [{ "retry-after": "7" }, 7],
    [{ "Retry-After": "7" }, 7],
    [{ "retry-after": "3600" }, 3600],
    [{ "retry-after": "3601" }, 3600],
    [{ "retry-after": "0" }, 60],
    [{ "retry-after": "-7" }, 60],
    [{ "retry-after": "soon" }, 60],
    [{}, 60],
  ])("hands the console the wait Slack asks for with %o: %i seconds", async (headers, seconds) => {
    await expect(answering({ status: 429, headers, body: {} })).rejects.toMatchObject({
      code: "rate_limited",
      data: { retryAfterMs: seconds * 1000 },
    });
  });

  it.each([
    ["a page of a proxy's", 502, "<html>Bad gateway</html>", "http_502"],
    ["nothing", 200, "", "http_200"],
    ["a list", 200, [], "http_200"],
    ["no object", 200, "null", "http_200"],
    ["an object that says neither yes nor no", 200, {}, "unknown_error"],
    ["a yes that is none", 200, { ok: "true" }, "unknown_error"],
    ["a refusal with no code", 200, { ok: false, error: { $ne: "" } }, "unknown_error"],
    ["a refusal", 200, { ok: false, error: "channel_not_found" }, "channel_not_found"],
    ["a code past any of Slack's", 200, { ok: false, error: "x".repeat(81) }, "x".repeat(80)],
  ])("reads %s as a refusal", async (_what, status, body, code) => {
    await expect(answering({ status, headers: {}, body })).rejects.toMatchObject({
      name: "SlackError",
      method: "auth.test",
      code,
    });
  });
});

describe("the bot's token of a workspace", () => {
  /** A Slack the console reaches once, refusing the first call with the refusal given. */
  function refusedOnce(refusal: PluginRefusal) {
    let refused = false;
    const slack = fakeSlack({
      "auth.test": () => {
        if (!refused) {
          refused = true;
          throw refusal;
        }
        return { ok: true };
      },
    });
    return setup({ slack, secrets: { slackBotToken: "kept-before-keys" } });
  }

  it("is moved under its workspace where the console holds it from before it was kept by one", async () => {
    const { ctx, slack } = refusedOnce(
      new PluginRefusal("plugin.secret_unset", "slackBotToken holds no value to use", {
        secret: "slackBotToken",
      }),
    );
    await call(ctx, "auth.test", {}, bot(TEAM));
    expect(slack.of("auth.test")).toHaveLength(2);
    expect(await ctx.secrets.has("slackBotToken", TEAM)).toBe(true);
  });

  it.each([
    ["plugin.forbidden", "outbound:slack.com is not turned on"],
    // What a console of before 0.8.1 said of a secret with no value: no longer read as one.
    ["plugin.forbidden", "the secret slackBotToken is not set"],
    ["plugin.timeout", "the call took over ten seconds"],
  ])(
    "stays where it is, and the call is made once, where the console refuses with %s",
    async (code, message) => {
      const { ctx, slack } = refusedOnce(new PluginRefusal(code, message));
      await expect(call(ctx, "auth.test", {}, bot(TEAM))).rejects.toMatchObject({ code });
      expect(slack.of("auth.test")).toHaveLength(1);
      expect(await ctx.secrets.has("slackBotToken", TEAM)).toBe(false);
    },
  );
});
