import type { WorkflowEvent, WorkflowStep } from "cloudflare:workers";
import { Effect } from "effect";
import { describe, expect, it, vi } from "vitest";
import type { AppEnv } from "#/app/env.ts";
import type { AppServices, RuntimeInput } from "#/app/runtime.ts";
import { EffectWorkflow } from "./entrypoint.ts";
import type { RunEffect, Steps } from "./steps.ts";

const calls: Array<string> = [];
const inputs: Array<RuntimeInput> = [];

vi.mock("#/app/runtime.ts", () => ({
  makeRuntime: (input: RuntimeInput) => {
    inputs.push(input);
    return {
      runPromise: (effect: Effect.Effect<unknown>) => Effect.runPromise(effect),
      dispose: async () => void calls.push("dispose"),
    };
  },
}));

interface Params {
  readonly userId: string;
}

class Greeting extends EffectWorkflow<Params> {
  protected readonly workflow = "greeting";
  protected decode = (payload: unknown) => payload as Params;
  protected userId = (params: Params) => params.userId;
  protected steps = async (params: Params, steps: Steps, runEffect: RunEffect<AppServices>) => {
    await steps.run("greet", () => runEffect(Effect.sync(() => void calls.push(params.userId))));
    await steps.sleep("pause", "1 days");
    await steps
      .run("fail", () => runEffect(Effect.die(new Error("boom"))))
      .catch(() => calls.push("failed"));
  };
}

const step = {
  do: async (name: string, work: () => Promise<unknown>) => {
    calls.push(`do ${name}`);
    return await work();
  },
  sleep: async (name: string, duration: string) => void calls.push(`sleep ${name} ${duration}`),
} as unknown as WorkflowStep;

describe("EffectWorkflow", () => {
  it("runs each step through Cloudflare with the run's own request, and closes each runtime", async () => {
    const waited: Array<Promise<unknown>> = [];
    const ctx = { waitUntil: (p: Promise<unknown>) => void waited.push(p) };
    const env = {} as AppEnv;
    const workflow = new Greeting(ctx as never, env);
    const event = { payload: { userId: "u1" }, instanceId: "run-1" };
    await workflow.run(event as WorkflowEvent<Params>, step);

    expect(calls).toEqual([
      "do greet",
      "u1",
      "dispose",
      "sleep pause 1 days",
      "do fail",
      "dispose",
      "failed",
    ]);
    expect(inputs).toHaveLength(2);
    expect(inputs[0]?.env).toBe(env);
    expect(inputs[0]?.request).toMatchObject({
      id: "run-1",
      userId: "u1",
      path: "/greeting/run-1",
    });
    const pending = Promise.resolve();
    inputs[0]?.waitUntil(pending);
    expect(waited).toEqual([pending]);
  });
});
