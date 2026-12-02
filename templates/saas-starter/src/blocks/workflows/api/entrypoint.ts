import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";
import type { AppEnv } from "#/app/env.ts";
import { requestInfoFrom } from "#/app/request.ts";
import { type AppServices, makeRuntime } from "#/app/runtime.ts";
import type { RunEffect, Steps } from "./steps.ts";

export abstract class EffectWorkflow<P> extends WorkflowEntrypoint<AppEnv, P> {
  protected abstract readonly workflow: string;
  protected abstract decode(payload: unknown): P;
  protected abstract userId(params: P): string | undefined;
  protected abstract steps(
    params: P,
    steps: Steps,
    runEffect: RunEffect<AppServices>,
  ): Promise<void>;

  override async run(event: Readonly<WorkflowEvent<P>>, step: WorkflowStep) {
    const params = this.decode(event.payload);
    const url = `https://workflow.internal/${this.workflow}/${event.instanceId}`;
    const request = {
      ...requestInfoFrom(new Request(url)),
      id: event.instanceId,
      userId: this.userId(params),
    };
    await this.steps(
      params,
      {
        run: (name, work) => step.do(name, work),
        sleep: (name, duration) => step.sleep(name, duration),
      },
      async (effect) => {
        const runtime = makeRuntime({
          env: this.env,
          request,
          waitUntil: (p) => this.ctx.waitUntil(p),
        });
        await runtime.runPromise(effect).finally(() => runtime.dispose());
      },
    );
  }
}
