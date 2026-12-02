---
"@seanningtatum/software-factory-lint": patch
---

`no-process-env` now sees `process` through a default or namespace import of `node:process` and through `const alias = process`. `no-run-effect` sees `Effect["runPromise"]`. `derived-machine-types` sees an `interface` with a `type: "…"` member. The machine check refuses an initial state that starts an actor with `spawnChild` in its entry.
