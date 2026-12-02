import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { addBlock, prune, removeBlock } from "./ops.ts";
import { check, plan, sync } from "./sync.ts";

const manifest = (name: string, extra: Record<string, unknown> = {}) =>
  JSON.stringify({ name, title: name, description: name, requires: [], ...extra });

const project = () => {
  const root = mkdtempSync(join(tmpdir(), "software-factory-ops-"));
  const files: Record<string, string> = {
    "package.json": JSON.stringify({ name: "app", dependencies: { "drizzle-orm": "1" } }),
    "software-factory.json": JSON.stringify({
      name: "app",
      template: "t",
      managed: { bindings: [], vars: [] },
    }),
    "wrangler.jsonc": '{ "name": "app" }\n',
    "drizzle.config.ts": "export default {};\n",
    "src/features/home/feature.json": manifest("home", { required: true }),
    "src/features/home/routes/index.tsx": "export const Route = 1;\n",
    "src/blocks/observability/feature.json": manifest("observability", { required: true }),
    "src/blocks/shared/call.ts": "export const call = 1;\n",
    "src/blocks/db/feature.json": manifest("db", {
      files: ["drizzle.config.ts"],
      packageJson: { dependencies: { "drizzle-orm": "1" } },
    }),
    "src/blocks/db/layer.ts": "export const layer = 1;\n",
    "src/blocks/auth/feature.json": manifest("auth", { requires: ["db"] }),
    "src/blocks/kv/feature.json": manifest("kv"),
    "src/blocks/auth-kv/feature.json": manifest("auth-kv", {
      requires: ["auth", "kv"],
      auto: true,
    }),
    "src/blocks/kv/layer.ts": "export const layer = 1;\n",
  };
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
};

describe("removeBlock", () => {
  test("refuses a required block", () => {
    expect(() => removeBlock(project(), "home")).toThrow(/"home" is required/);
    expect(() => removeBlock(project(), "observability")).toThrow(/"observability" is required/);
  });

  test("refuses a feature another one requires", () => {
    expect(() => removeBlock(project(), "db")).toThrow(/required by auth/);
  });

  test("deletes the block's folder and its files", () => {
    const root = project();
    removeBlock(root, "auth", { force: true });
    removeBlock(root, "db", { force: true });
    expect(existsSync(join(root, "src/blocks/auth"))).toBe(false);
    expect(existsSync(join(root, "drizzle.config.ts"))).toBe(false);
    expect(existsSync(join(root, "src/features/home"))).toBe(true);
    expect(existsSync(join(root, "src/blocks/shared/call.ts"))).toBe(true);
  });
});

describe("removeBlock on an auto feature", () => {
  test("refuses, and names what to remove instead", () => {
    expect(() => removeBlock(project(), "auth-kv", { force: true })).toThrow(
      /"auth-kv" is on because .* are; remove one of those instead/,
    );
  });
});

describe("removeBlock safety", () => {
  test("refuses a files entry outside the project and deletes nothing", () => {
    for (const bad of ["../outside", "", "/", "a/../..", ".git", "node_modules/x"]) {
      const root = project();
      writeFileSync(join(root, "src/blocks/kv/feature.json"), manifest("kv", { files: [bad] }));
      expect(() => removeBlock(root, "kv", { force: true })).toThrow(/"files" entry/);
      expect(existsSync(join(root, "src/blocks/kv/layer.ts"))).toBe(true);
    }
  });

  test("keeps a path another feature owns too", () => {
    const root = project();
    const files = ["drizzle.config.ts"];
    writeFileSync(join(root, "src/blocks/kv/feature.json"), manifest("kv", { files }));
    removeBlock(root, "kv", { force: true });
    expect(existsSync(join(root, "src/blocks/kv"))).toBe(false);
    expect(existsSync(join(root, "drizzle.config.ts"))).toBe(true);
  });

  test("deletes nothing when the project cannot be synced afterwards", () => {
    const root = project();
    writeFileSync(join(root, "wrangler.jsonc"), '{ "name": "app" ');
    expect(() => removeBlock(root, "kv", { force: true })).toThrow(/wrangler.jsonc/);
    expect(existsSync(join(root, "src/blocks/kv/layer.ts"))).toBe(true);
  });
});

describe("removeBlock without force", () => {
  const git = (root: string, ...args: Array<string>) =>
    spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], { cwd: root });

  test("refuses outside a git repository and deletes nothing", () => {
    const root = project();
    expect(() => removeBlock(root, "kv")).toThrow(/not a git repository/);
    expect(existsSync(join(root, "src/blocks/kv/layer.ts"))).toBe(true);
  });

  test("refuses uncommitted work in the feature, then removes it once committed", () => {
    const root = project();
    git(root, "init", "-q");
    git(root, "add", "-A");
    git(root, "commit", "-qm", "init");
    writeFileSync(join(root, "src/blocks/kv/layer.ts"), "export const layer = 2;\n");
    expect(() => removeBlock(root, "kv")).toThrow(/kv has uncommitted changes/);
    expect(existsSync(join(root, "src/blocks/kv/layer.ts"))).toBe(true);
    git(root, "commit", "-qam", "edit");
    removeBlock(root, "kv");
    expect(existsSync(join(root, "src/blocks/kv"))).toBe(false);
  });

  test("refuses a gitignored file in the feature and names it", () => {
    const root = project();
    writeFileSync(join(root, ".gitignore"), "*.local\n");
    git(root, "init", "-q");
    git(root, "add", "-A");
    git(root, "commit", "-qm", "init");
    writeFileSync(join(root, "src/blocks/kv/notes.local"), "mine\n");
    expect(() => removeBlock(root, "kv")).toThrow(/!! src\/blocks\/kv\/notes\.local/);
    expect(existsSync(join(root, "src/blocks/kv/notes.local"))).toBe(true);
  });
});

describe("list", () => {
  test("offers what remove accepts: not required, not auto", () => {
    const root = project();
    const bin = join(import.meta.dirname, "bin.ts");
    const out = spawnSync("bun", [bin, "list"], { cwd: root, encoding: "utf8" }).stdout;
    const names = out.split("\n").map((line) => line.split(" ")[0]);
    expect(names).toContain("kv");
    expect(names).not.toContain("auth-kv");
    expect(names).not.toContain("home");
  });
});

describe("addBlock", () => {
  test("copies nothing when the project cannot be synced", () => {
    const template = project();
    const root = project();
    removeBlock(root, "kv", { force: true });
    writeFileSync(join(root, "wrangler.jsonc"), '{ "name": "app" ');
    expect(() => addBlock(root, template, "kv")).toThrow(/wrangler.jsonc/);
    expect(existsSync(join(root, "src/blocks/kv"))).toBe(false);
  });

  test("refuses to overwrite a file the project already has", () => {
    const template = project();
    const root = project();
    removeBlock(root, "auth", { force: true });
    removeBlock(root, "db", { force: true });
    writeFileSync(join(root, "drizzle.config.ts"), "mine\n");
    expect(() => addBlock(root, template, "db")).toThrow(/already exist: .*drizzle\.config\.ts/);
    expect(readFileSync(join(root, "drizzle.config.ts"), "utf8")).toBe("mine\n");
  });

  test("copies nothing when a name clashes with an enabled feature", () => {
    const template = project();
    const root = project();
    removeBlock(root, "kv", { force: true });
    const vars = { KEY: { description: "x", required: false } };
    writeFileSync(join(template, "src/blocks/kv/feature.json"), manifest("kv", { vars }));
    writeFileSync(join(root, "src/blocks/auth/feature.json"), manifest("auth", { vars }));
    expect(() => addBlock(root, template, "kv")).toThrow(/"KEY" is declared by both/);
    expect(existsSync(join(root, "src/blocks/kv"))).toBe(false);
  });

  test("adds beside a feature the project wrote itself", () => {
    const template = project();
    const root = project();
    removeBlock(root, "kv", { force: true });
    mkdirSync(join(root, "src/blocks/invoices"), { recursive: true });
    writeFileSync(
      join(root, "src/blocks/invoices/feature.json"),
      manifest("invoices", { requires: ["auth"] }),
    );
    expect(addBlock(root, template, "kv")).toEqual(["kv", "auth-kv"]);
  });

  test("puts a block back with what it requires", () => {
    const template = project();
    const root = project();
    removeBlock(root, "auth", { force: true });
    removeBlock(root, "db", { force: true });
    removeBlock(root, "kv", { force: true });
    expect(addBlock(root, template, "auth")).toEqual(["db", "auth"]);
    expect(existsSync(join(root, "src/blocks/db/layer.ts"))).toBe(true);
    expect(addBlock(root, template, "kv")).toEqual(["kv", "auth-kv"]);
    expect(readFileSync(join(root, "src/gen/layers.ts"), "utf8")).toContain(
      'import { layer as kv } from "../blocks/kv/layer.ts";',
    );
  });

  test("an auto feature leaves with either feature it needs, and blocks neither", () => {
    const root = project();
    removeBlock(root, "kv", { force: true });
    expect(existsSync(join(root, "src/blocks/auth-kv"))).toBe(false);
    expect(existsSync(join(root, "src/blocks/auth"))).toBe(true);
  });
});

describe("check on a CRLF checkout", () => {
  test("generated files with CRLF are not stale", () => {
    const root = project();
    sync(root);
    for (const path of plan(root).files.keys()) {
      const full = join(root, path);
      writeFileSync(full, readFileSync(full, "utf8").replaceAll("\n", "\r\n"));
    }
    const stale = check(root).filter((p) => /out of date|missing/.test(p.message));
    expect(stale).toEqual([]);
    expect(sync(root)).toEqual([]);
  });
});

describe("prune", () => {
  test("keeps required ones plus the selection and what it requires", () => {
    const root = project();
    expect(prune(root, ["auth"])).toEqual(["db", "auth"]);
    expect(existsSync(join(root, "src/blocks/kv"))).toBe(false);
    expect(existsSync(join(root, "src/blocks/db"))).toBe(true);
    expect(existsSync(join(root, "src/blocks/observability"))).toBe(true);
    expect(existsSync(join(root, "src/blocks/shared/call.ts"))).toBe(true);
    expect(existsSync(join(root, "src/features/home"))).toBe(true);
    expect(existsSync(join(root, "src/gen/routes.ts"))).toBe(true);
  });
});
