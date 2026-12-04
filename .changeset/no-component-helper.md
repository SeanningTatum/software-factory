---
"@seanningtatum/software-factory-lint": minor
"@seanningtatum/create-software-factory": patch
---

A new rule, `no-component-helper`: beside its component a `.tsx` file may hold only imports, types, plain data and a route's `Route`. A helper, hook or actor moves to a `.ts` file of its own, where the test map asks for a test. A feature may now have a `hooks/` folder, and `use-*.ts` files go only there; a hook most features would use goes in the `ui` block's. The template's own components and hooks follow both.
