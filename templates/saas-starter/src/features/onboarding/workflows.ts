import { Schema } from "effect";
import type { AppServices } from "#/app/runtime.ts";
import { EffectWorkflow } from "#/blocks/workflows/api/entrypoint.ts";
import type { RunEffect, Steps } from "#/blocks/workflows/api/steps.ts";
import { OnboardingParams, runOnboarding } from "./api/onboarding.ts";

export class OnboardingWorkflow extends EffectWorkflow<OnboardingParams> {
  protected readonly workflow = "onboarding";
  protected decode = Schema.decodeUnknownSync(OnboardingParams);
  protected userId = (params: OnboardingParams) => params.userId;
  protected steps = (params: OnboardingParams, steps: Steps, runEffect: RunEffect<AppServices>) =>
    runOnboarding(params, steps, runEffect);
}
