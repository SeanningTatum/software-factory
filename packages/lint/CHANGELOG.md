# @seanningtatum/software-factory-lint

## 0.5.0

### Minor Changes

- 6e6b997: A new rule, `no-component-helper`: beside its component a `.tsx` file may hold only imports, types, plain data and a route's `Route`. A helper, hook or actor moves to a `.ts` file of its own, where the test map asks for a test. A feature may now have a `hooks/` folder, and `use-*.ts` files go only there; a hook most features would use goes in the `ui` block's. The template's own components and hooks follow both.
- 55a9fb9: Shipped blocks now live flat in `src/blocks/<name>/`, with shared helpers in `src/blocks/shared/`; the `core/` group and its one-kind rule are gone. `src/features/` holds a project's own features, starting with `home` and the optional `onboarding`. Nothing in `src/blocks/` may import from `src/features/`. The `workflows` block is now only the pieces a workflow is built from. An existing project moves its folders to match and rewrites its `#/features/` imports.

### Patch Changes

- a10ee5d: `no-process-env` now sees `process` through a default or namespace import of `node:process` and through `const alias = process`. `no-run-effect` sees `Effect["runPromise"]`. `derived-machine-types` sees an `interface` with a `type: "…"` member. The machine check refuses an initial state that starts an actor with `spawnChild` in its entry.

## 0.4.0

### Minor Changes

- a1fdbf2: Renamed from `create-tanstack-cf-saas` and `@tanstack-cf-saas/*`: the CLI is `create-software-factory` and
  the packages are `@seanningtatum/software-factory-*`. The bins are now
  `software-factory-blocks` and `software-factory-lint`, and a project's config files are
  `software-factory.json` and `software-factory-lint.json`. A project made with the old names must
  rename those two files and its dependencies by hand.

### Patch Changes

- ef09dc6: `add` works in a project that has features of its own; it threw `Unknown feature` for any name the template lacks. `setup --var` refuses a key a feature declares as a secret, because a var is written to the committed `wrangler.jsonc`. A personal PostHog key is masked as it is typed. A refused commit of `wrangler.jsonc` at the end of the wizard's Cloudflare step is now a warning, so `create` still says what it made. Edits to a `wrangler.jsonc` that opens with a `/** */` comment keep the file's indent. Generated files and lint output sort by code unit, so they no longer change with the machine's locale. `@seanningtatum/software-factory-lint` exports `byCodeUnit`.

## 0.3.0

### Minor Changes

- 798ee27: New rule `no-comment`: a file holds no comments unless it opens, before any code, with `// cf-saas-lint allow comments`. Tool directives (`biome-ignore`, `@ts-`, `/// <reference>`) are not comments. A file that allows them is still held to `no-useless-comment` and `no-duplicate-comment`. The line itself is refused in a file with no comments left. To adopt it, delete a file's comments or add that line at its top.

## 0.2.0

### Minor Changes

- eb3d778: Add `derived-machine-types`: in a file that imports xstate or a `*.machine.ts`, an event type written
  by hand (`{ type: "START"; ... }`) fails; derive it with `EventFrom` or `ActorRefFrom<...>["send"]`.
- 1048754: Three new rules. `no-inline-handler`: a JSX prop takes a named function (`onClick={signOut}`), not an inline one; tests are exempt. `no-useless-comment`: no commented-out code, `TODO`/`FIXME` markers, divider lines or empty comments. `no-duplicate-comment`: the same comment of five words or more may appear only once across the linted files.
- eb3d778: Add three lint rules. `server-fn-placement`: a feature's `createServerFn` calls live in its `api/`,
  and pages import them. `no-repeated-api-path`: an `/api/` path is written in one file only, apart
  from the route's own `createFileRoute` call and tests. The template moves its page server functions
  into each feature's `api/loaders.ts` and its auth paths into `auth/constants.ts`.
  
  `no-restating-test`: a test whose every `expect` checks an imported constant against a literal
  fails, since it repeats the source. Projects list such declaration-only files in `testExempt`; the
  template now exempts `constants.ts`.
- eb3d778: Add three lint rules: `one-component-per-file` (a `.tsx` file declares one component),
  `class-placement` (no classes in React files or `components/`, none inside a function) and
  `error-placement` (error classes live in their feature's `errors.ts`, or `src/app/errors.ts` for the
  kernel). The template moves its error classes into each feature's `errors.ts` and splits `plan-card.tsx`.

### Patch Changes

- 9dbd52b: Seven regexes no longer backtrack on long input. The template's log redaction took seconds on a 200 kB line with no email in it; it now takes milliseconds. `create` collapses runs of dashes in a name taken from the folder. The template's `CardTitle` and `Label` pass their content and `htmlFor` through by name, so screen-reader checks can see them.
- 03f7e2c: Three gates no longer pass by mistake. `no-run-effect` sees Effect 4's `run…With` runners and a runner passed as a value (`xs.map(Effect.runSync)`), not only a call. `cf-saas-lint timeline --base <ref>` fails when git can't find `<ref>`, and `cf-saas-lint` fails when no file matches `include`; both used to pass on nothing. `file-size` no longer counts the final newline, so a file of exactly `maxLines` lines passes.
- 9dbd52b: Biome's `useArraySortCompare` is on: every `sort()` names its order. `blocks` and `lint` sort by code unit, as before, so generated files do not change.

## 0.1.0

### Minor Changes

- 33d05bf: `cf-saas-lint` adds the `rules-file` rule: it fails when `CLAUDE.md` runs past `maxRulesLines` (80 by default) or names something that is not there: a backticked path whose top folder exists but which does not, a `bun run` script missing from `package.json`, or a "rule `x`" that is not a rule.
  
  The template it ships now writes an `audit_log` row for every sign-up, sign-in (failed ones too), sign-out and plan change; posts the first error of a burst to an optional `ALERT_WEBHOOK_URL`; ships `docs/runbook.md`; ties a consented anonymous id to the user at sign-up and sign-in, and resets it at sign-out; and has each feature's `events.ts` export a `metric` that a test checks against the event catalog.
- 769aaff: Arrange projects by feature: `src/app/` is the kernel and each feature lives in `src/features/<name>/` with a `feature.json` and a `TIMELINE.md`. `d1` is now `db` and `r2` is now `uploads`. The CLI takes `--features` (`--blocks`, `d1` and `r2` still work), and a new project's timelines start with one History line. `cf-saas-lint` adds the `feature-layout` rule and the `timeline` gate.
  
  Add a `core` group. Core holds shared modules of one kind: components only, or services and helpers only. A module with both, or with a page, is a feature. `db`, `kv`, `observability`, `analytics` and `ui` move to `src/features/core/<name>/`; shared pure helpers (`outsideCall`, `binding`) live in `src/features/core/lib/`; `consent`, `home`, `auth`, `billing`, `uploads` and `workflows` stay in `src/features/<name>/`. Names stay flat, so `--features db,kv` and `remove kv` are unchanged.
  
  - Breaking: the manifest flag `"core": true` is now `"required": true`; `cf-saas-blocks` refuses a `feature.json` that still has `core` and says to rename it.
  - `@tanstack-cf-saas/blocks`: `loadManifests` reads both levels and returns `Feature` (a manifest plus its `dir`); adds `featureDir`, `isCoreModule`, `CORE_DIR`, `SHARED_LIB_DIR`, `SHARED_LIB`, `RESERVED_NAMES` and the `Features` type. `timelinePath` and `scanFeature` take a folder instead of a name. `FEATURES.md` groups core modules and features. `check` enforces the core import rules: nothing in core imports a feature outside it, `core/lib` imports only `src/app`.
  - `@tanstack-cf-saas/lint`: `feature-layout` holds each core module to one kind and `core/lib` to flat `.ts` files; the new `shared-lib` rule keeps services, layers and React out of `core/lib`. `featureLayout.core` configures it. `{feature}` in the test map and the timeline gate use the folder (`core/kv`). Glob braces may hold globs (`{*,core/*}`). Adds `placeOf` and `coreRule`.
  - `create-tanstack-cf-saas`: scaffold, prune, `add` and `remove` follow the two levels; the matrix's core-only combination is now called `required`.
- 0408a75: The test map now needs a browser spec for every route file: `e2e/<route>.route.spec.ts`, where `{route}` is the path under `routes/` with `/` as `.` and `$` dropped. A core module's routes take theirs in `home`. A map entry with `always: true` also applies to files in `testExempt`.
  
  The template it ships has a working and a failing browser spec for each page and API route, an axe scan in every page spec, coverage floors in `bun run test`, and a size budget for every page: `bun run size` now fails on a page with no budget.

### Patch Changes

- 9495429: `add` no longer overwrites a file the project already has (such as its own `drizzle.config.ts`): it stops and names the paths. It also checks for name clashes before it copies anything, so a clash leaves no stray folder behind. A feature manifest may not list `.git` or `node_modules` in `files`.
  
  `sync` and `check` treat CRLF and LF text as equal, so a Windows checkout is not reported stale. Each project made by `create` now gets its own rate-limit `namespace_id`s (they are account-wide on Cloudflare), and `sync` keeps the ones in `wrangler.jsonc`.
  
  `harness check` exits 1 when files changed or are missing, and writes lock keys with `/` on Windows. `setup --var FOO` without `=` is an error. `setup` keeps the indent of `wrangler.jsonc`, and a space in the project path no longer breaks wrangler on Windows. The feature matrix fails on an unknown `--only`, and also removes and re-adds each feature and runs `cf-saas-blocks check` after each step.
- 5c091fd: `cf-saas-lint` now reads source through `@typescript/typescript6` instead of `typescript`. TypeScript 7 no longer ships the JavaScript API the linter parses with, so a project on TypeScript 7 crashed on lint. The linter brings its own copy now, and works whichever TypeScript the project compiles with.
- 60d28cb: New lint rule `no-nested-yield`: a `yield*` may not sit inside another `yield*` in the same generator, in source or tests. Write `const uploads = yield* Uploads;` and then `yield* uploads.list(...)`, not `yield* (yield* Uploads).list(...)`. The template's routes, onboarding steps and tests are rewritten to match.
- 7fe29b2: `cf-saas-lint timeline` with no `--base` now compares with `origin/staging` first, then `origin/main`, then the last commit. Projects made by the CLI have `staging` as their default branch, so the old default fell through to the last commit and missed earlier ones.
