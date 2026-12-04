# software-factory

A monorepo for a SaaS template (TanStack Start on Cloudflare Workers, written in Effect) and the CLI
that builds projects from it.

## Layout

| Path                      | What it is                                                                                                                             |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `templates/saas-starter/` | The template, with every feature on. Its own `CLAUDE.md` holds the code rules.                                                         |
| `apps/cli/`               | `create-software-factory`: `create`, `add`, `remove`, `setup`, `github`, `harness`. Ships the template, `claude/`, `.husky/`.          |
| `apps/docs-website/`      | The docs site: a project `create` made with the required features only. It keeps its own timelines, as any project does.               |
| `packages/biome-config/`  | Shared Biome rules (published).                                                                                                        |
| `packages/tsconfig/`      | Shared TypeScript presets (published).                                                                                                 |
| `packages/lint/`          | `software-factory-lint`: house rules, test map, feature layout, timeline gate, machine checker (published).                            |
| `packages/blocks/`        | `software-factory-blocks`: feature manifests, the generators for `src/gen`, `FEATURES.md` and timelines, add/remove/prune (published). |
| `claude/`                 | The Claude harness the CLI ships to new projects, as plain files. A stand-in until B-08.                                               |

## Rules

- **Read `docs/product/FOUNDATION.md` before any product, UI or UX work on the factory itself:** the
  README, the docs site and what the CLI prints. Stop if the work conflicts with an anti-goal, and
  ask before deciding anything its Open section leaves unsettled. It does not describe the
  template's placeholder SaaS.
- **A block is what the factory ships; a feature is a project's own.** Blocks live in
  `src/blocks/<name>/` (`db`, `kv`, `email`, `email-templates`, `observability`, `analytics`, `ui`,
  `consent`, `auth`, `auth-email`, `billing`, `uploads`, `ai`, `workflows`), shared pure helpers in
  `src/blocks/shared/`. Features live in `src/features/<name>/`; the template ships `home` there, the
  page a project rewrites first, and `onboarding`, an optional one that shows a feature built on
  the `workflows` block.
- **Nothing in `src/blocks/` imports from `src/features/`.** A block is an abstraction a feature
  uses, never the reverse; `software-factory-blocks check` refuses it.
- **A block or feature owns one folder and nothing else**, plus the paths its `feature.json` lists
  in `files`. Names are unique across both; tools find the folder from the name. The kernel
  is `src/app/`. Shared wiring is generated into `src/gen/` by `software-factory-blocks sync`; never
  hand-edit it. Required ones (`"required": true`: `observability`, `analytics`, `ui`, `consent`,
  `home`) can't be removed; `db`, `kv`, `email`, `auth`, `billing`, `workflows`, `uploads`, `ai` and
  `onboarding` can. An `"auto": true` one (`auth-email`, `email-templates`) is never chosen: it is
  on exactly when everything it requires is, and leaves with any of them.
- **Read `FEATURES.md` and the feature's `TIMELINE.md` first, and add no lines to it.** The template
  is boilerplate: only a project made from it keeps a timeline, and the CLI starts each one's
  History afresh. Here History stays empty, and a Decisions line that a change makes untrue is
  fixed or deleted. This overrides the template's own `CLAUDE.md` and `FEATURES.md`, which tell the
  projects made from it to add a line with every change.
- **The template never depends on this repo's layout.** It imports `@seanningtatum/software-factory-*` packages by
  name; the CLI's bundle step swaps `workspace:*` for published versions.
- **A change to the template is proven by the feature matrix**, not only by the template's own
  tests: `bun run --filter @seanningtatum/create-software-factory test:matrix`. It scaffolds the required features
  alone, each optional one with what it requires, and everything together, then runs every gate on
  each.
- **The template keeps one migration, `drizzle/0000_init.sql`.** After a schema change, delete
  `drizzle/*.sql` and `drizzle/meta/`, and run `bun run db:generate init`. New projects never see
  it: the CLI's bundle leaves `drizzle/` out and `create` generates their own `0000_init.sql`.
- Server code in the template is Effect; every flow and lifecycle is an XState machine. The rules and
  the gates that enforce them are in `templates/saas-starter/CLAUDE.md`.

## Open work

`BACKLOG.md` lists it in order, one item per change, in a fixed format. Add new work there in that
format; when an item is done, delete it and update its row in `SCORECARD.md` in the same change.

## Commands

```bash
bun install
bun run check                                              # lint, typecheck, test, build everywhere
bun run --cwd templates/saas-starter dev                   # work on the template
bun run --filter @seanningtatum/create-software-factory test:matrix       # prove every feature combination
node apps/cli/dist/index.js my-app --features db,auth      # try the CLI (after bun run build)
```

## Commits

Husky runs two hooks from `.husky/` on every commit. `bun install` turns them on, so run it first
in a fresh clone or worktree. The CLI's bundle ships the same two files to each new project that
asks for them, so a change to a hook is a change to what `create` hands out.

- **The message is a conventional commit:** `type(scope): subject`, with the type one of `feat`,
  `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`. The scope is
  required and names the part that changed: `template`, `cli`, a package or a feature, or `global`
  for a change across them. The subject says what changed, as in `fix(billing): keep Stripe's
  status after a late webhook`.
- **A commit does one thing and adds at most 400 lines of code.** Markdown, lockfiles, `src/gen/`
  and `drizzle/` do not count. Commit each step of a feature as soon as it works (the schema, then
  the service, then the page), each with its tests, instead of one commit at the end.
- **A pull request into `staging` is squashed, and its title is the commit.** `title.yml` holds the
  title to the same rule as a commit message, and the `staging` ruleset requires it.
- **When a hook refuses a commit, fix the commit.** Split it with `git add -p` or file by file.
  Never pass `--no-verify` unless the owner says to.

## Claude harness

`claude/` holds the files the CLI ships. Its bundle copies them into each new project's `.claude/`
and records a hash per file in `harness.lock.json`; `create-software-factory harness check|sync`
compares and refreshes it. They are plain files in this repo, not a submodule.

Its workflows are blocks, like features: a script in `claude/workflows/` does the agent work and a
command in `claude/commands/` owns every stop for the human. `claude/README.md` has the rules for
adding one. `/foundation` is the first; the others build on the file it writes.

**A workflow ships only with a golden test.** `evals/<name>/` holds its cases, checks and saved real
outputs; `bun run check` fails a script in `claude/workflows/` without them. After a change to a
prompt, run the cases again and replace the saved outputs (`evals/README.md`).

The skills and agents for work on this repo live in the Home Repo, `claude-config`, which points
here. Start sessions there.

## Releasing

`staging` is the default branch. `production` gets no pull requests and no commits of its own:
`bun run promote` tags `staging`'s tip `v*` and fast-forwards `production` to it, so both branches
share one head (`.github/rulesets/`; the checks must have passed on that commit). Stack small pull
requests on each other: they get `pr.yml`; the one into `staging` gets `check.yml`. The template
ships the same model to new projects, with one tagged push in place of the script and its own
promote button: `templates/saas-starter/docs/branches.md` draws that flow. `create` asks before it
adds `.github/`; `--no-github` leaves it out.

`bun run changeset` to describe a change, then merge. On `staging`, `release.yml` opens the version
pull request; on `production` it publishes `packages/*` under the
owner's npm scope, `@seanningtatum`, with the CLI as
`@seanningtatum/create-software-factory`. Its command is still `create-software-factory`.

`RELEASING.md` has the steps: merge the version pull request, wait for the checks, `bun run
promote`. Never merge into `production` or force-push it. `/release` has Claude follow it.
