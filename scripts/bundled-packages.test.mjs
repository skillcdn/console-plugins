// Holds what the license check reads of the packages a plugin's bundles hold
// (scripts/bundled-packages.mjs, ADR-0032): which package a bundled file belongs to, and which
// files of a package are its license and its notice. What the notices file says of each package
// is the console's writeNotices, held by the console's tests and, of each plugin's own file, by
// the plugin's src/check.test.ts.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, sep } from "node:path";
import { test } from "node:test";
import { licenseTextsOf, packageRootOf } from "./bundled-packages.mjs";

test("a file belongs to the package whose folder holds it, scoped or not", () => {
  const at = (...parts) => parts.join(sep);
  assert.equal(
    packageRootOf(at("r", "node_modules", "zod", "v4", "index.js")),
    at("r", "node_modules", "zod"),
  );
  assert.equal(
    packageRootOf(at("r", "node_modules", "@skillcdn", "console", "dist", "plugin.js")),
    at("r", "node_modules", "@skillcdn", "console"),
  );
  assert.equal(
    packageRootOf(at("r", "node_modules", ".pnpm", "a@1", "node_modules", "a", "index.js")),
    at("r", "node_modules", ".pnpm", "a@1", "node_modules", "a"),
  );
  assert.equal(packageRootOf(at("r", "plugins", "hr", "src", "server", "index.ts")), undefined);
});

test("a package's texts are its license and its notice, and no other file", () => {
  const root = mkdtempSync(join(tmpdir(), "bundled-"));
  try {
    for (const name of [
      "LICENSE",
      "NOTICE",
      "LICENSE-MIT.txt",
      "licence.md",
      "COPYING",
      "license-checker.js",
      "README.md",
      "notices.json",
    ]) {
      writeFileSync(join(root, name), `the text of ${name}`);
    }
    mkdirSync(join(root, "LICENSES"));
    assert.deepEqual(
      licenseTextsOf(root).map((found) => found.name),
      ["COPYING", "LICENSE", "LICENSE-MIT.txt", "NOTICE", "licence.md"],
    );
    assert.equal(licenseTextsOf(root)[1]?.text, "the text of LICENSE");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
