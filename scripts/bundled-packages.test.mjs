// Holds what a package is given of the licenses its bundles pass on (scripts/bundled-packages.mjs,
// ADR-0032): which files of a package are its license and its notice, what the notices file says
// of each package, and that a package with no text to pass on stops the packing.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, sep } from "node:path";
import { test } from "node:test";
import { licenseTextsOf, noticesOf, packageRootOf } from "./bundled-packages.mjs";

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

test("the notices name every package with its license, its text and its notice", () => {
  const text = noticesOf([
    {
      name: "@example/console",
      version: "1.2.3",
      license: "Apache-2.0",
      texts: [
        { name: "LICENSE", text: "Apache License\nVersion 2.0\n" },
        { name: "NOTICE", text: "Example Console\nCopyright someone\n" },
      ],
    },
    { name: "tiny", version: "0.1.0", license: "MIT", texts: [{ name: "LICENSE", text: "MIT" }] },
  ]);
  assert.match(text, /^Third-party notices\n/);
  const console_ = text.indexOf("@example/console 1.2.3 (Apache-2.0)");
  const license = text.indexOf("--- LICENSE ---\n\nApache License\nVersion 2.0\n");
  const notice = text.indexOf("--- NOTICE ---\n\nExample Console\nCopyright someone\n");
  const tiny = text.indexOf("tiny 0.1.0 (MIT)");
  assert.ok(console_ > 0 && console_ < license && license < notice && notice < tiny);
  assert.ok(text.endsWith("--- LICENSE ---\n\nMIT\n"));
});

test("a package that carries no license text stops the packing", () => {
  assert.throws(
    () =>
      noticesOf([
        {
          name: "kept",
          version: "1.0.0",
          license: "MIT",
          texts: [{ name: "LICENSE", text: "MIT" }],
        },
        { name: "bare", version: "2.0.0", license: "MIT", texts: [] },
      ]),
    /no license text at the root of bare@2\.0\.0/,
  );
});
