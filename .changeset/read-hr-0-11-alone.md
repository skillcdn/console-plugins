---
"@skillcdn/console-plugin-messenger": patch
---

The messenger reads HR 0.11 alone, where it read every HR from 0.2: the Connection page and `status` now say `>=0.11.0 <0.12.0`. An HR before 0.11 is built for a console before 0.8, which refuses this messenger, so none could run beside it. Nothing changes in what the plugin does with HR 0.11, and there is nothing to change on installing it.
