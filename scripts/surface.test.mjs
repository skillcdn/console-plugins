// Holds the record of what a release keeps (scripts/surface.mjs, docs/stability.md) to what it
// says: which names it writes down, and what it asks of a change that takes one away.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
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
  settings: [{ key: "token", type: "secret" }],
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
    "setting token secret",
    "page overview workspace",
    "page board project",
    "widget today",
    "notice broken",
    "command send",
    "command send <to> person",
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
    "endpoint hook webhook POST",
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
  for (const [now, why] of [
    [later, /needs a later console/],
    [higher, /raises dataVersion/],
    [asks, /asks files anew/],
  ]) {
    const inAPatch = problemsBetween({
      name: NAME,
      released: record(),
      now,
      changesets: [changeset("patch", "A change.")],
    });
    assert.equal(inAPatch.length, 1);
    assert.match(inAPatch[0], why);
    assert.deepEqual(
      problemsBetween({
        name: NAME,
        released: record(),
        now,
        changesets: [changeset("minor", "A change.")],
      }),
      [],
    );
  }
});

test("a capability asked as optional, or one that was optional and is asked still, is no reason for a minor", () => {
  const optional = [...record(), "capability files optional"];
  assert.deepEqual(
    problemsBetween({ name: NAME, released: record(), now: optional, changesets: [] }),
    [],
  );
});
