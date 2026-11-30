<!-- generated:start -->
<!-- Written by `software-factory-blocks sync` from feature.json and the source. Edits here are lost. -->

# Onboarding (`onboarding`)

A durable onboarding Cloudflare Workflow, built on the workflows block, whose steps run in the order a state machine sets.

- Kind: feature, optional; `software-factory-blocks remove onboarding` takes it out
- Depends on: [workflows](../../blocks/workflows/TIMELINE.md)
- Used by: none
- Bindings: `ONBOARDING_WORKFLOW` (workflow)
- Vars: none
- Secrets: none
- Also owns: none
- Feeds: `src/gen/layers.ts`, `src/gen/events.ts`, `src/gen/workflows.ts`
- Routes: none
- Services: `Onboarding`
- Errors: none
- Events: `onboarding_completed`, `onboarding_started`
- Machines: `machines/onboarding.machine.ts`. Diagrams under Machines, from `bun run machines:print`.
<!-- generated:end -->

<!-- machines:start -->

## Machines

Written by `bun run machines:print`. `bun run test` fails when a diagram is out of date.

### onboarding

Source: `src/features/onboarding/machines/onboarding.machine.ts`

```mermaid
stateDiagram-v2
  [*] --> welcome
  welcome --> wait : STEP_DONE
  wait --> nudge : STEP_DONE
  nudge --> done : STEP_DONE
  done --> [*]
```

<!-- machines:end -->

## Decisions

<!-- Newest first, one line each: - YYYY-MM-DD — <decision>. Why: <reason>. (<commit sha or PR URL>) -->

- 2026-11-24 — No HTTP trigger and no `WORKFLOWS_TRIGGER_TOKEN`: server code starts and reads runs through the `Onboarding` service, which takes the `ONBOARDING_WORKFLOW` binding from the Worker's env. Why: the binding is already typed in the env, so a public endpoint behind a token was needless. The `workflows` block supplies the entrypoint, the step tracing and the client; this feature holds the steps. Nothing calls `Onboarding.start` out of the box; call it from your own server code, for example after sign-up.
- 2026-11-24 — Onboarding runs have the id `onboarding-<userId>`, and starting one that exists returns it; user ids are letters, digits, `-` and `_`, up to 64. Why: a retried trigger started a second run with duplicate steps and events.
- 2026-11-24 — The onboarding step order comes from `machines/onboarding.machine.ts`, and a test checks that `runOnboarding` follows it. Why: the diagram is always what production runs.
- 2026-11-24 — Without the `ONBOARDING_WORKFLOW` binding the service fails with `NotConfigured`. Why: the rest of the app keeps working.

## History

<!-- Newest first, one line each: - YYYY-MM-DD — <what changed>. (<commit sha or PR URL>) -->
