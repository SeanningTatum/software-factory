import { Effect } from "effect";
import { describe, expect, it } from "vitest";
import { Onboarding } from "./onboarding-service.ts";

describe("Onboarding", () => {
  it("starts a run and reads its status through the binding", async () => {
    const created: Array<unknown> = [];
    const onboarding = Onboarding.fromBinding({
      create: async (options) => {
        created.push(options);
        return { id: "run_1" };
      },
      get: async () => ({ status: async () => ({ status: "running" }) }),
    });
    expect(await Effect.runPromise(onboarding.start({ userId: "u1" }))).toEqual({ id: "run_1" });
    expect(created).toEqual([{ id: "onboarding-u1", params: { userId: "u1" } }]);
    expect(await Effect.runPromise(onboarding.status("run_1"))).toEqual({ status: "running" });
  });
});
