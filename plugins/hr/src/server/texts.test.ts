import { textProblem } from "@skillcdn/console/api";
import { describe, expect, it } from "vitest";
import { requests } from "./collections.js";
import {
  adjust,
  announcement,
  announcementPicture,
  api,
  cancel,
  enroll,
  onPersonDeactivated,
  request,
  reverse,
  setup,
  type,
} from "./index.js";
import {
  ALICE,
  answered,
  BOB,
  board,
  CONSOLE,
  chain,
  consoleEvent,
  contextWith,
  everyone,
  idIn,
  KO_ALICE,
  KO_HR,
  korea,
  lineWith,
  MANAGER,
  personOf,
  pluginFor,
  restPerson,
  stored,
} from "./test-fakes.js";
import { asLine, asText } from "./texts.js";

/** A space of no width, which a reader does not see. */
const UNSEEN = "\u200B";
/** A family, one picture joined from three: a text takes it, a line does not. */
const FAMILY = "\u{1F468}\u200D\u{1F469}\u200D\u{1F467}";

describe("a text hidden from the event", () => {
  it("is refused for a character that does not show, by every command that takes one, and nothing is written", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard);
    await enroll.run(ctx, { person: personOf(BOB), leave: "on", "hired-on": "2025-03-15" });
    const waiting = await request.run(ctx.as(ALICE), { from: "2026-11-10" });
    const given = await adjust.run(ctx, { person: personOf(BOB), days: 1, note: "A gift" });
    const drafted = await announcement.run(ctx, { title: "Party", body: "On Friday." });
    const before = {
      requests: ctx.all("requests").length,
      ledger: ctx.all("ledger").length,
      announcements: JSON.stringify(ctx.all("announcements")),
      people: JSON.stringify(ctx.all("people")),
      asks: theBoard.asks.count,
    };
    const hidden = `A day${UNSEEN} off`;
    const picture = { handle: "h", name: "a.png", type: "image/png", bytes: 10 };
    const refused: [string, string, Promise<unknown>][] = [
      ["request", "reason", request.run(ctx.as(ALICE), { from: "2026-11-11", reason: hidden })],
      ["cancel", "reason", cancel.run(ctx.as(ALICE), { id: idIn(waiting), reason: hidden })],
      ["adjust", "note", adjust.run(ctx, { person: personOf(BOB), days: 1, note: hidden })],
      ["enroll", "note", enroll.run(ctx, { person: personOf(BOB), note: hidden })],
      ["reverse", "note", reverse.run(ctx, { line: idIn(given), note: hidden })],
      ["announcement", "title", announcement.run(ctx, { title: hidden, body: "On Friday." })],
      ["announcement", "body", announcement.run(ctx, { id: idIn(drafted), body: hidden })],
      [
        "announcement-picture",
        "alt",
        announcementPicture.run(ctx, { id: idIn(drafted), picture, alt: hidden }),
      ],
    ];
    for (const [command, field, call] of refused) {
      await expect(call, `${command} --${field}`).rejects.toMatchObject({
        code: "hidden_character",
        message: expect.stringContaining("U+200B, at character 6."),
        data: { character: { codePoint: "U+200B", line: 1, at: 6, field } },
      });
    }
    expect(ctx.all("requests")).toHaveLength(before.requests);
    expect(ctx.all("ledger")).toHaveLength(before.ledger);
    expect(JSON.stringify(ctx.all("announcements"))).toBe(before.announcements);
    expect(JSON.stringify(ctx.all("people"))).toBe(before.people);
    expect(theBoard.asks.count).toBe(before.asks);
    expect(stored(ctx).state).toBe("requested");
  });

  it("names the text, the character and its place in the caller's language, the line where the text has several", async () => {
    const ctx = await korea(board());
    await expect(
      request.run(ctx.as(ALICE), { from: "2026-11-10", reason: `Rest${UNSEEN}` }),
    ).rejects.toMatchObject({
      message:
        "The reason holds a character that does not show, U+200B, at character 5. Take it out and send it again.",
    });
    await expect(
      request.run(ctx.as(KO_ALICE), { from: "2026-11-10", reason: `휴식${UNSEEN}` }),
    ).rejects.toMatchObject({
      message:
        "사유에 보이지 않는 문자(U+200B)가 있습니다. 3번째 글자입니다. 지우고 다시 보내 주세요.",
    });
    // A tag belongs to the letter before it, and is said at that letter's place.
    const body = `We meet.\n\nBring\u{E0041} a friend.`;
    await expect(announcement.run(ctx, { title: "Party", body })).rejects.toMatchObject({
      message:
        "The text holds a character that does not show, U+E0041, at character 5 of line 3. Take it out and send it again.",
      data: { character: { line: 3, field: "body" } },
    });
    await expect(announcement.run(ctx.as(KO_HR), { title: "Party", body })).rejects.toMatchObject({
      message:
        "본문에 보이지 않는 문자(U+E0041)가 있습니다. 3번째 줄의 5번째 글자입니다. 지우고 다시 보내 주세요.",
    });
  });

  it("is refused the same to another plugin that asks for a person", async () => {
    const ctx = await korea(board());
    const forAlice = pluginFor(KO_ALICE);
    await expect(
      api.request.run(ctx.as(forAlice), { from: "2026-11-10", reason: `쉼${UNSEEN}` }),
    ).rejects.toMatchObject({
      code: "hidden_character",
      message: expect.stringContaining("사유에 보이지 않는 문자(U+200B)"),
    });
    const made = (await api.request.run(ctx.as(forAlice), { from: "2026-11-10" })) as {
      request: { id: string };
    };
    await expect(
      api.cancel.run(ctx.as(forAlice), { id: made.request.id, reason: `그만${UNSEEN}` }),
    ).rejects.toMatchObject({ code: "hidden_character" });
    expect(stored(ctx).state).toBe("requested");
  });

  it("takes what a text takes: a tab, a line of an announcement, an emoji joined from several", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard);
    const made = await request.run(ctx.as(ALICE), {
      from: "2026-11-10",
      reason: `With\tthe family ${FAMILY}`,
    });
    expect(stored(ctx).reason).toBe(`With\tthe family ${FAMILY}`);
    expect(theBoard.decisions.get(made.waiting ?? "")?.body).toContain(`family ${FAMILY}`);
    const drafted = await announcement.run(ctx, {
      title: `The ${FAMILY} day`,
      body: `- one\n-\ttwo ${FAMILY}`,
    });
    expect(ctx.all("announcements").find((record) => record.id === idIn(drafted))?.data.title).toBe(
      `The ${FAMILY} day`,
    );
  });
});

describe("what HR writes on the board", () => {
  it("asks for leave of a kind named with a tab or a joined emoji, its question a line of the board's", async () => {
    const theBoard = board();
    const ctx = await korea(theBoard);
    await type.run(ctx, {
      key: "famday",
      name: [`en=Family ${FAMILY}\tday`, `ko=가족 ${FAMILY}\t날`],
      balance: "none",
    });
    const made = await request.run(ctx.as(ALICE), { from: "2026-11-10", type: "famday" });
    const decision = theBoard.decisions.get(made.waiting ?? "");
    expect(decision?.question).toContain("Family \u{1F468}\u{1F469}\u{1F467} day");
    expect(textProblem(decision?.question ?? "", "line")).toBeUndefined();
    // The body is a text, and says the kind as HR named it, on one line.
    expect(decision?.body).toContain(`Family ${FAMILY} day`);
    expect(stored(ctx).state).toBe("requested");
  });

  it("raises the next step of a request whose reason was written before the console held texts to its rule", async () => {
    const theBoard = board();
    const ctx = await korea(
      theBoard,
      {
        line: lineWith([
          { sources: ["manager"], people: [], mode: "any" },
          { sources: ["manager"], people: [], mode: "any" },
        ]),
      },
      chain(),
    );
    const made = await request.run(ctx.as(ALICE), { from: "2026-11-10", reason: "Moving" });
    await ctx.records(requests).update(idIn(made), { reason: `Mov${UNSEEN}ing\u0000 house` });
    theBoard.answer(made.waiting ?? "", "approve", MANAGER);
    await answered(ctx, made.waiting ?? "");
    const second = theBoard.decisions.get(stored(ctx).decisionId ?? "");
    expect(second?.id).not.toBe(made.waiting);
    expect(second?.body).toContain("Moving house");
    // What is kept stays as it was written.
    expect(stored(ctx).reason).toBe(`Mov${UNSEEN}ing\u0000 house`);
  });

  it("writes the task for someone who left though their name is no line", async () => {
    const theBoard = board();
    const people = everyone();
    const ctx = contextWith(theBoard, people);
    await setup.run(ctx, { country: "kr" });
    await enroll.run(ctx, { person: personOf(BOB), leave: "on", "hired-on": "2024-01-10" });
    people[3] = restPerson(BOB, { status: "deactivated", name: `Bob\t${FAMILY}` });
    await onPersonDeactivated(
      ctx.as(CONSOLE),
      consoleEvent("person.deactivated", { login: "bob", actor: null }),
    );
    expect(theBoard.tasks.map((task) => task.title)).toEqual([
      "Bob \u{1F468}\u{1F469}\u{1F467} left: settle their leave",
    ]);
    expect(ctx.all("chores")).toHaveLength(0);
  });
});

describe("a line and a text of the board's", () => {
  it("are made of what a name or an old text holds, each as the console takes it", () => {
    const lines = [
      `tab\there`,
      `two\r\nlines`,
      `family ${FAMILY}`,
      "a flag \u{1F3F3}\u{FE0F}\u200D\u{1F308}",
      "at work \u{1F469}\u{1F3FD}\u200D\u{1F4BB}",
      "a heart \u{2764}\u{FE0F}\u200D\u{1F525}",
      `unseen${UNSEEN}\u2060\uFEFF`,
      "a bell\u0007 and a null\u0000",
      "turned \u202Eround\u202C",
      "half \uD83D of a character",
      // Two emoji that a character taken out leaves joined.
      "apart \u{1F468}\u200B\u200D\u{1F469}",
    ];
    for (const written of lines) {
      expect(textProblem(asLine(written), "line"), JSON.stringify(written)).toBeUndefined();
      expect(textProblem(asText(written), "text"), JSON.stringify(written)).toBeUndefined();
    }
    expect(asLine(`tab\there`)).toBe("tab here");
    expect(asLine(`two\r\nlines`)).toBe("two lines");
    expect(asText(`two\nlines\tand ${FAMILY}`)).toBe(`two\nlines\tand ${FAMILY}`);
    expect(asLine(`unseen${UNSEEN}\u2060\uFEFF`)).toBe("unseen");
    expect(asLine("half \uD83D of a character")).toBe("half \uFFFD of a character");
    expect(asLine("apart \u{1F468}\u200B\u200D\u{1F469}")).toBe("apart \u{1F468}\u{1F469}");
  });

  it("keep what a language is spelled with, and every word a reader sees", () => {
    // A joiner inside a word of Sinhala and a break inside one of Persian are how they are written.
    const spelled = [
      "\u0DC1\u0DCA\u200D\u0DBB\u0DD3",
      "\u0645\u06CC\u200C\u062E\u0648\u0627\u0647\u0645",
    ];
    for (const word of spelled) {
      expect(textProblem(word, "line")).toBeUndefined();
      expect(asLine(word)).toBe(word);
    }
    expect(asLine("김민호 (minho) 연차 휴가, 11월 10일")).toBe(
      "김민호 (minho) 연차 휴가, 11월 10일",
    );
    expect(asLine("Zoë O'Neil — 1½ days")).toBe("Zoë O'Neil — 1½ days");
  });
});
