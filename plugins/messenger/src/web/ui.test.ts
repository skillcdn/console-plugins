// An instant on the pages, by the console's one rule: the year only where it is not this one; and
// a page drawn again after a command of its own.
import type { PluginFrame } from "@skillcdn/console/plugin/web";
import { describe, expect, it, vi } from "vitest";
import { inOrder, itemOf } from "./pages/broken.js";
import { DASH, dateTimeIn, faceClass, pieces, runCommand, runInPlace, watch } from "./ui.js";
import { wordsFor } from "./words.js";

// Built from the parts of the clock that runs the test, so that the hour reads the same anywhere.
const now = new Date(2026, 10, 17, 9, 0);
const thisYear = new Date(2026, 10, 16, 14, 4).toISOString();
const nextYear = new Date(2027, 1, 6, 9, 30).toISOString();

describe("an instant as the pages write it", () => {
  it("leaves the year out of an instant of this year", () => {
    expect(dateTimeIn("ko", now)(thisYear)).toBe("11월 16일 오후 2:04");
    expect(dateTimeIn("en", now)(thisYear)).toBe("Nov 16, 2:04 PM");
  });

  it("says the year of an instant of another year", () => {
    expect(dateTimeIn("ko", now)(nextYear)).toBe("2027년 2월 6일 오전 9:30");
    expect(dateTimeIn("en", now)(nextYear)).toBe("Feb 6, 2027, 9:30 AM");
  });

  it("writes a dash for none, and what it was given for what is no instant", () => {
    expect(dateTimeIn("ko", now)(null)).toBe(DASH);
    expect(dateTimeIn("ko", now)("soon")).toBe("soon");
  });

  it("reads a language it does not know as English", () => {
    expect(dateTimeIn("not a tag", now)(thisYear)).toBe("Nov 16, 2:04 PM");
  });
});

describe("a sentence of the module's on a page", () => {
  it("draws what stands between backticks as code, and no backtick", () => {
    expect(pieces("Paste it, then run `discord-connect`.")).toEqual([
      { text: "Paste it, then run ", code: false },
      { text: "discord-connect", code: true },
      { text: ".", code: false },
    ]);
    expect(pieces("`a` and `b`").filter((one) => one.code)).toEqual([
      { text: "a", code: true },
      { text: "b", code: true },
    ]);
  });

  it("leaves a sentence without any, and one left open, as they are written", () => {
    expect(pieces("Nothing to do.")).toEqual([{ text: "Nothing to do.", code: false }]);
    expect(pieces("Run `this` or `that")).toEqual([
      { text: "Run ", code: false },
      { text: "this", code: true },
      { text: " or `that", code: false },
    ]);
  });
});

describe("a capability an administrator is asked to turn on", () => {
  it("is named as the console's settings page names it, with its code beside it", () => {
    expect(wordsFor("en").connection.hrHint.no_capability).toContain('"Plugin hr" (plugins:hr)');
    expect(wordsFor("ko").connection.hrHint.no_capability).toContain(
      '"플러그인 hr 호출"(plugins:hr)',
    );
  });
});

describe("a delivery's note of a step asked", () => {
  it.each([
    ["thread", "The conversation is begun and the step asked."],
    ["next_step", "The step is closed and the next asked."],
    ["cancel_asked", "The cancellation is asked in the thread."],
  ] as const)(
    "says how many who decide the step passed over, and nothing of none: %s",
    (code, said) => {
      const note = wordsFor("en").activity.notes[code];
      expect(note("")).toBe(said);
      expect(note("1")).toBe(
        `${said} 1 more who decides was not asked in Slack: the console asks them.`,
      );
      expect(note("13")).toBe(
        `${said} 13 more who decide were not asked in Slack: the console asks them.`,
      );
      expect(wordsFor("ko").activity.notes[code]("")).not.toContain("결재자");
      expect(wordsFor("ko").activity.notes[code]("13")).toContain(
        "결재자 13명은 Slack에서 묻지 않았고, 콘솔에서 묻습니다.",
      );
    },
  );
});

describe("a face that is a picture", () => {
  it.each([
    ["person", "sc-avatar sc-avatar-sm avatar"],
    ["agent", "sc-avatar sc-avatar-sm sc-avatar-drawn avatar"],
  ] as const)(
    "is round for a person and the console's soft square for an agent account: %s",
    (kind, classes) => {
      expect(faceClass("sm", kind)).toBe(classes);
    },
  );
});

describe("a page that hears of a change", () => {
  it("is drawn again once for a burst of them, of its records, its commands or the plugin's own events", () => {
    vi.useFakeTimers();
    try {
      let heard: readonly string[] = [];
      let say: () => void = () => undefined;
      const frame = {
        onEvent: (kinds: readonly string[], handler: () => void) => {
          heard = kinds;
          say = handler;
          return () => undefined;
        },
      } as unknown as PluginFrame;
      let drawn = 0;
      watch(frame, async () => {
        drawn += 1;
      });
      expect(heard).toEqual(["records", "command", "plugin"]);
      say();
      vi.advanceTimersByTime(149);
      say();
      vi.advanceTimersByTime(149);
      expect(drawn).toBe(0);
      vi.advanceTimersByTime(1);
      expect(drawn).toBe(1);
      vi.advanceTimersByTime(1000);
      expect(drawn).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("a command a page runs", () => {
  // A page outside a project hears no event of a command, so the frame here says none.
  const told: string[] = [];
  let answer: () => Promise<{ readonly text: string }> = async () => ({ text: "done" });
  const frame = {
    command: async (name: string) => {
      told.push(name);
      return answer();
    },
    onEvent: () => () => undefined,
  } as unknown as PluginFrame;
  const trigger = () => ({ disabled: false }) as unknown as HTMLButtonElement;
  const line = () =>
    ({ textContent: "", className: "", dataset: {}, isConnected: true }) as unknown as HTMLElement;
  const words = wordsFor("en");

  it("draws the page again where it went through, and says the answer", async () => {
    let drawn = 0;
    watch(frame, async () => {
      drawn += 1;
    });
    const status = line();
    expect(await runCommand(frame, trigger(), status, words, "notify")).toEqual({ text: "done" });
    expect(drawn).toBe(1);
    expect(status.textContent).toBe("done");
  });

  it("draws nothing again where it was refused, the refusal left to be read", async () => {
    let drawn = 0;
    watch(frame, async () => {
      drawn += 1;
    });
    answer = async () => {
      throw new Error("The time is HH:MM.");
    };
    const status = line();
    expect(await runCommand(frame, trigger(), status, words, "notify")).toBeNull();
    expect(drawn).toBe(0);
    expect(status.textContent).toBe("The time is HH:MM.");
    answer = async () => ({ text: "done" });
  });

  it("leaves the page as it stands where the command changes nothing on it", async () => {
    let drawn = 0;
    watch(frame, async () => {
      drawn += 1;
    });
    const status = line();
    await runInPlace(frame, trigger(), status, words, "slack-test");
    expect(drawn).toBe(0);
    expect(status.textContent).toBe("done");
  });
});

describe("the connection the page is opened on", () => {
  it.each([
    [undefined, null],
    ["", null],
    ["/", null],
    ["/slack-T0TEST01", "slack-T0TEST01"],
    ["/discord-300000000000000001/more", "discord-300000000000000001"],
    ["/slack%2DT0TEST01", "slack-T0TEST01"],
    ["/%E0%A4%A", null],
  ])("reads the item of %s", (path, item) => {
    expect(itemOf(path)).toBe(item);
  });

  it("puts the one it names first, and leaves the others as they broke", () => {
    const broken = ["slack-A", "discord", "slack-B"].map((item) => ({
      item,
      id: null,
      name: item,
      since: "2026-11-09T01:00:00.000Z",
      why: "token" as const,
      text: "",
    }));
    const items = (opened: string | null) => inOrder(broken, opened).map((one) => one.item);
    expect(items("discord")).toEqual(["discord", "slack-A", "slack-B"]);
    expect(items(null)).toEqual(["slack-A", "discord", "slack-B"]);
    expect(items("slack-gone")).toEqual(["slack-A", "discord", "slack-B"]);
  });
});
