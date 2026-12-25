// What a published plugin carries beside what its build wrote: the license, which has one source
// in the repository. `prepack` puts it next to what is packed, and `postpack` takes it out again;
// .gitignore keeps it out of git meanwhile. The license texts of the packages its bundles hold
// need no moving: the build writes them into `dist/`, which is packed whole (ADR-0032). Package
// scripts run in the plugin's directory, two levels below the root.
import { cpSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import process from "node:process";

/** What is copied from the repository's root, and where it lands in the package. */
const COPIES = [["LICENSE.md", "LICENSE.md"]];

const action = process.argv[2];
if (action === "copy") {
  for (const [from, to] of COPIES) {
    cpSync(resolve("..", "..", from), to);
  }
} else if (action === "remove") {
  for (const [, to] of COPIES) {
    rmSync(to, { force: true });
  }
} else {
  process.stderr.write("usage: node ../../scripts/pack-files.mjs copy|remove\n");
  process.exit(64);
}
