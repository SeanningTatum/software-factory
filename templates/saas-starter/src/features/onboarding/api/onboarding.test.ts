import { Effect, Layer } from "effect";
import { describe, expect, it } from "vitest";
import { Analytics } from "#/blocks/analytics/api/analytics.ts";
import { AnalyticsDeliveryError } from "#/blocks/analytics/errors.ts";
import type { AnalyticsEvent } from "#/blocks/analytics/lib/catalog.ts";
import type { Steps } from "#/blocks/workflows/api/steps.ts";
import { runOnboarding } from "./onboarding.ts";

describe("runOnboarding", () => {
  it("runs each step in the machine's order and records start and finish", async () => {
    const calls: Array<string> = [];
    const captured: Array<AnalyticsEvent["_tag"]> = [];
    const steps: Steps = {
      run: async (name, work) => {
        calls.push(`do:${name}`);
        await work();
      },
      sleep: async (name) => void calls.push(`sleep:${name}`),
    };
    const analytics = Layer.succeed(Analytics)(
      Analytics.of({
        capture: (event) => Effect.sync(() => void captured.push(event._tag)),
        flush: Effect.void,
      }),
    );
    await runOnboarding({ userId: "u1" }, steps, (effect) =>
      Effect.runPromise(effect.pipe(Effect.provide(analytics))),
    );
    expect(calls).toEqual(["do:welcome", "sleep:wait", "do:nudge", "do:complete"]);
    expect(captured).toEqual(["onboarding_started", "onboarding_completed"]);
  });

  it("fails the step when analytics delivery fails, so Cloudflare retries it", async () => {
    const steps: Steps = {
      run: (_name, work) => work(),
      sleep: async () => undefined,
    };
    const analytics = Layer.succeed(Analytics)(
      Analytics.of({
        capture: () => Effect.void,
        flush: Effect.fail(new AnalyticsDeliveryError({ provider: "test", cause: "down" })),
      }),
    );
    await expect(
      runOnboarding({ userId: "u1" }, steps, (effect) =>
        Effect.runPromise(effect.pipe(Effect.provide(analytics))),
      ),
    ).rejects.toThrow();
  });
});
