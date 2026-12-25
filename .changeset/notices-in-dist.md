---
"@skillcdn/console-plugin-hr": patch
"@skillcdn/console-plugin-messenger": patch
---

The license texts and notices of the code the bundles hold now stand in `dist/THIRD-PARTY-NOTICES.txt` of the package, beside the bundles, where they stood in `THIRD-PARTY-NOTICES.txt` at its root. The plugin's build writes the file, with `writeNotices` of console 0.8.1, as a plugin begun from the console's template does; it names the same packages, each with its license text and its notice, the console's among them. Nothing changes in what the plugin does or in the consoles it runs on, and there is nothing to change on installing it.
