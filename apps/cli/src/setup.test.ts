import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { prune } from "@seanningtatum/software-factory-blocks";
import { parse } from "jsonc-parser";
import {
  accountId,
  appUrl,
  domainStep,
  firstDeploy,
  isLoggedIn,
  isReady,
  isStagingTip,
  migrate,
  missingSecrets,
  needsUrl,
  PRODUCTION_POSTHOG_KEY,
  provision,
  putSecret,
  readiness,
  SetupError,
  setupEnvs,
  typedSettings,
  type Wrangler,
} from "./setup.ts";

const TEMPLATE = join(import.meta.dirname, "../../../templates/saas-starter");

const project = (features: Array<string>) => {
  const dir = mkdtempSync(join(tmpdir(), "setup-"));
  rmSync(dir, { recursive: true });
  cpSync(TEMPLATE, dir, {
    recursive: true,
    filter: (src) => !/node_modules|\.wrangler|\/dist|\.dev\.vars$/.test(src),
  });
  prune(dir, features);
  return dir;
};

/** A wrangler stand-in that records every call, including what went to stdin. */
interface Existing {
  readonly d1?: boolean;
  readonly secrets?: Array<string>;
  /** What `secret list` prints to stderr when it fails; unset, it lists `secrets`. */
  readonly listFails?: string;
}

const listSecrets = ({ secrets = [], listFails }: Existing) =>
  listFails === undefined
    ? { ok: true, stdout: JSON.stringify(secrets.map((name) => ({ name }))), stderr: "" }
    : { ok: false, stdout: "", stderr: listFails };

const fakeWrangler = (existing: Existing = {}) => {
  const calls: Array<{ args: ReadonlyArray<string>; input?: string }> = [];
  const wrangler: Wrangler = (args, input) => {
    calls.push({ args, input });
    const [a, b] = args;
    if (a === "d1" && b === "create") {
      return existing.d1
        ? { ok: false, stdout: "", stderr: "A database with that name already exists [code: 7502]" }
        : {
            ok: true,
            stdout: `"database_id": "${"1".repeat(8)}-2222-3333-4444-${"5".repeat(12)}"`,
            stderr: "",
          };
    }
    if (a === "d1" && b === "info")
      return {
        ok: true,
        stdout: JSON.stringify({ uuid: "existing-uuid-0000-0000-0000-000000000000" }),
        stderr: "",
      };
    if (a === "kv") return { ok: true, stdout: `"id": "${"a".repeat(32)}"`, stderr: "" };
    if (a === "secret" && b === "list") return listSecrets(existing);
    return { ok: true, stdout: "", stderr: "" };
  };
  return { wrangler, calls };
};

describe("readiness", () => {
  test("lists what a fresh project is missing, by name only", () => {
    const dir = project(["auth", "kv"]);
    const items = readiness(dir);
    expect(isReady(items)).toBe(false);
    expect(items.filter((i) => i.state === "missing").map((i) => `${i.name}@${i.env}`)).toContain(
      "DB (D1)@production",
    );
    expect(items.find((i) => i.name === "BETTER_AUTH_SECRET")?.state).toBe("unknown");
  });

  test("reads which secrets are set when wrangler is logged in", () => {
    const dir = project(["auth"]);
    const items = readiness(dir, fakeWrangler({ secrets: ["BETTER_AUTH_SECRET"] }).wrangler);
    expect(
      items.find((i) => i.name === "BETTER_AUTH_SECRET" && i.env === "production")?.state,
    ).toBe("set");
  });

  test("names each secret Cloudflare lacks once, optional ones too, and no vars", () => {
    const dir = project(["auth"]);
    const { wrangler } = fakeWrangler({ secrets: ["BETTER_AUTH_SECRET"] });
    const missing = missingSecrets(readiness(dir, wrangler));
    expect(missing).toContain("TURNSTILE_SECRET_KEY");
    expect(missing).toContain("ALERT_WEBHOOK_URL");
    expect(missing).not.toContain("BETTER_AUTH_SECRET");
    expect(missing).not.toContain("TURNSTILE_SITE_KEY");
    expect(new Set(missing).size).toBe(missing.length);
    // Not logged in: nothing is known to be missing.
    expect(missingSecrets(readiness(dir))).toEqual([]);
  });
});

describe("provision", () => {
  test("creates resources for both environments, records ids, and sends secrets on stdin", async () => {
    const dir = project(["auth", "kv", "uploads"]);
    const { wrangler, calls } = fakeWrangler();
    await provision(dir, wrangler, {
      envs: ["production", "staging"],
      vars: { APP_URL: "https://acme.dev" },
      secretValue: async () => undefined,
      log: () => undefined,
    });
    const json = parse(readFileSync(join(dir, "wrangler.jsonc"), "utf8"));
    expect(json.d1_databases[0].database_id).toBe("11111111-2222-3333-4444-555555555555");
    expect(json.env.staging.kv_namespaces[0].id).toBe("a".repeat(32));
    expect(json.vars.APP_URL).toBe("https://acme.dev");
    // Each environment's database is migrated once its id is on disk, before its secrets.
    const steps = calls.map((c) => c.args.join(" "));
    const migrated = steps.filter((s) => s.startsWith("d1 migrations"));
    expect(migrated).toEqual([
      "d1 migrations apply DB --remote",
      "d1 migrations apply DB --remote --env staging",
    ]);
    const created = steps.indexOf("d1 create saas-starter-db");
    expect(created).toBeGreaterThanOrEqual(0);
    expect(created).toBeLessThan(steps.indexOf(migrated[0] ?? ""));
    expect(steps.indexOf(migrated[0] ?? "")).toBeLessThan(
      steps.indexOf("secret put BETTER_AUTH_SECRET"),
    );
    const put = calls.filter((c) => c.args[0] === "secret" && c.args[1] === "put");
    expect(put.map((c) => c.args.join(" "))).toEqual([
      "secret put BETTER_AUTH_SECRET",
      "secret put BETTER_AUTH_SECRET --env staging",
    ]);
    for (const c of put) {
      expect(c.input?.length).toBeGreaterThanOrEqual(32);
      expect(c.args.join(" ")).not.toContain(c.input ?? "");
    }
  });

  test("finds an existing database instead of failing, and a second run creates nothing", async () => {
    const dir = project(["db"]);
    const first = fakeWrangler({ d1: true });
    const options = {
      envs: ["production"] as const,
      vars: {},
      secretValue: async () => undefined,
      log: () => undefined,
    };
    await provision(dir, first.wrangler, options);
    expect(
      parse(readFileSync(join(dir, "wrangler.jsonc"), "utf8")).d1_databases[0].database_id,
    ).toBe("existing-uuid-0000-0000-0000-000000000000");
    const second = fakeWrangler();
    await provision(dir, second.wrangler, options);
    expect(second.calls.filter((c) => c.args[1] === "create")).toEqual([]);
  });
});

describe("provision with ai", () => {
  const loggedIn =
    (calls: Array<ReadonlyArray<string>>): Wrangler =>
    (args) => {
      calls.push(args);
      if (args[0] === "whoami")
        return { ok: true, stdout: JSON.stringify({ accounts: [{ id: "acct" }] }), stderr: "" };
      if (args[0] === "auth")
        return {
          ok: true,
          stdout: JSON.stringify({ type: "oauth", token: "tok-123" }),
          stderr: "",
        };
      return fakeWrangler().wrangler(args);
    };
  type Reply = (method: string) => Response;
  const run = async (
    dir: string,
    respond: Reply,
    vars: Record<string, string> = {},
    gatewayToken?: string,
  ) => {
    const sent: Array<{ method: string; url: string; id?: string; auth: string | null }> = [];
    const logged: Array<string> = [];
    await provision(dir, loggedIn([]), {
      envs: ["production", "staging"],
      vars,
      gatewayToken,
      secretValue: async () => undefined,
      log: (line) => logged.push(line),
      fetch: (async (url: string, init: RequestInit) => {
        const method = init.method ?? "GET";
        sent.push({
          method,
          url,
          id: init.body ? (JSON.parse(String(init.body)) as { id: string }).id : undefined,
          auth: new Headers(init.headers).get("authorization"),
        });
        return respond(method);
      }) as unknown as typeof fetch,
    });
    return { sent, logged, json: parse(readFileSync(join(dir, "wrangler.jsonc"), "utf8")) };
  };
  const base = "https://api.cloudflare.com/client/v4/accounts/acct/ai-gateway/gateways";
  const missing: Reply = (method) =>
    method === "GET" ? new Response("not found", { status: 404 }) : Response.json({});

  test("looks first, then creates a missing gateway for each environment and records its id", async () => {
    const { sent, logged, json } = await run(project(["ai"]), missing);
    expect(sent.map((s) => `${s.method} ${s.url}`)).toEqual([
      `GET ${base}/saas-starter`,
      `POST ${base}`,
      `GET ${base}/saas-starter-staging`,
      `POST ${base}`,
    ]);
    expect(sent.filter((s) => s.method === "POST").map((s) => s.id)).toEqual([
      "saas-starter",
      "saas-starter-staging",
    ]);
    expect(sent.every((s) => s.auth === "Bearer tok-123")).toBe(true);
    expect(json.vars.AI_GATEWAY_ID).toBe("saas-starter");
    expect(json.env.staging.vars.AI_GATEWAY_ID).toBe("saas-starter-staging");
    expect(logged.join(" ")).not.toContain("tok-123");
  });

  test("a token typed for the gateway is sent in place of wrangler's own, and never logged", async () => {
    const { sent, logged } = await run(project(["ai"]), missing, {}, "typed-456");
    expect(sent).toHaveLength(4);
    expect(sent.every((s) => s.auth === "Bearer typed-456")).toBe(true);
    expect(logged.join(" ")).not.toContain("typed-456");
  });

  test("a gateway that is already there is found with one GET and no POST, and its id is recorded", async () => {
    const { sent, json } = await run(project(["ai"]), () => Response.json({}));
    expect(sent.map((s) => s.method)).toEqual(["GET", "GET"]);
    expect(json.vars.AI_GATEWAY_ID).toBe("saas-starter");
    expect(json.env.staging.vars.AI_GATEWAY_ID).toBe("saas-starter-staging");
  });

  test("URL-encodes the id in the path and keeps one that was passed", async () => {
    const { sent, json } = await run(project(["ai"]), () => Response.json({}), {
      AI_GATEWAY_ID: "a b/c",
    });
    expect(sent[0]?.url).toBe(`${base}/a%20b%2Fc`);
    expect(json.vars.AI_GATEWAY_ID).toBe("a b/c");
  });

  test("leaves the id empty and says calls use default when the login may not use AI Gateway", async () => {
    const denied = () => new Response("Authentication error", { status: 403 });
    const { sent, logged, json } = await run(project(["ai"]), denied);
    expect(sent.map((s) => s.method)).toEqual(["GET", "GET"]);
    expect(json.vars.AI_GATEWAY_ID).toBe("");
    const said = logged.join(" ");
    expect(said).toContain("CLOUDFLARE_API_TOKEN");
    expect(said).toContain("calls go through the gateway named default");
    expect(said).not.toContain("tok-123");
  });

  test("a typed token of the wrong shape or without the permission is skipped and named as the cause", async () => {
    for (const status of [400, 403]) {
      const refused = () => new Response("no", { status });
      const { sent, logged, json } = await run(project(["ai"]), refused, {}, "typed-456");
      expect(sent.map((s) => s.method)).toEqual(["GET", "GET"]);
      expect(json.vars.AI_GATEWAY_ID).toBe("");
      const said = logged.join(" ");
      expect(said).toContain("refused the token you gave");
      expect(said).not.toContain("wrangler login");
      expect(said).not.toContain("typed-456");
    }
  });

  test("a refused POST is treated like a refused GET", async () => {
    const { json } = await run(project(["ai"]), (m) =>
      m === "GET" ? new Response("", { status: 404 }) : new Response("no", { status: 403 }),
    );
    expect(json.vars.AI_GATEWAY_ID).toBe("");
  });

  test("a passed id the login can't check is said to need to exist, not to fall back to default", async () => {
    const denied = () => new Response("Authentication error", { status: 403 });
    const { logged } = await run(project(["ai"]), denied, { AI_GATEWAY_ID: "my-gw" });
    const said = logged.join(" ");
    expect(said).toContain("AI Gateway my-gw");
    expect(said).toContain("must already exist");
    expect(said).toContain("CLOUDFLARE_API_TOKEN");
    expect(said).toContain("dashboard");
    expect(said).not.toContain("named default");
    expect(said).not.toContain("tok-123");
  });

  test("an id already in wrangler.jsonc gets the same message", async () => {
    const dir = project(["ai"]);
    const file = join(dir, "wrangler.jsonc");
    writeFileSync(
      file,
      readFileSync(file, "utf8").replaceAll('"AI_GATEWAY_ID": ""', '"AI_GATEWAY_ID": "kept"'),
    );
    const denied = () => new Response("Authentication error", { status: 403 });
    const { logged, json } = await run(dir, denied);
    expect(json.vars.AI_GATEWAY_ID).toBe("kept");
    expect(logged.join(" ")).toContain("must already exist");
  });

  test("stops with a SetupError on any other failure, from either request", async () => {
    const broken = () => new Response("Internal error", { status: 500 });
    await expect(run(project(["ai"]), broken)).rejects.toThrow(SetupError);
    const postFails: Reply = (m) => (m === "GET" ? new Response("", { status: 404 }) : broken());
    await expect(run(project(["ai"]), postFails)).rejects.toThrow(/\(500\):\nInternal error/);
  });
});

describe("provision on a second run", () => {
  const options = {
    envs: ["production", "staging"] as const,
    vars: {},
    secretValue: async () => undefined,
    log: () => undefined,
  };

  test("puts no secrets that are already set: BETTER_AUTH_SECRET is never regenerated", async () => {
    const dir = project(["auth"]);
    const { wrangler, calls } = fakeWrangler({ secrets: ["BETTER_AUTH_SECRET"] });
    await provision(dir, wrangler, options);
    expect(calls.filter((c) => c.args[0] === "secret" && c.args[1] === "put")).toEqual([]);
  });

  test("stops, and puts nothing, when wrangler can't list the secrets", async () => {
    const dir = project(["auth"]);
    const { wrangler, calls } = fakeWrangler({
      listFails: "A request to the Cloudflare API failed. Internal server error [code: 10013]",
    });
    await expect(provision(dir, wrangler, { ...options, envs: ["production"] })).rejects.toThrow(
      "Listing the secrets of production failed",
    );
    expect(calls.filter((c) => c.args[0] === "secret" && c.args[1] === "put")).toEqual([]);
  });

  test.each([
    'Worker "app" not found.\n\nIf this is a new Worker, run `wrangler deploy` first to create it.',
    "This Worker does not exist on your account. [code: 10007]",
  ])("generates BETTER_AUTH_SECRET when the Worker doesn't exist yet: %s", async (said) => {
    const dir = project(["auth"]);
    const { wrangler, calls } = fakeWrangler({ listFails: said });
    await provision(dir, wrangler, { ...options, envs: ["production"] });
    expect(calls.filter((c) => c.args[1] === "put").map((c) => c.args.join(" "))).toEqual([
      "secret put BETTER_AUTH_SECRET",
    ]);
  });

  test("still replaces a set secret when a value is given on purpose", async () => {
    const dir = project(["auth"]);
    const { wrangler, calls } = fakeWrangler({ secrets: ["BETTER_AUTH_SECRET"] });
    await provision(dir, wrangler, {
      ...options,
      envs: ["staging"],
      secretValue: async (key) => (key === "BETTER_AUTH_SECRET" ? "chosen" : undefined),
    });
    const put = calls.filter((c) => c.args[1] === "put");
    expect(put.map((c) => `${c.args.join(" ")} <${c.input}>`)).toEqual([
      "secret put BETTER_AUTH_SECRET --env staging <chosen>",
    ]);
  });
});

describe("environments", () => {
  test("refuses an environment that is not production or staging", async () => {
    expect(() => setupEnvs("Staging", [])).toThrow(
      '--env must be production or staging, not "Staging".',
    );
    const { wrangler, calls } = fakeWrangler();
    await expect(
      provision(project(["auth"]), wrangler, {
        envs: ["Staging" as "staging"],
        vars: {},
        secretValue: async () => undefined,
        log: () => undefined,
      }),
    ).rejects.toThrow(SetupError);
    expect(calls).toEqual([]);
  });

  test("needs --env for a --var or a secret from the environment", () => {
    expect(() => setupEnvs(undefined, ["--var APP_URL"])).toThrow(
      /--var APP_URL would be set in both production and staging/,
    );
    expect(() => setupEnvs(undefined, ["STRIPE_SECRET_KEY"])).toThrow(/--env production/);
    expect(setupEnvs("staging", ["--var APP_URL"])).toEqual(["staging"]);
    expect(setupEnvs(undefined, [])).toEqual(["production", "staging"]);
  });
});

test("checks login with whoami --json, since plain whoami exits 0 when logged out", () => {
  const seen: Array<string> = [];
  const loggedOut: Wrangler = (args) => {
    seen.push(args.join(" "));
    return { ok: !args.includes("--json"), stdout: "", stderr: "" };
  };
  expect(isLoggedIn(loggedOut)).toBe(false);
  expect(seen).toEqual(["whoami --json"]);
});

describe("putSecret", () => {
  test("sends the value on stdin, never in the arguments, and names the environment", () => {
    const { wrangler, calls } = fakeWrangler();
    putSecret(wrangler, "STRIPE_SECRET_KEY", "staging", "sk_test_1");
    putSecret(wrangler, "STRIPE_SECRET_KEY", "production", "sk_live_1");
    expect(calls).toEqual([
      { args: ["secret", "put", "STRIPE_SECRET_KEY", "--env", "staging"], input: "sk_test_1" },
      { args: ["secret", "put", "STRIPE_SECRET_KEY"], input: "sk_live_1" },
    ]);
  });

  test("fails with wrangler's error", () => {
    const failing: Wrangler = () => ({ ok: false, stdout: "", stderr: "not authorized" });
    expect(() => putSecret(failing, "K", "staging", "v")).toThrow(/K \(staging\).*not authorized/s);
  });
});

describe("what GitHub Actions needs from Cloudflare's side", () => {
  test("an environment's URL is its APP_URL, once that is not local", async () => {
    const dir = project([]);
    expect(appUrl(dir, "staging")).toBeUndefined();
    await provision(dir, fakeWrangler().wrangler, {
      envs: ["staging"],
      vars: { APP_URL: "https://staging.example.com/" },
      secretValue: async () => undefined,
      log: () => {},
    });
    expect(appUrl(dir, "staging")).toBe("https://staging.example.com");
    expect(appUrl(dir, "production")).toBeUndefined();
  });

  test("the account is wrangler's, only when there is exactly one", () => {
    const who =
      (accounts: Array<{ id: string }>): Wrangler =>
      () => ({
        ok: true,
        stdout: JSON.stringify({ loggedIn: true, accounts }),
        stderr: "",
      });
    expect(accountId(who([{ id: "one" }]))).toBe("one");
    expect(accountId(who([{ id: "one" }, { id: "two" }]))).toBeUndefined();
    expect(accountId(() => ({ ok: false, stdout: "", stderr: "" }))).toBeUndefined();
    expect(accountId(() => ({ ok: true, stdout: "not json", stderr: "" }))).toBeUndefined();
  });
});

describe("settings typed during create", () => {
  const blanks = [
    { key: "STRIPE_SECRET_KEY", secret: true },
    { key: "STRIPE_PRICE_PRO", secret: false },
    { key: "LEFT_EMPTY", secret: true },
  ];
  const typed = { STRIPE_SECRET_KEY: "typed-test-key", STRIPE_PRICE_PRO: "price_123" };

  test("go to staging, split into secrets and vars", () => {
    expect(typedSettings(blanks, typed, "staging")).toEqual({
      secrets: { STRIPE_SECRET_KEY: "typed-test-key" },
      vars: { STRIPE_PRICE_PRO: "price_123" },
    });
  });

  test("never go to production: they are test data", () => {
    expect(typedSettings(blanks, typed, "production")).toEqual({ secrets: {}, vars: {} });
  });

  test("except PostHog's, where each environment gets the key typed for it", () => {
    const withPosthog = {
      ...typed,
      POSTHOG_KEY: "phc_staging",
      [PRODUCTION_POSTHOG_KEY]: "phc_prod",
    };
    expect(typedSettings(blanks, withPosthog, "production")).toEqual({
      secrets: { POSTHOG_KEY: "phc_prod" },
      vars: {},
    });
    expect(typedSettings(blanks, withPosthog, "staging").secrets).toEqual({
      STRIPE_SECRET_KEY: "typed-test-key",
      POSTHOG_KEY: "phc_staging",
    });
  });
});

describe("migrate", () => {
  test("applies to the local database, and stops with wrangler's words when it fails", () => {
    const dir = project(["auth"]);
    const { wrangler, calls } = fakeWrangler();
    migrate(dir, wrangler, "local", () => {});
    expect(calls.map((c) => c.args.join(" "))).toEqual(["d1 migrations apply DB --local"]);
    const broken: Wrangler = () => ({ ok: false, stdout: "", stderr: "no such table" });
    expect(() => migrate(dir, broken, "staging", () => {})).toThrow(/staging.*\n.*no such table/);
  });

  test("does nothing in a project with no database", () => {
    const { wrangler, calls } = fakeWrangler();
    migrate(project([]), wrangler, "local", () => {});
    expect(calls).toEqual([]);
  });

  test("does nothing before the first migration is generated", () => {
    const dir = project(["auth"]);
    rmSync(join(dir, "drizzle"), { recursive: true });
    const { wrangler, calls } = fakeWrangler();
    migrate(dir, wrangler, "staging", () => {});
    expect(calls).toEqual([]);
  });
});

describe("firstDeploy", () => {
  /** A deploy stand-in: prints what wrangler prints, on an account whose subdomain is `acme`. */
  const deployer = (printsAddress = true) => {
    const ran: Array<string> = [];
    const script = (name: string) => {
      ran.push(name);
      const worker = name === "deploy" ? "saas-starter" : "saas-starter-staging";
      const stdout = printsAddress
        ? `Uploaded ${worker}\n  https://${worker}.acme.workers.dev\n`
        : "";
      return { ok: true, stdout, stderr: "" };
    };
    return { ran, script };
  };

  test("learns the address from staging, then deploys each environment under its own URL", () => {
    const dir = project([]);
    const { ran, script } = deployer();
    firstDeploy(dir, ["production", "staging"], script, () => {});
    // Staging twice: its first deploy could not know its URL. Production once: the subdomain was known.
    expect(ran).toEqual(["deploy:staging", "deploy:staging", "deploy"]);
    expect(appUrl(dir, "staging")).toBe("https://saas-starter-staging.acme.workers.dev");
    expect(appUrl(dir, "production")).toBe("https://saas-starter.acme.workers.dev");

    ran.length = 0;
    firstDeploy(dir, ["production", "staging"], script, () => {});
    expect(ran).toEqual([]);
  });

  test("a deploy that fails under the new URL leaves no URL, so the next run tries again", () => {
    const dir = project([]);
    const { ran, script } = deployer();
    const failsSecond = (name: string) =>
      ran.length === 1 ? { ok: false, stdout: "network down", stderr: "" } : script(name);
    expect(() => firstDeploy(dir, ["staging"], failsSecond, () => {})).toThrow(/network down/);
    expect(appUrl(dir, "staging")).toBeUndefined();

    firstDeploy(dir, ["staging"], script, () => {});
    expect(appUrl(dir, "staging")).toBe("https://saas-starter-staging.acme.workers.dev");
  });

  test("an environment with its own domain deploys once under it, and a slash changes nothing", () => {
    const dir = project([]);
    const { ran, script } = deployer();
    const urls = { production: "https://app.example.com" };
    expect(firstDeploy(dir, ["production"], script, () => {}, urls)).toEqual(urls);
    expect(ran).toEqual(["deploy"]);
    expect(appUrl(dir, "production")).toBe("https://app.example.com");

    const slashed = { production: "https://app.example.com/" };
    expect(firstDeploy(dir, ["production"], script, () => {}, slashed, true)).toEqual({});
    expect(ran).toEqual(["deploy"]);
  });

  test("a live environment's new URL deploys only when allowed, and is recorded either way", () => {
    const dir = project([]);
    const { ran, script } = deployer();
    firstDeploy(dir, ["production"], script, () => {}, { production: "https://app.example.com" });
    ran.length = 0;

    const moved = { production: "https://new.example.com" };
    expect(firstDeploy(dir, ["production"], script, () => {}, moved)).toEqual(moved);
    expect(ran).toEqual([]);
    expect(appUrl(dir, "production")).toBe("https://new.example.com");

    const again = { production: "https://other.example.com/" };
    expect(firstDeploy(dir, ["production"], script, () => {}, again, true)).toEqual({
      production: "https://other.example.com",
    });
    expect(ran).toEqual(["deploy"]);
  });

  test("asks for a URL while an environment has none or is on workers.dev", () => {
    const dir = project([]);
    const { script } = deployer();
    expect(needsUrl(dir, "production")).toBe(true);
    firstDeploy(dir, ["production", "staging"], script, () => {});
    expect(needsUrl(dir, "production")).toBe(true);
    firstDeploy(dir, ["production"], script, () => {}, { production: "https://app.example.com" });
    expect(needsUrl(dir, "production")).toBe(false);
    expect(needsUrl(dir, "staging")).toBe(true);
  });

  test("names the domain step while production is on workers.dev, and stops once it is not", () => {
    const dir = project([]);
    const { script } = deployer();
    const move = "bun run setup --env production --var APP_URL=https://your-domain";
    expect(domainStep(dir, move)).toBeUndefined();
    firstDeploy(dir, ["production", "staging"], script, () => {});
    expect(domainStep(dir, move)).toContain("saas-starter.acme.workers.dev");
    expect(domainStep(dir, move)).toContain(move);
    expect(domainStep(dir, move)).toContain("Transform Rule in docs/branches.md");
    firstDeploy(dir, ["production"], script, () => {}, { production: "https://app.example.com" });
    expect(domainStep(dir, move)).toBeUndefined();
  });

  test("touches only the environments asked for", () => {
    const dir = project([]);
    const { ran, script } = deployer();
    firstDeploy(dir, ["staging"], script, () => {});
    expect(ran).toEqual(["deploy:staging", "deploy:staging"]);
    expect(appUrl(dir, "production")).toBeUndefined();
  });

  test("stops with the build's last lines when a deploy fails, and when no address is printed", () => {
    const dir = project([]);
    const broken = () => ({ ok: false, stdout: "vite: build failed", stderr: "" });
    expect(() => firstDeploy(dir, ["staging"], broken, () => {})).toThrow(
      /staging failed[\s\S]*build failed/,
    );
    expect(() => firstDeploy(dir, ["staging"], deployer(false).script, () => {})).toThrow(
      /no workers\.dev address/,
    );
    expect(appUrl(dir, "staging")).toBeUndefined();
  });
});

describe("isStagingTip", () => {
  const repo = () => {
    const dir = mkdtempSync(join(tmpdir(), "tip-"));
    const git = (...args: Array<string>) =>
      spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], { cwd: dir });
    writeFileSync(join(dir, "a.txt"), "a\n");
    writeFileSync(join(dir, "wrangler.jsonc"), "{}\n");
    git("init", "--quiet", "-b", "staging");
    git("add", "-A");
    git("commit", "--quiet", "--no-verify", "-m", "first");
    return { dir, git };
  };

  test("is true only on staging's tip with nothing but wrangler.jsonc changed", () => {
    const { dir, git } = repo();
    expect(isStagingTip(dir)).toBe(false);
    git("update-ref", "refs/remotes/origin/staging", "HEAD");
    expect(isStagingTip(dir)).toBe(true);
    writeFileSync(join(dir, "wrangler.jsonc"), '{ "name": "x" }\n');
    expect(isStagingTip(dir)).toBe(true);
    writeFileSync(join(dir, "a.txt"), "changed\n");
    expect(isStagingTip(dir)).toBe(false);
    git("commit", "--quiet", "--no-verify", "-am", "second");
    expect(isStagingTip(dir)).toBe(false);
  });
});
