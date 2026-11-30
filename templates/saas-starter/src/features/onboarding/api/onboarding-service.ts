import { Context, Effect, Layer } from "effect";
import { CloudflareEnv } from "#/app/env.ts";
import { NotConfigured } from "#/app/errors.ts";
import { binding } from "#/blocks/shared/binding.ts";
import {
  type WorkflowBinding,
  type WorkflowClient,
  workflowClient,
} from "#/blocks/workflows/api/client.ts";
import type { WorkflowError } from "#/blocks/workflows/errors.ts";
import type { OnboardingParams } from "./onboarding.ts";

type Binding = WorkflowBinding<OnboardingParams>;

export class Onboarding extends Context.Service<
  Onboarding,
  {
    readonly start: (
      params: OnboardingParams,
    ) => Effect.Effect<{ id: string }, WorkflowError | NotConfigured>;
    readonly status: (
      id: string,
    ) => Effect.Effect<{ status: string }, WorkflowError | NotConfigured>;
  }
>()("app/features/onboarding/Onboarding") {
  static readonly fromBinding = (binding: Binding): WorkflowClient<OnboardingParams> =>
    workflowClient("onboarding", binding, (params) => `onboarding-${params.userId}`);

  static readonly layer = Layer.effect(
    Onboarding,
    Effect.gen(function* () {
      const env = yield* CloudflareEnv;
      const workflow = binding<Binding>(env, "ONBOARDING_WORKFLOW");
      if (workflow) return Onboarding.of(Onboarding.fromBinding(workflow));
      const missing = Effect.fail(
        new NotConfigured({ setting: "ONBOARDING_WORKFLOW (Workflow binding)" }),
      );
      return Onboarding.of({ start: () => missing, status: () => missing });
    }),
  );
}
