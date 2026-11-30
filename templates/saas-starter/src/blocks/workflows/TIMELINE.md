<!-- generated:start -->
<!-- Written by `software-factory-blocks sync` from feature.json and the source. Edits here are lost. -->

# Workflows (`workflows`)

The pieces a feature builds a durable Cloudflare Workflow from: an entrypoint whose steps are Effects, step tracing, and a client that starts one run per id.

- Kind: block, optional; `software-factory-blocks remove workflows` takes it out
- Depends on: none
- Used by: [onboarding](../../features/onboarding/TIMELINE.md)
- Bindings: none
- Vars: none
- Secrets: none
- Also owns: none
- Feeds: `src/gen/errors.ts`
- Routes: none
- Services: none
- Errors: `WorkflowError`
- Events: none
- Machines: none
<!-- generated:end -->

## Decisions

<!-- Newest first, one line each: - YYYY-MM-DD — <decision>. Why: <reason>. (<commit sha or PR URL>) -->

- 2026-11-30 — This block holds no workflow of its own: a feature extends `EffectWorkflow` in its `workflows.ts` and declares the binding in its `feature.json`. Why: blocks never import from `src/features`, so the steps live with the feature that owns them, as `onboarding` shows.
- 2026-11-24 — Each step runs in a fresh runtime whose request id is the workflow instance id. Why: every log line from one run shares an id.

## History

<!-- Newest first, one line each: - YYYY-MM-DD — <what changed>. (<commit sha or PR URL>) -->
