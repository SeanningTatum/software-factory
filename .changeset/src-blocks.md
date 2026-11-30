---
"@seanningtatum/software-factory-lint": minor
"@seanningtatum/software-factory-blocks": minor
"@seanningtatum/create-software-factory": minor
---

Shipped blocks now live flat in `src/blocks/<name>/`, with shared helpers in `src/blocks/shared/`; the `core/` group and its one-kind rule are gone. `src/features/` holds a project's own features, starting with `home` and the optional `onboarding`. Nothing in `src/blocks/` may import from `src/features/`. The `workflows` block is now only the pieces a workflow is built from. An existing project moves its folders to match and rewrites its `#/features/` imports.
