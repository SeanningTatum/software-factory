import { createFileRoute } from "@tanstack/react-router";
import { Effect } from "effect";
import { runResponse } from "#/app/run-effect.ts";
import { Ai } from "#/blocks/ai/api/ai.ts";
import { Analytics } from "#/blocks/analytics/api/analytics.ts";
import { Auth } from "#/blocks/auth/api/auth-service.ts";

export const Route = createFileRoute("/api/ai/chat")({
  server: {
    handlers: {
      POST: ({ request, context }) =>
        runResponse(
          context,
          Effect.gen(function* () {
            const auth = yield* Auth;
            const user = yield* auth.requireUser;
            const ai = yield* Ai;
            const body = yield* ai.receive(user.id, request);
            const analytics = yield* Analytics;
            yield* analytics.capture({ _tag: "ai_reply_started" });
            return new Response(body, {
              headers: { "content-type": "application/x-ndjson", "cache-control": "no-store" },
            });
          }),
          "ai.chat",
        ),
    },
  },
});
