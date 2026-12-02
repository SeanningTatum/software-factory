import { Effect, Schema } from "effect";
import { Analytics } from "#/blocks/analytics/api/analytics.ts";
import type { AnalyticsDeliveryError } from "#/blocks/analytics/errors.ts";
import { type RunEffect, type Steps, traced } from "#/blocks/workflows/api/steps.ts";
import { stepOrder } from "../machines/onboarding.machine.ts";

export const OnboardingParams = Schema.Struct({
  userId: Schema.String.check(Schema.isMaxLength(64), Schema.isPattern(/^[\w-]+$/)),
});
export type OnboardingParams = typeof OnboardingParams.Type;

const work: Record<string, (params: OnboardingParams) => Effect.Effect<void, never, Analytics>> = {
  welcome: (params) =>
    Effect.gen(function* () {
      yield* Effect.logInfo("onboarding: welcome", { userId: params.userId });
      const analytics = yield* Analytics;
      yield* analytics.capture({ _tag: "onboarding_started" }, params.userId);
    }),
  nudge: (params) => Effect.logInfo("onboarding: nudge", { userId: params.userId }),
};

const flushed = (effect: Effect.Effect<void, never, Analytics>) =>
  Effect.gen(function* () {
    yield* effect;
    const analytics = yield* Analytics;
    yield* analytics.flush;
  }) satisfies Effect.Effect<void, AnalyticsDeliveryError, Analytics>;

const WAIT = "1 days" as const;

const complete = (params: OnboardingParams) =>
  Effect.gen(function* () {
    const analytics = yield* Analytics;
    yield* analytics.capture({ _tag: "onboarding_completed" }, params.userId);
  });

export const runOnboarding = async (
  params: OnboardingParams,
  steps: Steps,
  runEffect: RunEffect<Analytics>,
) => {
  const run = (name: string, effect: Effect.Effect<void, never, Analytics>) =>
    steps.run(name, () => runEffect(traced("onboarding", name, flushed(effect))));
  for (const name of stepOrder()) {
    const stepWork = work[name];
    if (stepWork) await run(name, stepWork(params));
    else await steps.sleep(name, WAIT);
  }
  await run("complete", complete(params));
};
