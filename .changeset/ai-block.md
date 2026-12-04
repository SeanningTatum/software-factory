---
"@seanningtatum/software-factory-blocks": minor
"@seanningtatum/create-software-factory": minor
---

A new optional `ai` block: Workers AI behind an Effect `Ai` service, every call sent through an AI Gateway, a rate-limited `/api/ai/chat` and a sample `/chat` page. A `feature.json` may now declare an `ai` binding, and `setup` creates the AI Gateway it names for each environment. `bun run dev` leaves remote bindings off; `bun run dev:remote` turns them on.
