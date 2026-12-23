// What a published plugin carries beside its code: the license, which has one source in the
// repository, and the license texts of the packages its bundles hold, since a bundle passes their
// code on (ADR-0032). `prepack` puts both next to what is packed, and `postpack` takes them out
// again; .gitignore keeps them out of git meanwhile. Package scripts run in the plugin's
// directory, two levels below the root.
import { cpSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import process from "node:process";
import { bundledPackages, NOTICES, noticesOf } from "./bundled-packages.mjs";

/** What is copied from the repository's root, and where it lands in the package. */
const COPIES = [["LICENSE.md", "LICENSE.md"]];

const action = process.argv[2];
if (action === "copy") {
  for (const [from, to] of COPIES) {
    cpSync(resolve("..", "..", from), to);
  }
  writeFileSync(NOTICES, noticesOf(await bundledPackages(process.cwd())));
} else if (action === "remove") {
  for (const made of [...COPIES.map(([, to]) => to), NOTICES]) {
    rmSync(made, { force: true });
  }
} else {
  process.stderr.write("usage: node ../../scripts/pack-files.mjs copy|remove\n");
  process.exit(64);
}
