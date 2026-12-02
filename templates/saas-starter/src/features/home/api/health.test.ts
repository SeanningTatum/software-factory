import { Effect } from "effect";
import { describe, expect, it, vi } from "vitest";
import { type AppEnv, CloudflareEnv } from "#/app/env.ts";
import { requiredSettings } from "#/gen/env.ts";
import { readiness } from "./health.ts";

const APP = "https://app.example.com";
const complete = Object.fromEntries(requiredSettings.map((key) => [key, "set"]));
const d1 = (up: boolean) => ({
  prepare: () => ({
    first: () => (up ? Promise.resolve({ 1: 1 }) : Promise.reject(new Error("down"))),
  }),
});

const check = (env: Record<string, unknown>, url = `${APP}/api/health`) =>
  readiness(url).pipe(
    Effect.provide(CloudflareEnv.layer(env as unknown as AppEnv)),
    Effect.runPromise,
  );

describe("readiness", () => {
  it("is ready with every setting, the right origin and a working database", async () => {
    expect(await check({ ...complete, APP_URL: APP, DB: d1(true) })).toEqual({
      ok: true,
      missing: [],
      database: "up",
    });
  });

  it("is not ready while a deploy still has the local APP_URL", async () => {
    const ready = await check({ ...complete, APP_URL: "http://localhost:3000" });
    expect(ready).toMatchObject({ ok: false, missing: ["APP_URL (not this origin)"] });
  });

  it("names the required settings that are missing", async () => {
    const ready = await check({ APP_URL: APP });
    const required: ReadonlyArray<string> = requiredSettings;
    const missing = required.filter((key) => key !== "APP_URL");
    expect(ready.ok).toBe(missing.length === 0);
    expect(ready.missing).toEqual(missing);
  });

  it("is not ready when the database doesn't answer", async () => {
    expect(await check({ ...complete, APP_URL: APP, DB: d1(false) })).toMatchObject({
      ok: false,
      database: "down",
    });
  });

  it("says which Worker version answered", async () => {
    const CF_VERSION_METADATA = { id: "abc", tag: "v1.2.0" };
    const ready = await check({ ...complete, APP_URL: APP, CF_VERSION_METADATA });
    expect(ready.version).toEqual({ id: "abc", tag: "v1.2.0" });
  });

  it("warns, but stays ready, when analytics fell back to none", async () => {
    const ready = await check({ ...complete, APP_URL: APP, ANALYTICS_PROVIDER: "posthog" });
    expect(ready.ok).toBe(true);
    expect(ready.warnings).toEqual([
      "ANALYTICS_PROVIDER is posthog, but its key or binding is missing: analytics is off",
    ]);
    const keyed = {
      ...complete,
      APP_URL: APP,
      ANALYTICS_PROVIDER: "posthog",
      POSTHOG_KEY: "phc_x",
    };
    expect((await check(keyed)).warnings).toBeUndefined();
    expect(
      (await check({ ...complete, APP_URL: APP, ANALYTICS_PROVIDER: "none" })).warnings,
    ).toBeUndefined();
  });

  it("skips the database check in a project without one", async () => {
    expect(await check({ ...complete, APP_URL: APP })).toEqual({ ok: true, missing: [] });
  });

  it("pings the database once in five seconds, then again after", async () => {
    const first = vi.fn(() => Promise.resolve({ 1: 1 }));
    const db = { prepare: () => ({ first }) };
    const env = { ...complete, APP_URL: APP, DB: db };
    const now = vi.spyOn(Date, "now").mockReturnValue(1_000_000);
    await check(env);
    await check(env);
    expect(first).toHaveBeenCalledTimes(1);
    now.mockReturnValue(1_006_000);
    await check(env);
    expect(first).toHaveBeenCalledTimes(2);
    now.mockRestore();
  });
});
