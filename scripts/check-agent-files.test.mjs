// Holds the check of the files an agent is handed (scripts/check-agent-files.mjs, docs/adr/0022)
// to what it says: which files it measures, where it warns and where it fails.
import assert from "node:assert/strict";
import { test } from "node:test";
// biome-ignore lint/correctness/useImportExtensions: the module beside this one is .mjs, as every script here is
import * as check from "./check-agent-files.mjs";

const {
  CHAIN_BYTES,
  FAIL_BYTES,
  FAIL_LINES,
  IMPORT_DEPTH,
  importedBy,
  importsOf,
  isChecked,
  judge,
  linesOf,
  measure,
  resolveImport,
  WARN_BYTES,
} = check;

const of = (entries) => new Map(Object.entries(entries));
const sized = (bytes, lines = 10) => ({ bytes, lines });

test("measures the agreement at the root and in a plugin's folder, and the rules given by path", () => {
  for (const file of [
    "AGENTS.md",
    "CLAUDE.md",
    "plugins/hr/AGENTS.md",
    "plugins/hello/AGENTS.override.md",
    ".claude/rules/workspaces.md",
  ]) {
    assert.equal(isChecked(file), true, file);
  }
});

test("leaves alone a page opened when the work calls for it", () => {
  for (const file of [
    "README.md",
    "plugins/hr/README.md",
    "docs/agreement/gotchas.md",
    "docs/agents.md",
    ".claude/rules/notes.txt",
    ".claude/settings.json",
    "docs/MY-AGENTS.md",
  ]) {
    assert.equal(isChecked(file), false, file);
  }
});

test("counts a last line with or without its newline, and no carriage return", () => {
  assert.equal(linesOf("one\ntwo\n"), 2);
  assert.equal(linesOf("one\ntwo"), 2);
  assert.deepEqual(measure("one\r\ntwo\r\n"), measure("one\ntwo\n"));
  assert.equal(measure("한").bytes, 3);
});

test("reads an import as Claude Code does, outside code, without the sentence's punctuation", () => {
  const text = [
    "@AGENTS.md",
    "Read @docs/a.md, then go on.",
    "Not an address: someone@example.com, nor `@in-a-span.md`.",
    "```",
    "@in-a-fence.md",
    "```",
  ].join("\n");
  assert.deepEqual(importsOf(text), ["AGENTS.md", "docs/a.md"]);
  assert.equal(resolveImport("plugins/hr/AGENTS.md", "../../docs/a.md"), "docs/a.md");
  assert.equal(resolveImport("CLAUDE.md", "../outside.md"), undefined);
  assert.equal(resolveImport("CLAUDE.md", "~/.claude/mine.md"), undefined);
});

test("counts what a file imports with it, each file once and no deeper than Claude Code goes", () => {
  const files = {
    "CLAUDE.md": "@AGENTS.md\n@AGENTS.md\n",
    "AGENTS.md": "one\n@docs/a.md\n",
    "docs/a.md": "two\n@../CLAUDE.md\n",
  };
  const imported = importedBy("CLAUDE.md", (file) => files[file]);
  assert.deepEqual(imported.files, ["AGENTS.md", "docs/a.md"]);
  assert.equal(
    imported.bytes,
    measure(files["AGENTS.md"]).bytes + measure(files["docs/a.md"]).bytes,
  );
  const deep = Object.fromEntries(
    Array.from({ length: IMPORT_DEPTH + 3 }, (_, n) => [`f${n}.md`, `@f${n + 1}.md\n`]),
  );
  assert.equal(importedBy("f0.md", (file) => deep[file]).files.length, IMPORT_DEPTH);
});

test("warns past the size a file should stay under, and fails past what is allowed", () => {
  const { warnings, failures } = judge(
    of({
      "AGENTS.md": sized(WARN_BYTES),
      "plugins/hr/AGENTS.md": sized(WARN_BYTES + 1),
      "plugins/messenger/AGENTS.md": sized(FAIL_BYTES + 1),
      ".claude/rules/workspaces.md": sized(100, FAIL_LINES + 1),
    }),
  );
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /^plugins\/hr\/AGENTS\.md/);
  assert.equal(failures.length, 2);
  assert.match(failures.join("\n"), /plugins\/messenger\/AGENTS\.md/);
  assert.match(failures.join("\n"), /\.claude\/rules\/workspaces\.md: 201 lines/);
});

test("counts what CLAUDE.md imports as its own", () => {
  const { warnings, failures } = judge(
    of({
      "CLAUDE.md": {
        ...sized(200),
        imported: { bytes: FAIL_BYTES, lines: 10, files: ["AGENTS.md"] },
      },
    }),
  );
  assert.deepEqual(warnings, []);
  assert.match(failures[0], /CLAUDE\.md: .* with what it imports \(AGENTS\.md\)/);
});

test("fails a folder whose AGENTS.md and those above it are more than an agent reads together", () => {
  const chain = {
    "AGENTS.md": sized(12_000),
    "plugins/AGENTS.md": sized(12_000),
    "plugins/hr/AGENTS.md": sized(9_000),
  };
  const { failures } = judge(of(chain));
  assert.equal(CHAIN_BYTES, 32_768);
  assert.deepEqual(failures, [
    `plugins/hr/AGENTS.md: 33000 bytes with the AGENTS.md of the folders above it, over the ${CHAIN_BYTES} read together`,
  ]);
  // An override stands in for its folder's AGENTS.md: the chain is read with it alone.
  const overridden = judge(of({ ...chain, "plugins/hr/AGENTS.override.md": sized(8_000) }));
  assert.deepEqual(overridden.failures, []);
});
