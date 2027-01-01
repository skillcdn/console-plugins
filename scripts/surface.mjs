// What a release of a plugin keeps, written down beside the plugin and held with every change
// (docs/stability.md, ADR-0038, ADR-0039). For each plugin under plugins/:
//   - `surface/plugin.txt` is what the plugin declares now, a line for each name somebody counts
//     on: what the manifest says (the capabilities, the roles, the settings, the pages, the
//     widgets, the notices), what the built server module defines (each command and query with
//     its arguments and roles, the calls of its `api`, its endpoints, its collections and who
//     reads them), the events it emits, the codes it refuses with, and its skills;
//   - `surface/released.txt` is what its last release declared, written when a version is made
//     and by nothing else.
// The check, part of `pnpm check` after the build:
//   1. `plugin.txt` says what the code declares; `pnpm surface:write` writes it again.
//   2. A line of the last release that is gone is said by a pending changeset of the plugin, in a
//      paragraph or a list item that begins `Breaking:`, `Security:` or `Forced:`.
//   3. `Breaking:` is said only in a `minor`, of a release whose console range begins a later line
//      than the last release's did, and names the release that announced it: `Announced in 0.13.2.`
//   4. A `minor` is asked where whoever installs must do something first: the console range
//      begins later, `dataVersion` is higher, or a capability is asked that was not.
// A plugin with no `released.txt` has made no release under the promise yet: 2 to 4 wait for its
// first. Reads the plugins' folders and the pending changesets; no network.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";

const root = path.resolve(import.meta.dirname, "..");
const SCOPE = "@skillcdn/console-plugin-";
/** What begins a paragraph of a changeset that says something was taken away. */
const TAKES_AWAY = ["Breaking:", "Security:", "Forced:"];
/** The lines of a record that say what the release needs and not what it offers. */
const NEEDS = ["console ", "pluginApi ", "dataVersion "];

const sorted = (values) => [...new Set(values)].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

/** The lines an argument of a command or a query is recorded as. */
function argLines(prefix, name, definition) {
  const shape = definition.positional === true ? `<${name}>` : `--${name}`;
  const of = definition.type === "list" ? ` of ${definition.of?.type ?? "text"}` : "";
  const lines = [`${prefix} ${shape} ${definition.type}${of}`];
  // Recorded where it may be left out: an argument that becomes required is a line gone.
  if (definition.optional === true) {
    lines.push(`${prefix} ${shape} optional`);
  }
  const options = definition.options ?? definition.of?.options ?? [];
  for (const option of options) {
    lines.push(`${prefix} ${shape} takes ${option}`);
  }
  return lines;
}

function operationLines(kind, operations) {
  const lines = [];
  for (const [name, operation] of Object.entries(operations ?? {})) {
    const prefix = `${kind} ${name}`;
    lines.push(prefix);
    for (const [arg, definition] of Object.entries(operation.args ?? {})) {
      lines.push(...argLines(prefix, arg, definition));
    }
    for (const role of operation.roles ?? []) {
      lines.push(`${prefix} for ${role}`);
    }
  }
  return lines;
}

/**
 * The record of a plugin: the lines that say what it needs first, in a fixed order, then every
 * name it offers, sorted. `description` is what the console's `describePlugin` answers of the
 * server module, `events` the kinds it emits, `refusals` the codes it refuses with.
 */
export function surfaceOf({ manifest, description, events = [], refusals = [], skills = [] }) {
  const needs = [
    `console ${manifest.console}`,
    `pluginApi ${manifest.pluginApi}`,
    `dataVersion ${manifest.dataVersion ?? 1}`,
  ];
  const lines = [];
  for (const capability of manifest.capabilities ?? []) {
    lines.push(`capability ${capability}`);
  }
  for (const capability of manifest.optionalCapabilities ?? []) {
    lines.push(`capability ${capability} optional`);
  }
  for (const role of Object.keys(manifest.roles ?? {})) {
    lines.push(role === manifest.defaultRole ? `role ${role} default` : `role ${role}`);
  }
  for (const setting of manifest.settings ?? []) {
    lines.push(`setting ${setting.key} ${setting.type}`);
  }
  for (const page of manifest.pages ?? []) {
    lines.push(`page ${page.key} ${page.level ?? "workspace"}`);
  }
  for (const widget of manifest.widgets ?? []) {
    lines.push(`widget ${widget.key}`);
  }
  for (const notice of manifest.notices ?? []) {
    lines.push(`notice ${notice.key}`);
  }
  lines.push(...operationLines("command", description.commands));
  lines.push(...operationLines("query", description.queries));
  for (const name of Object.keys(description.api ?? {})) {
    lines.push(`api ${name}`);
  }
  for (const [name, endpoint] of Object.entries(description.endpoints ?? {})) {
    lines.push(`endpoint ${name} ${endpoint.auth} ${(endpoint.methods ?? []).join(",")}`);
  }
  for (const collection of description.collections ?? []) {
    lines.push(`collection ${collection.name}`);
    for (const role of collection.read ?? []) {
      lines.push(`collection ${collection.name} read by ${role}`);
    }
    for (const role of collection.readOwn ?? []) {
      lines.push(`collection ${collection.name} read by ${role}, one's own`);
    }
  }
  for (const event of events) {
    lines.push(`event ${event}`);
  }
  for (const code of refusals) {
    lines.push(`refusal ${code}`);
  }
  for (const skill of skills) {
    lines.push(`skill ${skill}`);
  }
  return [...needs, ...sorted(lines)];
}

/** The codes a built server module refuses with, as its bundle names them. */
export function refusalsIn(bundle) {
  return sorted(
    [...bundle.matchAll(/new PluginError\d*\(\s*"([a-z0-9_]+)"/g)].map((match) => match[1]),
  );
}

/**
 * The events a server module emits, each with the fields of its data: by its export `EVENTS`, a
 * map of each kind to its fields or a list of kinds, and by the kinds its bundle emits by name.
 */
export function eventsOf(exported, bundle = "") {
  const lines = [...bundle.matchAll(/\.events\.emit\(\s*"([a-z0-9-]+)"/g)].map((match) => match[1]);
  const events = exported?.EVENTS;
  if (Array.isArray(events)) {
    lines.push(...events.filter((kind) => typeof kind === "string"));
  } else if (events !== undefined && events !== null && typeof events === "object") {
    for (const [kind, fields] of Object.entries(events)) {
      lines.push(kind);
      for (const field of Array.isArray(fields) ? fields : []) {
        lines.push(`${kind} ${field}`);
      }
    }
  }
  return sorted(lines);
}

/** A record as a file: its head, which says what it is and who writes it, then its lines. */
export function fileOf(name, lines, released = null) {
  const head =
    released === null
      ? [
          `# What ${name} declares now, a line for each name its users count on (docs/stability.md).`,
          "# Written by `pnpm surface:write` and by nothing else; `pnpm check` compares it with the code.",
        ]
      : [
          `# What ${name} ${released} declared, the last release: what the next keeps (docs/stability.md).`,
          "# Written by `pnpm version-packages` and by nothing else.",
        ];
  return `${[...head, ...lines].join("\n")}\n`;
}

/** The lines of a record's file, without its head. */
export function linesOf(text) {
  return text.split(/\r?\n/).filter((line) => line.length > 0 && !line.startsWith("#"));
}

/** The version a record of a release says it is of, from its head. */
export function releasedVersionOf(text) {
  return /^# What \S+ (\d+\.\d+\.\d+) declared/m.exec(text)?.[1] ?? null;
}

/** What a pending changeset says of one plugin: its bump, and the marks its paragraphs and list items begin with. */
export function changesetOf(text, name) {
  const front = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
  if (front === null) {
    return null;
  }
  const bump = new RegExp(
    `^"?${name.replace(/[/@-]/g, "\\$&")}"?:\\s*(major|minor|patch)\\s*$`,
    "m",
  ).exec(front[1])?.[1];
  if (bump === undefined) {
    return null;
  }
  const marks = [];
  for (const line of front[2].split(/\r?\n/)) {
    const begins = /^(?:\s*[-*]\s+)?([A-Z][a-z]+:)(?:\s|$)/.exec(line)?.[1];
    if (begins !== undefined) {
      marks.push({ mark: begins, line: line.trim() });
    }
  }
  return { bump, marks };
}

/** The lowest version a range admits, as three numbers, or nothing where it names none. */
function lowestOf(range) {
  const match = /^\s*(?:>=|\^)?\s*(\d+)\.(\d+)\.(\d+)/.exec(String(range));
  return match === null ? null : [Number(match[1]), Number(match[2]), Number(match[3])];
}

/** The line of the console a range begins on, as a number that grows with it, or nothing. */
export function lineOf(range) {
  const lowest = lowestOf(range);
  return lowest === null ? null : lowest[0] * 1_000_000 + lowest[1];
}

/** The lowest version a range admits, as a number that grows with it, or nothing. */
export function floorOf(range) {
  const lowest = lowestOf(range);
  return lowest === null ? null : (lowest[0] * 1_000_000 + lowest[1]) * 1_000_000 + lowest[2];
}

const need = (lines, key) => lines.find((line) => line.startsWith(key))?.slice(key.length) ?? null;

/**
 * What is wrong between the last release's record and today's, given the pending changesets of
 * the plugin: each problem a sentence for whoever made the change.
 */
export function problemsBetween({ name, released, now, changesets }) {
  const problems = [];
  const offered = (lines) => lines.filter((line) => !NEEDS.some((key) => line.startsWith(key)));
  const have = new Set(offered(now));
  const gone = offered(released).filter((line) => !have.has(line));
  const marks = changesets.flatMap((changeset) => changeset.marks);
  const minor = changesets.some((changeset) => changeset.bump === "minor");
  const says = (mark) => marks.some((one) => one.mark === mark);
  if (gone.length > 0 && !TAKES_AWAY.some(says)) {
    problems.push(
      `${name}: ${gone.length === 1 ? "a line" : `${gone.length} lines`} of the last release ${gone.length === 1 ? "is" : "are"} gone (${gone.slice(0, 5).join("; ")}${gone.length > 5 ? "; ..." : ""}). What a release kept is taken away only as docs/stability.md says, by a changeset of the plugin with a paragraph that begins ${TAKES_AWAY.join(", ")}; something renamed keeps its old name until then.`,
    );
  }
  const before = lineOf(need(released, "console "));
  const after = lineOf(need(now, "console "));
  const adopts = before !== null && after !== null && after > before;
  for (const breaking of marks.filter((one) => one.mark === "Breaking:")) {
    if (!minor) {
      problems.push(
        `${name}: a changeset says "Breaking:" and none of the plugin's is a minor; what is taken away goes in the minor that adopts a line of the console.`,
      );
    }
    if (!adopts) {
      problems.push(
        `${name}: a changeset says "Breaking:" while the manifest's console range begins on the line the last release ran on; something goes in the release that adopts the next line, announced with "Deprecated:" before. What cannot wait is "Security:" or "Forced:".`,
      );
    }
    if (!/Announced in \d+\.\d+\.\d+/.test(breaking.line)) {
      problems.push(
        `${name}: "${breaking.line.slice(0, 60)}..." does not name the release that announced it, "Announced in 0.13.2."`,
      );
    }
  }
  const floorBefore = floorOf(need(released, "console "));
  const floorAfter = floorOf(need(now, "console "));
  const laterConsole = floorBefore !== null && floorAfter !== null && floorAfter > floorBefore;
  const higherData = Number(need(now, "dataVersion ")) > Number(need(released, "dataVersion "));
  const asked = new Set(released.filter((line) => line.startsWith("capability ")));
  const anew = now.filter(
    (line) =>
      line.startsWith("capability ") &&
      !line.endsWith(" optional") &&
      !asked.has(line) &&
      !asked.has(`${line} optional`),
  );
  const why = [
    ...(laterConsole ? [`it needs a later console (${need(now, "console ")})`] : []),
    ...(higherData ? ["it raises dataVersion, so it cannot be taken back but by the backup"] : []),
    ...(anew.length > 0
      ? [
          `it asks ${anew.map((line) => line.slice("capability ".length)).join(", ")} anew, which waits for an administrator's consent`,
        ]
      : []),
  ];
  if (why.length > 0 && !minor) {
    problems.push(
      `${name}: the next release is a minor, since ${why.join("; ")}; a changeset of the plugin asks it and says so first.`,
    );
  }
  return problems;
}

/** Everything the record is made from, read from a plugin's folder as it is built. */
async function declaredBy(dir) {
  const manifest = JSON.parse(readFileSync(path.join(dir, "console-plugin.json"), "utf8"));
  const server = path.join(dir, manifest.server ?? "dist/server/index.js");
  if (!existsSync(server)) {
    throw new Error(`${path.relative(root, server)} is not built; run pnpm build`);
  }
  const { describePlugin } = await import("@skillcdn/console/plugin");
  const exported = await import(pathToFileURL(server).href);
  const skillsDir = path.join(dir, manifest.skills ?? "skills");
  const skills = existsSync(skillsDir)
    ? readdirSync(skillsDir, { withFileTypes: true })
        .filter(
          (entry) =>
            entry.isDirectory() && existsSync(path.join(skillsDir, entry.name, "SKILL.md")),
        )
        .map((entry) => entry.name)
    : [];
  const bundle = readFileSync(server, "utf8");
  return surfaceOf({
    manifest,
    description: describePlugin(exported.default),
    events: eventsOf(exported, bundle),
    refusals: refusalsIn(bundle),
    skills,
  });
}

function pendingFor(name) {
  const dir = path.join(root, ".changeset");
  return readdirSync(dir)
    .filter((file) => file.endsWith(".md") && file !== "README.md")
    .map((file) => changesetOf(readFileSync(path.join(dir, file), "utf8"), name))
    .filter((changeset) => changeset !== null);
}

async function main(mode) {
  const problems = [];
  const report = [];
  const keys = readdirSync(path.join(root, "plugins"), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  for (const key of keys) {
    const dir = path.join(root, "plugins", key);
    if (!existsSync(path.join(dir, "console-plugin.json"))) {
      continue;
    }
    const pkg = JSON.parse(readFileSync(path.join(dir, "package.json"), "utf8"));
    const name = typeof pkg.name === "string" ? pkg.name : `${SCOPE}${key}`;
    const nowFile = path.join(dir, "surface", "plugin.txt");
    const releasedFile = path.join(dir, "surface", "released.txt");
    const where = (file) => path.relative(root, file).replaceAll("\\", "/");
    if (mode === "release") {
      // The record of a release is the record as it stands, under the version just written.
      if (pkg.private === true || !existsSync(nowFile)) {
        continue;
      }
      const was = existsSync(releasedFile) ? readFileSync(releasedFile, "utf8") : null;
      if (was === null || releasedVersionOf(was) !== pkg.version) {
        writeFileSync(
          releasedFile,
          fileOf(name, linesOf(readFileSync(nowFile, "utf8")), pkg.version),
        );
        report.push(`${key} ${pkg.version}`);
      }
      continue;
    }
    let declared;
    try {
      declared = await declaredBy(dir);
    } catch (error) {
      problems.push(`plugins/${key}: ${error instanceof Error ? error.message : String(error)}`);
      continue;
    }
    const text = fileOf(name, declared);
    if (mode === "write") {
      mkdirSync(path.dirname(nowFile), { recursive: true });
      if (!existsSync(nowFile) || readFileSync(nowFile, "utf8") !== text) {
        writeFileSync(nowFile, text);
        report.push(key);
      }
      continue;
    }
    if (!existsSync(nowFile)) {
      problems.push(`${where(nowFile)}: is not there; pnpm surface:write writes it`);
      continue;
    }
    const recorded = linesOf(readFileSync(nowFile, "utf8"));
    const have = new Set(recorded);
    const want = new Set(declared);
    const added = declared.filter((line) => !have.has(line));
    const removed = recorded.filter((line) => !want.has(line));
    if (added.length > 0 || removed.length > 0) {
      const some = (lines) => `${lines.slice(0, 4).join("; ")}${lines.length > 4 ? "; ..." : ""}`;
      problems.push(
        `${where(nowFile)}: is not what the plugin declares${added.length > 0 ? `; it declares ${some(added)}` : ""}${removed.length > 0 ? `; it no longer declares ${some(removed)}` : ""}. A change that is meant to change the names writes the record again with pnpm surface:write, and commits it.`,
      );
    }
    if (pkg.private !== true && existsSync(releasedFile)) {
      problems.push(
        ...problemsBetween({
          name,
          released: linesOf(readFileSync(releasedFile, "utf8")),
          now: declared,
          changesets: pendingFor(name),
        }),
      );
    }
    report.push(
      `${key} ${declared.length} lines${pkg.private === true ? "" : existsSync(releasedFile) ? `, held to ${releasedVersionOf(readFileSync(releasedFile, "utf8")) ?? "its last release"}` : ", no release recorded yet"}`,
    );
  }
  if (problems.length > 0) {
    process.stderr.write(
      `surface: ${problems.length} problem${problems.length === 1 ? "" : "s"}\n`,
    );
    for (const problem of problems) {
      process.stderr.write(`  ${problem}\n`);
    }
    process.exit(1);
  }
  const did =
    mode === "write" ? "written" : mode === "release" ? "recorded as released" : "as recorded";
  process.stdout.write(
    `surface: ${report.length === 0 ? "nothing to write" : report.join("; ")}${mode === "check" ? "" : `, ${did}`}\n`,
  );
}

if (process.argv[1] !== undefined && path.resolve(process.argv[1]) === import.meta.filename) {
  const flag = process.argv[2];
  await main(flag === "--write" ? "write" : flag === "--release" ? "release" : "check");
}
