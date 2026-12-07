# Project rules

Every rule here is checked by `bun run check`. If a check and this file disagree, the check wins.

## Layout

- `src/app/` is the kernel: the runtime, request, env, errors, middleware, run-effect, security
  headers and the page shell. It imports only itself, `src/gen/` and required features and modules.
- A block is something the factory ships; a feature is yours. Both have the same shape.
  - `src/blocks/<name>/` is a block: `db`, `kv`, `email`, `email-templates`, `observability`, `analytics`, `ui`, `consent`, `auth`,
    `billing`, `uploads`, `ai`, `workflows`.
  - `src/blocks/shared/`: pure helpers two or more of them use, flat `.ts` files with tests,
    no `feature.json`, services, layers or React (rule `shared-lib`). It imports only `src/app`.
  - `src/features/<name>/` is a feature: `home` and `onboarding`, and the ones you add.
- Names are unique across both; `shared` is reserved. Tools find a folder by name.
- A feature or module owns its folder and the paths its `feature.json` lists in `files`, and
  nothing else. `software-factory-lint` (rule `feature-layout`) allows only this vocabulary inside a
  feature; make only the folders it needs:
  - folders: `api/` (server functions and services), `routes/` (file routes, served from the URL
    root), `components/` (React, with UI machines beside them), `hooks/` (`use-*.ts` hooks; one most
    features would use starts in `src/blocks/ui/hooks/`), `machines/` (lifecycle machines),
    `lib/` (pure helpers), `e2e/` (Playwright specs);
  - top-level files: `feature.json`, `TIMELINE.md`, `constants.ts`, `schema.ts`, `events.ts`,
    `errors.ts`, `layer.ts`, `nav.ts`, `viewer.ts`, `auth-plugins.ts`, `workflows.ts`, each with an
    optional sibling `*.test.ts`;
  - `*.machine.ts` only in `components/` or `machines/`, `use-*.ts` only in `hooks/`, `*.spec.ts`
    only in `e2e/`;
  - every feature has `feature.json` and `TIMELINE.md`. To change the list, edit `featureLayout`.
- `"required": true` ones can't be removed: `observability`, `analytics`, `ui`, `consent`, `home`.
- Imports (`software-factory-blocks check`): a block or feature imports the kernel, `src/gen/`,
  `blocks/shared`, required ones, and what its `requires` lists, transitively. Nothing in `src/blocks/`
  imports from `src/features/`.
- `src/routes/` holds only `__root.tsx`. `src/gen/routes.ts` mounts each feature's `routes/`.
- `bun run blocks:sync` writes `src/gen/`, `FEATURES.md`, `.dev.vars.example` and the bindings in
  `wrangler.jsonc`. Never edit those by hand; change a `feature.json` or the feature's own files.
- `software-factory-blocks check` fails on a file outside `src/app/`, `src/blocks/`, `src/features/`, `src/gen/`,
  `src/routes/__root.tsx` and `src/{start.ts,router.tsx,server.ts,styles.css}`.

## Before and after you change a feature

- Read `FEATURES.md`, then the feature's `TIMELINE.md`, before you change it.
- `TIMELINE.md` has three parts. Between `<!-- generated:start -->` and `<!-- generated:end -->`,
  `bun run blocks:sync` writes what the feature is and what it is wired to; `software-factory-blocks check`
  fails when that is stale. Between `<!-- machines:start -->` and `<!-- machines:end -->`,
  `bun run machines:print` writes each machine's diagram; `bun run test` fails when one is stale.
  Never edit either block by hand.
- Below them, people write `## Decisions` and `## History`, newest first, one line each:
  `- YYYY-MM-DD — <decision>. Why: <reason>. (<commit sha or PR URL>)` and
  `- YYYY-MM-DD — <what changed>. (<commit sha or PR URL>)`.
- Add a Decisions or History line with every change to a feature. With `.github/`, CI runs
  `bunx software-factory-lint timeline --base origin/<base>` on pull requests, which fails when a feature
  changed with no new line. The `no-timeline` label (or `TIMELINE_SKIP=1`) skips a trivial change.

## Code

- Effect for everything on the server. Services are `Context.Service` classes with a static `layer`.
  Errors are `Schema.TaggedError` classes, declared in their feature's `errors.ts` with a status and
  a safe message (rule `error-placement`). Validation is Effect Schema; zod is banned.
- No `throw`, `try/catch`, `process.env` or `Effect.run*` outside the edges in `software-factory-lint.json`.
  Server functions live in `api/` (rule `server-fn-placement`); they and server routes run effects
  through `runEffect` / `runResponse` from `src/app/run-effect.ts`. Write each `/api/` path once,
  in its feature's `constants.ts` (rule `no-repeated-api-path`).
- One `yield*` per expression (rule `no-nested-yield`): name the service, then call it.
- Names say what the code does. No comments, unless line one allows them (rule `no-comment`).
- Every outside call is an `Effect.tryPromise` inside `Effect.fn("Name.method")` or piped through
  `Effect.withSpan`; `outsideCall` in `src/blocks/shared/call.ts` does both.
- With `db`, name each migration for its change: `bun run db:generate add_invoices`. Bare, it fails.
- Log with `Effect.log*`, never `console`. Every line already carries the request id and user.
- With `auth`, sign-ins, sign-outs and plan changes pass through `Auth.handle` into analytics and
  `audit_log`. What on-call does is in `docs/runbook.md`; keep it true when you change a flow.
- Every flow a user can see, and every lifecycle, is an XState machine in a tested `*.machine.ts`;
  UI ones sit in `components/` with `e2e/<name>.paths.spec.ts`. Code beside a machine derives its
  event types (`derived-machine-types`). A `.tsx` holds one component, no class, no inline handler
  and no helper, hook or actor beside the component: those get a tested `.ts` of their own
  (`one-component-per-file`, `class-placement`, `no-inline-handler`, `no-component-helper`).
- New user-visible outcomes get an analytics event in the feature's `events.ts`, which also exports
  `metric`, its success measure and the events behind it (a test checks both); no personal data.
- Every source file in `src/app`, `src/blocks` and `src/features` has a sibling `*.test.ts` unless `software-factory-lint.json`
  exempts it. A test runs code; one that only restates constants fails (`no-restating-test`).
