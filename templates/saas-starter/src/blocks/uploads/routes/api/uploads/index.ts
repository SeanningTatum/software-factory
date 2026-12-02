import { createFileRoute } from "@tanstack/react-router";
import { Effect } from "effect";
import { runResponse } from "#/app/run-effect.ts";
import { Analytics } from "#/blocks/analytics/api/analytics.ts";
import { Auth } from "#/blocks/auth/api/auth-service.ts";
import { Uploads } from "#/blocks/uploads/api/uploads.ts";

const CREATED = 201;

export const Route = createFileRoute("/api/uploads/")({
  server: {
    handlers: {
      POST: ({ request, context }) =>
        runResponse(
          context,
          Effect.gen(function* () {
            const auth = yield* Auth;
            const user = yield* auth.requireUser;
            const uploads = yield* Uploads;
            const stored = yield* uploads.receive(user.id, request);
            const analytics = yield* Analytics;
            yield* analytics.capture({
              _tag: "file_uploaded",
              contentType: stored.contentType,
              sizeBytes: stored.size,
            });
            return Response.json(stored, { status: CREATED });
          }),
          "uploads.create",
        ),
      GET: ({ request, context }) =>
        runResponse(
          context,
          Effect.gen(function* () {
            const auth = yield* Auth;
            const user = yield* auth.requireUser;
            const cursor = new URL(request.url).searchParams.get("cursor") ?? undefined;
            const uploads = yield* Uploads;
            return Response.json(yield* uploads.list(user.id, cursor));
          }),
          "uploads.list",
        ),
    },
  },
});
