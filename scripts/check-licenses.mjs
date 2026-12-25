// What a plugin ships is what its bundles hold: the server module and the web bundle are built
// with everything they import bundled in, and a deployment installs the package into its image.
// So the license that matters is that of every package a bundle pulls in, and nothing else here
// ships: the development tools (TypeScript, Vitest, esbuild, Biome, Turborepo, the changesets, the
// skillcdn command) stay on the machine that builds. This reads the packages each plugin's
// bundles hold (scripts/bundled-packages.mjs) and holds each to a permissive license, no copyleft
// and nothing source-available, and to carrying the text of its license, which the plugin's build
// writes into dist/THIRD-PARTY-NOTICES.txt for the package to pass on (docs/agreement/code.md,
// Dependencies; ADR-0032). Part of `pnpm check`; no network.
import { existsSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import process from "node:process";
import { bundledPackages } from "./bundled-packages.mjs";

const root = resolve(import.meta.dirname, "..");

/** SPDX identifiers that permit bundling and redistribution without conditions we cannot meet. */
const ALLOWED = new Set([
  "MIT",
  "MIT-0",
  "ISC",
  "0BSD",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "Apache-2.0",
  "BlueOak-1.0.0",
  "CC0-1.0",
  "Unlicense",
  "Python-2.0",
  "CC-BY-4.0",
  "Zlib",
]);

/** `(MIT OR Apache-2.0)` is fine when one side is; `MIT AND X` only when both are. */
function allowed(expression) {
  const trimmed = expression.trim().replace(/^\(|\)$/g, "");
  if (/\bOR\b/i.test(trimmed)) return trimmed.split(/\s+OR\s+/i).some(allowed);
  if (/\bAND\b/i.test(trimmed)) return trimmed.split(/\s+AND\s+/i).every(allowed);
  return ALLOWED.has(trimmed);
}

const plugins = readdirSync(join(root, "plugins"), { withFileTypes: true })
  .filter(
    (entry) => entry.isDirectory() && existsSync(join(root, "plugins", entry.name, "package.json")),
  )
  .map((entry) => entry.name)
  .sort();

const offenders = [];
const summary = [];
for (const key of plugins) {
  const packages = await bundledPackages(join(root, "plugins", key));
  for (const found of packages) {
    if (!allowed(found.license)) {
      offenders.push(`${key} bundles ${found.name}@${found.version}: ${found.license}`);
    }
    if (found.texts.length === 0) {
      offenders.push(
        `${key} bundles ${found.name}@${found.version}, which carries no license text to pass on`,
      );
    }
  }
  const names = packages.map((found) => `${found.name}@${found.version}`);
  summary.push(
    `${key} bundles ${names.length} package${names.length === 1 ? "" : "s"} (${names.join(", ")})`,
  );
}

if (offenders.length > 0) {
  process.stderr.write("a plugin bundles a package that may not ship as it is:\n");
  for (const line of offenders) process.stderr.write(`- ${line}\n`);
  process.exit(1);
}
process.stdout.write(
  `licenses: ${summary.join("; ")}; all under allowed licenses, each with its text\n`,
);
