// software-factory-lint allow comments
import { Effect } from "effect";
import { type AppEnv, CloudflareEnv, setting } from "#/app/env.ts";
import { selectAdapter } from "#/blocks/analytics/api/analytics.ts";
import { binding } from "#/blocks/shared/binding.ts";
import { outsideCall } from "#/blocks/shared/call.ts";
import { type WorkerVersion, workerVersion } from "#/blocks/shared/version.ts";
import { requiredSettings } from "#/gen/env.ts";

interface Pingable {
  prepare(query: string): { first(): Promise<unknown> };
}

export interface Readiness {
  readonly ok: boolean;
  readonly missing: ReadonlyArray<string>;
  readonly database?: "up" | "down";
  readonly version?: WorkerVersion;
  readonly warnings?: ReadonlyArray<string>;
}

const PING_TTL_MS = 5000;
// shortcut: cached per isolate, so each isolate pings D1 on its own; share it through KV if that is too many.
const pings = new WeakMap<Pingable, { readonly until: number; readonly result: "up" | "down" }>();

const analyticsWarning = (env: AppEnv) => {
  const provider = setting(env, "ANALYTICS_PROVIDER");
  return provider && provider !== "none" && selectAdapter(env).name === "none"
    ? [`ANALYTICS_PROVIDER is ${provider}, but its key or binding is missing: analytics is off`]
    : [];
};

export const readiness = Effect.fn("Health.readiness")(function* (requestUrl: string) {
  const env = yield* CloudflareEnv;
  const missing: Array<string> = requiredSettings.filter((key) => !setting(env, key));
  const appUrl = setting(env, "APP_URL");
  if (appUrl && URL.parse(appUrl)?.origin !== new URL(requestUrl).origin)
    missing.push("APP_URL (not this origin)");
  const db = binding<Pingable>(env, "DB");
  const cached = db ? pings.get(db) : undefined;
  const database =
    cached && cached.until > Date.now()
      ? cached.result
      : db
        ? yield* outsideCall(
            "health.db",
            () => db.prepare("SELECT 1").first(),
            () => "down" as const,
          ).pipe(
            Effect.as("up" as const),
            Effect.catch((down) => Effect.succeed(down)),
            Effect.tap((result) =>
              Effect.sync(() => pings.set(db, { until: Date.now() + PING_TTL_MS, result })),
            ),
          )
        : undefined;
  const version = workerVersion(env);
  const warnings = analyticsWarning(env);
  return {
    ok: missing.length === 0 && database !== "down",
    missing,
    ...(database ? { database } : {}),
    ...(version ? { version } : {}),
    ...(warnings.length ? { warnings } : {}),
  } satisfies Readiness;
});
