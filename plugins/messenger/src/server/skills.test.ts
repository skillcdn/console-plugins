// What the skills, the README and the pages of the design name of the plugin is what the plugin
// takes: a command that exists, its flags, the words of an enum. An agent runs these lines as they are
// written, and `console-plugin check` reads a skill's format and never its commands. What a line
// means is still read by hand.
import { readdirSync, readFileSync } from "node:fs";
import { type ArgDescription, parseArgv } from "@skillcdn/console/plugin";
import { describe, expect, it } from "vitest";
import plugin from "./index.js";

const package_ = new URL("../../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, package_), "utf8");

const skills = readdirSync(new URL("skills/", package_)).map((name) => `skills/${name}/SKILL.md`);
/** The pages of the design, which the README's rows name: a command line may stand on any. */
const pages = readdirSync(new URL("docs/", package_))
  .filter((name) => name.endsWith(".md"))
  .map((name) => `docs/${name}`);
const documents = [...skills, "SKILLCDN.md", "README.md", ...pages];

/** The words of `console plugin <key>` that are the console's and not this plugin's. */
const THE_CONSOLES = new Set([
  "<command>",
  "capabilities",
  "close-notice",
  "disable",
  "enable",
  "grant",
  "help",
  "records",
  "revoke",
  "secret",
  "settings",
  "skill",
  "skills",
]);
/** The flags the command keeps for itself, wherever they stand. */
const ITS_OWN_FLAGS = new Set(["account", "file", "json", "project", "run", "url"]);

const operations = new Map<string, { readonly args: Readonly<Record<string, ArgDescription>> }>(
  Object.entries({ ...plugin.commands, ...plugin.queries }),
);

function linesIn(text: string): string[] {
  return [...text.matchAll(/`console plugin messenger ([^`]*)`/g)].map(
    (match) => match[1]?.replaceAll("\\|", "|") ?? "",
  );
}

/** What a line names that the plugin does not take. */
function faultsOf(line: string): string[] {
  const [name = ""] = line.split(/\s+/);
  if (THE_CONSOLES.has(name)) {
    return [];
  }
  const operation = operations.get(name);
  if (operation === undefined) {
    return [`no command or query ${name}`];
  }
  const faults: string[] = [];
  for (const match of line.matchAll(/--([a-z][a-z-]*)(?:[ =]([^\s[\]]+))?/g)) {
    const flag = match[1] ?? "";
    if (ITS_OWN_FLAGS.has(flag)) {
      continue;
    }
    const arg = operation.args[flag];
    if (arg === undefined) {
      faults.push(`${name} has no --${flag}`);
      continue;
    }
    const words = (match[2] ?? "").split("|");
    if (arg.type === "enum" && !words.some((word) => word.startsWith("<"))) {
      for (const word of words) {
        if (!(arg.options ?? []).includes(word)) {
          faults.push(`--${flag} of ${name} takes no ${word}`);
        }
      }
    }
  }
  // A word that is no flag and no flag's value stands in a place, and the console refuses a word
  // in a place the command does not have: `discord-server <id>` was written so in the skill while
  // the command took the server by `--server` alone.
  const places = Object.values(operation.args).filter((one) => one.positional === true).length;
  const words = line
    .replaceAll(/<[^>]*>/g, "<value>")
    .replaceAll(/[[\]]|\.\.\./g, " ")
    .split(/\s+/)
    .slice(1)
    .filter((word) => word.length > 0);
  let placed = 0;
  for (let index = 0; index < words.length; index += 1) {
    const word = words[index] ?? "";
    if (!word.startsWith("--")) {
      placed += 1;
      continue;
    }
    const flag = word.slice(2).split("=")[0] ?? "";
    const alone = flag === "json" || operation.args[flag]?.type === "boolean";
    if (!alone && !word.includes("=")) {
      index += 1;
    }
  }
  if (placed > places) {
    faults.push(`${name} takes ${places} in place, and the line writes ${placed}`);
  }
  return faults;
}

describe("what the documents name", () => {
  it.each(documents)("%s names only what the plugin takes", (path) => {
    expect(linesIn(read(path)).flatMap(faultsOf)).toEqual([]);
  });

  it("finds the lines it holds", () => {
    expect(linesIn(read("skills/messenger/SKILL.md")).length).toBeGreaterThan(8);
    expect(pages).toContain("docs/connection.md");
    expect(faultsOf("route C0123 --nothing")).toEqual(["route has no --nothing"]);
    expect(faultsOf("route C0123 --as nobody")).toEqual(["--as of route takes no nobody"]);
    expect(faultsOf("nothing")).toEqual(["no command or query nothing"]);
    expect(faultsOf("route C0123 C0456")).toEqual([
      "route takes 1 in place, and the line writes 2",
    ]);
    expect(faultsOf("route <channel id> [--as <name>]... --json")).toEqual([]);
  });

  it("takes a Discord server's id in place, as the skill writes it, and by its flag still", () => {
    // The console parses the words against the definition: 0.16 took the id by `--server` alone,
    // and refused the line the skill and the Connection page's hints write.
    const server = "300000000000000001";
    for (const name of ["discord-server", "discord-choices"]) {
      const args = operations.get(name)?.args ?? {};
      expect(parseArgv(args, [server])).toMatchObject({ values: { server } });
      expect(parseArgv(args, ["--server", server])).toMatchObject({ values: { server } });
    }
    expect(
      parseArgv(operations.get("discord-server")?.args ?? {}, [server, "--accept"]),
    ).toMatchObject({ values: { server, accept: true } });
  });

  it("leaves no command or query to the help alone", () => {
    const named = new Set(
      skills.flatMap((path) => linesIn(read(path))).map((line) => line.split(/\s+/)[0]),
    );
    expect([...operations.keys()].filter((name) => !named.has(name))).toEqual([]);
  });
});

describe("what an agent reads first", () => {
  it("keeps every about to a line short enough to read for each of them", () => {
    const long = [...operations].filter(
      ([, operation]) => ((operation as { about?: string }).about ?? "").length > 90,
    );
    expect(long.map(([name]) => name)).toEqual([]);
  });
});
