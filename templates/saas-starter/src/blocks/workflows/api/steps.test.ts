import { Effect, ErrorReporter, Layer } from "effect";
import { describe, expect, it } from "vitest";
import { requestInfoFrom } from "#/app/request.ts";
import { LoggerLayer } from "#/blocks/observability/api/log.ts";
import { traced } from "./steps.ts";

describe("traced", () => {
  it("logs and reports a failed step by name, then fails so Cloudflare retries it", async () => {
    const lines: Array<Record<string, unknown>> = [];
    const reported: Array<unknown> = [];
    const layer = Layer.mergeAll(
      LoggerLayer(
        requestInfoFrom(new Request("https://workflow.internal/onboarding/run-1")),
        "Info",
        (_level, line) => void lines.push(line),
      ),
      ErrorReporter.layer([ErrorReporter.make(({ error }) => void reported.push(error))]),
    );
    const step = traced("onboarding", "welcome", Effect.die(new Error("posthog down")));
    await expect(Effect.runPromise(step.pipe(Effect.provide(layer)))).rejects.toThrow(
      "posthog down",
    );
    expect(lines).toContainEqual(
      expect.objectContaining({
        level: "Error",
        message: "onboarding step failed",
        step: "welcome",
      }),
    );
    expect(reported).toHaveLength(1);
  });
});
