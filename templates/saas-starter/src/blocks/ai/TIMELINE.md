<!-- generated:start -->
<!-- Written by `software-factory-blocks sync` from feature.json and the source. Edits here are lost. -->

# AI (`ai`)

Workers AI behind an Effect Ai service, with every call sent through an AI Gateway, a rate-limited chat endpoint and a sample chat page.

- Kind: block, optional; `software-factory-blocks remove ai` takes it out
- Depends on: [auth](../auth/TIMELINE.md)
- Used by: none
- Bindings: `AI` (ai), `AI_LIMITER` (ratelimit)
- Vars: `AI_GATEWAY_ID`, `AI_MODEL`
- Secrets: none
- Also owns: none
- Feeds: `src/gen/layers.ts`, `src/gen/errors.ts`, `src/gen/events.ts`, `src/gen/nav.ts`, `src/gen/routes.ts`
- Routes: `/api/ai/chat`, `/chat`
- Services: `Ai`
- Errors: `AiError`
- Events: `ai_reply_started`
- Machines: `components/chat.machine.ts`. Diagrams under Machines, from `bun run machines:print`.
<!-- generated:end -->

<!-- machines:start -->

## Machines

Written by `bun run machines:print`. `bun run test` fails when a diagram is out of date.

### chat

Source: `src/blocks/ai/components/chat.machine.ts`

```mermaid
stateDiagram-v2
  [*] --> idle
  idle --> sending : SEND
  sending --> idle : DONE
  sending --> failed : DONE
  sending --> failed : FAIL
  failed --> sending : RETRY
```

<!-- machines:end -->

## Decisions

<!-- Newest first, one line each: - YYYY-MM-DD — <decision>. Why: <reason>. (<commit sha or PR URL>) -->

- 2026-12-04 — A request may carry at most 16000 characters of turns in all, and the browser cuts each turn to 4000 and drops the oldest turns to fit before it sends. Why: a reply may run to 2048 tokens, longer than the per-turn cap, so resending the history after one long answer made every later request a 400, and 40 turns of 4000 characters was an open-ended bill for one call.
- 2026-12-03 — Every model call goes through an AI Gateway. `bun run setup` creates one for each environment, named for the project, and writes its id to `AI_GATEWAY_ID`, when `CLOUDFLARE_API_TOKEN` may edit AI Gateway (`wrangler login` may not); with that empty, calls use `default`, which Cloudflare creates on the first call. Why: a gateway of its own keeps one project's logs, cache and spend apart from another's and staging's apart from production's, and local dev still works before setup has run.
- 2026-12-03 — `AI_MODEL=echo` answers without a model, and `.dev.vars.example` sets it; `bun run dev` leaves remote bindings off. Why: Workers AI has no local stand-in, needs a Cloudflare login and bills the account, so dev, CI and the browser specs must run without it. `bun run dev:remote` with a real model id turns it on.
- 2026-12-03 — `/api/ai/chat` streams its own lines of JSON: `{"text"}` for each piece of the answer, `{"thinking"}` for each piece of reasoning, then `{"done"}` with the model and its token counts. Why: models stream in two shapes and some send their reasoning first; one shape made on the server keeps the browser the same for every model. The browser times the first word and the whole reply itself.
- 2026-12-03 — The browser sends only `user` and `assistant` turns; the server adds the system prompt, caps the turns at 40 of 4,000 characters, and limits each user to 20 calls a minute. Why: a client that could write the system turn could make the model do anything, and every call costs money.
- 2026-12-03 — Chat needs a signed-in user. Why: an open endpoint lets a stranger spend the account's Workers AI quota.

## History

<!-- Newest first, one line each: - YYYY-MM-DD — <what changed>. (<commit sha or PR URL>) -->
