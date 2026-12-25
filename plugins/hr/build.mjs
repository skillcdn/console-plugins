// Builds the plugin as the console installs it: the server module, one ESM file with everything
// it runs bundled in; the web bundle, self-contained, with what a page imports when it is opened
// split off beside it, so that a widget does not carry the editor; its stylesheet, with what it
// imports pulled in; and, since a bundle passes on the code of the packages it holds, whose that
// is, with their licenses. The tests build the same way before checking the package.
import { rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { writeNotices } from "@skillcdn/console/plugin/build";
import { build } from "esbuild";

/** Builds the plugin whose root is `root` into its `dist/`. */
export async function buildPlugin(root) {
  // The split files are named by what they hold, so that the last build's would stay behind.
  rmSync(join(root, "dist/web"), { recursive: true, force: true });
  // Every path the bundler names is from the plugin's root, wherever the build is run.
  const shared = { absWorkingDir: root, bundle: true, metafile: true, logLevel: "warning" };
  const server = await build({
    ...shared,
    entryPoints: ["src/server/index.ts"],
    platform: "node",
    format: "esm",
    target: "node24",
    outfile: "dist/server/index.js",
  });
  const web = await build({
    ...shared,
    entryPoints: ["src/web/index.ts"],
    platform: "browser",
    format: "esm",
    target: "es2022",
    splitting: true,
    outdir: "dist/web",
    chunkNames: "chunks/[name]-[hash]",
    minify: true,
  });
  const styles = await build({
    ...shared,
    entryPoints: ["src/web/index.css"],
    outfile: "dist/web/index.css",
  });
  // The split files are outputs of the web build, so what they hold is in its metafile.
  const metafiles = [server, web, styles].map((built) => built.metafile);
  for (const name of await writeNotices(root, metafiles)) {
    process.stderr.write(
      `${name} came with no license text, and a bundle holds its code: ask its author\n`,
    );
  }
}

const here = fileURLToPath(import.meta.url);
if (process.argv[1] !== undefined && resolve(process.argv[1]) === here) {
  await buildPlugin(dirname(here));
}
