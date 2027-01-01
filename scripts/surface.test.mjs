// Holds the record of what a release keeps (scripts/surface.mjs, docs/stability.md) to what it
// says: which names it writes down, and what it asks of a change that takes one away.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  bumpOf,
  changesetOf,
  eventsOf,
  fileOf,
  lineOf,
  linesOf,
  problemsBetween,
  refusalsIn,
  releasedVersionOf,
  surfaceOf,
} from "./surface.mjs";

const NAME = "@skillcdn/console-plugin-sample";

const manifest = {
  console: ">=0.9.0 <0.10.0",
  pluginApi: 1,
  dataVersion: 2,
  capabilities: ["people:read"],
  optionalCapabilities: ["outbound:example.com"],
  roles: { member: {}, keeper: {} },
  defaultRole: "member",
  board: { needs: "required" },
  settings: [
    { key: "token", type: "secret" },
    { key: "approver", type: "person", required: true },
  ],
  pages: [{ key: "overview" }, { key: "board", level: "project" }],
  widgets: [{ key: "today" }],
  notices: [{ key: "broken" }],
};

const description = {
  commands: {
    send: {
      args: {
        to: { type: "person", positional: true },
        note: { type: "text", optional: true },
        kind: { type: "enum", options: ["plain", "loud"] },
        tags: { type: "list", of: { type: "text" }, optional: true },
      },
      roles: ["keeper"],
    },
    move: {
      args: {
        from: { type: "day", positional: true },
        quiet: { type: "boolean", optional: true },
        to: { type: "day", positional: true, optional: true },
      },
    },
  },
  queries: { latest: { args: {}, roles: ["member", "keeper"] } },
  api: { latest: { about: "the latest" } },
  endpoints: { hook: { auth: "webhook", methods: ["POST"] } },
  collections: [{ name: "notes", read: ["keeper"], readOwn: ["member"] }],
};

const record = () =>
  surfaceOf({
    manifest,
    description,
    events: ["sent", "sent id"],
    refusals: ["not_found"],
    skills: ["sample"],
  });

const changeset = (bump, ...paragraphs) =>
  changesetOf(`---\n"${NAME}": ${bump}\n---\n\n${paragraphs.join("\n\n")}\n`, NAME);

test("writes what the release needs first, then every name it offers, sorted", () => {
  const lines = record();
  assert.deepEqual(lines.slice(0, 3), ["console >=0.9.0 <0.10.0", "pluginApi 1", "dataVersion 2"]);
  const rest = lines.slice(3);
  assert.deepEqual(rest, [...rest].sort());
  for (const line of [
    "capability people:read",
    "capability outbound:example.com optional",
    "role member default",
    "role keeper",
    "board required",
    "setting token secret",
    "setting approver person",
    "setting approver required",
    "page overview workspace",
    "page board project",
    "widget today",
    "notice broken",
    "command send",
    "command send <to> person",
    "command send <to> at 1",
    "command move <from> at 1",
    "command move <to> at 2",
    "command move for anyone",
    "command send --note text",
    "command send --note optional",
    "command send --kind enum",
    "command send --kind takes plain",
    "command send --kind takes loud",
    "command send --tags list of text",
    "command send for keeper",
    "query latest",
    "query latest for member",
    "api latest",
    "endpoint hook webhook",
    "endpoint hook takes POST",
    "collection notes",
    "collection notes read by keeper",
    "collection notes read by member, one's own",
    "event sent",
    "event sent id",
    "refusal not_found",
    "skill sample",
  ]) {
    assert.ok(lines.includes(line), line);
  }
});

test("an argument that may be left out says so, so that one that becomes required is a line gone", () => {
  const lines = record();
  assert.ok(lines.includes("command send --note optional"));
  assert.ok(!lines.includes("command send --kind optional"));
  assert.ok(!lines.includes("command send <to> optional"));
  assert.ok(!lines.includes("command send for anyone"));
  assert.ok(!lines.includes("setting token required"));
  assert.ok(!lines.includes("command move --quiet at 1"));
});

test("reads the codes a bundle refuses with, whatever the build called the class", () => {
  const bundle = `
    throw new PluginError("not_found", words.none);
    throw new PluginError2(
      "too_many",
      words.many,
    );
    throw new PluginError(code, "a code it was handed is not a name");
    throw new Error("not_a_refusal");
  `;
  assert.deepEqual(refusalsIn(bundle), ["not_found", "too_many"]);
});

test("reads the events a module emits, from its EVENTS and from the kinds it emits by name", () => {
  assert.deepEqual(eventsOf({ EVENTS: { sent: ["id"], changed: [] } }), [
    "changed",
    "sent",
    "sent id",
  ]);
  assert.deepEqual(eventsOf({ EVENTS: ["sent", 3] }), ["sent"]);
  assert.deepEqual(eventsOf({}, 'await ctx.events.emit("greeted", { id });'), ["greeted"]);
  assert.deepEqual(eventsOf({}, "await ctx.events.emit(kind, data);"), []);
});

test("a record's file says what it is and who writes it, and is read back without its head", () => {
  const now = fileOf(NAME, record());
  assert.match(now, /^# What @skillcdn\/console-plugin-sample declares now/);
  assert.match(now, /pnpm surface:write/);
  assert.equal(now.endsWith("\n"), true);
  assert.deepEqual(linesOf(now), record());
  assert.equal(releasedVersionOf(now), null);
  const released = fileOf(NAME, record(), "0.20.0");
  assert.match(released, /pnpm version-packages/);
  assert.equal(releasedVersionOf(released), "0.20.0");
  assert.deepEqual(linesOf(released.replaceAll("\n", "\r\n")), record());
});

test("reads a changeset's bump for the plugin, and the marks its paragraphs and list items begin with", () => {
  const read = changeset(
    "minor",
    "Runs on console 0.10.",
    "- Breaking: `old` is gone; use `new`. Announced in 0.20.1.",
    "Deprecated: `older` goes with console 0.11.",
    "A sentence that says Breaking: in its middle is no mark.",
  );
  assert.equal(read.bump, "minor");
  assert.deepEqual(
    read.marks.map((one) => one.mark),
    ["Breaking:", "Deprecated:"],
  );
  assert.equal(
    changesetOf('---\n"@skillcdn/console-plugin-other": patch\n---\n\nText.\n', NAME),
    null,
  );
  assert.equal(changesetOf("no front matter", NAME), null);
});

test("reads a mark with the whole of its paragraph or its list item, however many lines it is written on", () => {
  const read = changeset(
    "minor",
    "Breaking: `old` is gone.\nUse `new`.\nAnnounced in 0.20.1.",
    "- Forced: the service ended `v1`,\n  so `sync` calls `v2`.\n- A line of its own.",
  );
  assert.deepEqual(read.marks, [
    { mark: "Breaking:", line: "Breaking: `old` is gone. Use `new`. Announced in 0.20.1." },
    { mark: "Forced:", line: "- Forced: the service ended `v1`, so `sync` calls `v2`." },
  ]);
});

test("reads a package's bump whether its name stands bare or in quotes of either kind, and no other package's", () => {
  for (const head of [
    `"${NAME}": minor`,
    `'${NAME}': minor`,
    `${NAME}: minor`,
    `${NAME} :  minor`,
  ]) {
    assert.equal(bumpOf(head, NAME), "minor", head);
  }
  assert.equal(bumpOf(`"${NAME}-more": minor`, NAME), undefined);
  assert.equal(bumpOf(`"${NAME}': minor`, NAME), undefined);
  assert.equal(bumpOf(`'@skillcdn/console-plugin-sample': major`, NAME), "major");
});

test("knows which line of the console a range begins on", () => {
  assert.equal(lineOf(">=0.9.0 <0.10.0") < lineOf(">=0.10.0 <0.11.0"), true);
  assert.equal(lineOf(">=0.9.0 <0.10.0"), lineOf(">=0.9.4 <0.10.0"));
  assert.equal(lineOf("whatever"), null);
});

test("a release that only adds is asked nothing", () => {
  const now = [...record(), "command new", "refusal new_code"];
  assert.deepEqual(problemsBetween({ name: NAME, released: record(), now, changesets: [] }), []);
  assert.deepEqual(
    problemsBetween({
      name: NAME,
      released: record(),
      now,
      changesets: [changeset("patch", "Adds `new`.")],
    }),
    [],
  );
});

test("refuses a name of the last release that is gone and that no changeset says", () => {
  const now = record().filter((line) => line !== "command send --note text");
  const unsaid = problemsBetween({ name: NAME, released: record(), now, changesets: [] });
  assert.equal(unsaid.length, 1);
  assert.match(unsaid[0], /command send --note text/);
  assert.match(unsaid[0], /docs\/stability\.md/);
  const deprecated = problemsBetween({
    name: NAME,
    released: record(),
    now,
    changesets: [changeset("patch", "Deprecated: `--note` goes with console 0.10.")],
  });
  assert.equal(deprecated.length, 1, "an announcement takes nothing away");
});

test("an argument that becomes required, and a reader a collection loses, are lines gone", () => {
  for (const line of [
    "command send --note optional",
    "collection notes read by member, one's own",
  ]) {
    const now = record().filter((one) => one !== line);
    const problems = problemsBetween({ name: NAME, released: record(), now, changesets: [] });
    assert.equal(problems.length, 1, line);
  }
});

test("two arguments given without a name that change places, and a role named for what anyone could call, are lines gone", () => {
  const swapped = record().map((line) =>
    line === "command move <from> at 1"
      ? "command move <from> at 2"
      : line === "command move <to> at 2"
        ? "command move <to> at 1"
        : line,
  );
  const narrowed = record().map((line) =>
    line === "command move for anyone" ? "command move for keeper" : line,
  );
  for (const [now, gone] of [
    [
      swapped,
      /2 lines of the last release are gone \(command move <from> at 1; command move <to> at 2\)/,
    ],
    [narrowed, /command move for anyone/],
  ]) {
    const problems = problemsBetween({ name: NAME, released: record(), now, changesets: [] });
    assert.equal(problems.length, 1);
    assert.match(problems[0], gone);
  }
  // A role more for what already named some lets more people call it: an addition.
  const widened = [...record(), "command send for member"];
  assert.deepEqual(
    problemsBetween({ name: NAME, released: record(), now: widened, changesets: [] }),
    [],
  );
});

test("an argument more that must be given to what the last release had is taken for something gone", () => {
  const must = [
    ...record(),
    "command send --reason text",
    "query latest <day> day",
    "query latest <day> at 1",
  ];
  const problems = problemsBetween({ name: NAME, released: record(), now: must, changesets: [] });
  assert.equal(problems.length, 1);
  assert.match(
    problems[0],
    /2 arguments that must be given are added .*command send --reason text; query latest <day> day/,
  );
  assert.deepEqual(
    problemsBetween({
      name: NAME,
      released: record(),
      now: must,
      changesets: [changeset("patch", "Security: `send` asks a reason.")],
    }),
    [],
  );
  // One that may be left out, a word more that one takes, and any argument of a new command are additions.
  const free = [
    ...record(),
    "command send --reason text",
    "command send --reason optional",
    "command send --kind takes quiet",
    "command fresh",
    "command fresh <to> person",
    "command fresh <to> at 1",
    "command fresh for anyone",
  ];
  assert.deepEqual(
    problemsBetween({ name: NAME, released: record(), now: free, changesets: [] }),
    [],
  );
});

test("asking less of an administrator is free, and an endpoint takes a method more", () => {
  const dropped = record().filter((line) => line !== "capability people:read");
  const loosened = record().map((line) =>
    line === "capability people:read" ? "capability people:read optional" : line,
  );
  const without = record().filter((line) => line !== "board required");
  const more = [...record(), "endpoint hook takes GET"];
  for (const now of [dropped, loosened, without, more]) {
    assert.deepEqual(problemsBetween({ name: NAME, released: record(), now, changesets: [] }), []);
  }
  const fewer = record().filter((line) => line !== "endpoint hook takes POST");
  assert.equal(
    problemsBetween({ name: NAME, released: record(), now: fewer, changesets: [] }).length,
    1,
  );
});

test("takes what is gone for the security of whoever runs it, or because a service forced it, in any release", () => {
  const now = record().filter((line) => !line.startsWith("endpoint hook"));
  for (const mark of ["Security:", "Forced:"]) {
    assert.deepEqual(
      problemsBetween({
        name: NAME,
        released: record(),
        now,
        changesets: [changeset("patch", `${mark} the endpoint \`hook\` is gone.`)],
      }),
      [],
      mark,
    );
  }
});

test("Breaking: is said in the minor that adopts the console's next line, and names its announcement", () => {
  const gone = record().filter((line) => !line.startsWith("query latest"));
  const nextLine = gone.map((line) =>
    line.startsWith("console ") ? "console >=0.10.0 <0.11.0" : line,
  );
  const said = "Breaking: the query `latest` is gone; use `recent`. Announced in 0.20.1.";
  assert.deepEqual(
    problemsBetween({
      name: NAME,
      released: record(),
      now: nextLine,
      changesets: [changeset("minor", said)],
    }),
    [],
  );
  const inAPatch = problemsBetween({
    name: NAME,
    released: record(),
    now: nextLine,
    changesets: [changeset("patch", said)],
  });
  assert.equal(
    inAPatch.some((problem) => /none of the plugin's is a minor/.test(problem)),
    true,
  );
  const onTheSameLine = problemsBetween({
    name: NAME,
    released: record(),
    now: gone,
    changesets: [changeset("minor", said)],
  });
  assert.equal(onTheSameLine.length, 1);
  assert.match(onTheSameLine[0], /adopts the next line/);
  const unannounced = problemsBetween({
    name: NAME,
    released: record(),
    now: nextLine,
    changesets: [changeset("minor", "Breaking: the query `latest` is gone; use `recent`.")],
  });
  assert.equal(unannounced.length, 1);
  assert.match(unannounced[0], /Announced in/);
});

test("asks a minor where whoever installs must do something first", () => {
  const later = record().map((line) =>
    line.startsWith("console ") ? "console >=0.9.3 <0.10.0" : line,
  );
  const higher = record().map((line) => (line.startsWith("dataVersion ") ? "dataVersion 3" : line));
  const asks = [...record(), "capability files"];
  const must = record().map((line) =>
    line === "capability outbound:example.com optional" ? "capability outbound:example.com" : line,
  );
  const fills = [...record(), "setting region text", "setting region required"];
  const filled = [...record(), "setting token required"];
  const base = record().filter((line) => line !== "board required");
  for (const [now, why, released = record()] of [
    [later, /needs a later console/],
    [higher, /raises dataVersion/],
    [asks, /asks files anew/],
    [must, /asks outbound:example\.com anew/],
    [fills, /the setting region must be filled/],
    [filled, /the setting token must be filled/],
    [record(), /needs a board project/, base],
  ]) {
    const inAPatch = problemsBetween({
      name: NAME,
      released,
      now,
      changesets: [changeset("patch", "A change.")],
    });
    assert.equal(inAPatch.length, 1, String(why));
    assert.match(inAPatch[0], why);
    assert.deepEqual(
      problemsBetween({
        name: NAME,
        released,
        now,
        changesets: [changeset("minor", "A change.")],
      }),
      [],
    );
  }
});

test("a capability the plugin can go without, and a setting that may be left unset, are no reason for a minor", () => {
  const optional = [...record(), "capability files optional", "setting region text"];
  assert.deepEqual(
    problemsBetween({ name: NAME, released: record(), now: optional, changesets: [] }),
    [],
  );
});
