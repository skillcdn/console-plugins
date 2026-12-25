// The packages a plugin's bundles hold, and what each says of its license. What a plugin ships is
// its bundles: the server module and the web bundle are built with everything they import bundled
// in, so the packages that matter are those a bundle pulls in, found by building each bundle in
// memory with a metafile, as the plugin's build.mjs builds it. scripts/check-licenses.mjs holds
// each to a permissive license and to carrying its text; the text itself is written into the
// package by the plugin's build, with the console's writeNotices (ADR-0032). No network.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import { build } from "esbuild";

/** The root directory of the package a file belongs to (`.../node_modules/<name>`, scoped or not); none for a file of the plugin's own. */
export function packageRootOf(file) {
  const parts = file.split(sep);
  const at = parts.lastIndexOf("node_modules");
  if (at === -1 || parts[at + 1] === undefined) return undefined;
  const scoped = parts[at + 1].startsWith("@");
  return parts.slice(0, at + (scoped ? 3 : 2)).join(sep);
}

/** The bundles a plugin ships, built as build.mjs builds them but kept in memory, and the files each pulled in. */
async function bundledFiles(pluginDir) {
  const inputs = new Set();
  for (const [entry, platform] of [
    ["src/server/index.ts", "node"],
    ["src/web/index.ts", "browser"],
  ]) {
    if (!existsSync(join(pluginDir, entry))) continue;
    const result = await build({
      entryPoints: [join(pluginDir, entry)],
      bundle: true,
      write: false,
      metafile: true,
      platform,
      format: "esm",
      target: platform === "node" ? "node24" : "es2022",
      absWorkingDir: pluginDir,
      logLevel: "silent",
    });
    for (const input of Object.keys(result.metafile.inputs)) {
      inputs.add(resolve(pluginDir, input));
    }
  }
  return inputs;
}

/** A file of a package's root that is the text of its license or the notice that goes with it. */
const LICENSE_FILE = /^(licen[cs]e|copying|notice)(-[a-z0-9]+)?(\.(md|markdown|txt))?$/i;

/** The license texts and notices a package carries at its root, each with its file's name, in order. */
export function licenseTextsOf(packageRoot) {
  return readdirSync(packageRoot, { withFileTypes: true })
    .filter((entry) => entry.isFile() && LICENSE_FILE.test(entry.name))
    .map((entry) => entry.name)
    .sort()
    .map((name) => ({ name, text: readFileSync(join(packageRoot, name), "utf8") }));
}

/**
 * The packages a plugin's bundles hold, by name: each with its version, the license its
 * package.json declares and the texts it carries.
 */
export async function bundledPackages(pluginDir) {
  const packages = new Map();
  for (const file of await bundledFiles(pluginDir)) {
    const packageRoot = packageRootOf(file);
    if (packageRoot === undefined || packages.has(packageRoot)) continue;
    const manifest = JSON.parse(readFileSync(join(packageRoot, "package.json"), "utf8"));
    packages.set(packageRoot, {
      name: String(manifest.name),
      version: String(manifest.version),
      license: typeof manifest.license === "string" ? manifest.license : "(none declared)",
      texts: licenseTextsOf(packageRoot),
    });
  }
  return [...packages.values()].sort((a, b) => a.name.localeCompare(b.name));
}
