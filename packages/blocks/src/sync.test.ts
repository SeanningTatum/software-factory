import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { byCodeUnit } from "@seanningtatum/software-factory-lint";
import { loadManifests } from "./manifest.ts";
import { boundaryProblems, ownerOf } from "./sync.ts";

const manifest = (name: string, extra: Record<string, unknown> = {}) =>
  JSON.stringify({ name, title: name, description: name, requires: [], ...extra });

/**
 * Blocks: required `ui`, optional `db` and `kv`, and the shared helpers in blocks/shared.
 * Features: required `consent`, and `auth` which requires `db`.
 */
const project = (files: Record<string, string>) => {
  const root = mkdtempSync(join(tmpdir(), "software-factory-blocks-"));
  const all: Record<string, string> = {
    "src/blocks/ui/feature.json": manifest("ui", { required: true }),
    "src/blocks/ui/components/button.tsx": "export const Button = 1;\n",
    "src/blocks/db/feature.json": manifest("db"),
    "src/blocks/db/api/database.ts": "export const db = 1;\n",
    "src/blocks/kv/feature.json": manifest("kv"),
    "src/blocks/kv/api/key-value.ts": 'import { call } from "../../shared/call.ts";\n',
    "src/blocks/shared/call.ts": 'import { errors } from "#/app/errors.ts";\n',
    "src/blocks/consent/feature.json": manifest("consent", { required: true }),
    "src/blocks/auth/feature.json": manifest("auth", { requires: ["db"] }),
    "src/blocks/auth/api/auth.ts": [
      'import { db } from "#/blocks/db/api/database.ts";',
      'import { call } from "#/blocks/shared/call.ts";',
    ].join("\n"),
    "src/app/errors.ts": "export const errors = 1;\n",
    "src/gen/layers.ts": 'import { auth } from "../blocks/auth/api/auth.ts";\n',
    ...files,
  };
  for (const [path, text] of Object.entries(all)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
};

const messages = (root: string) =>
  boundaryProblems(root)
    .map((p) => `${p.file}: ${p.message}`)
    .sort(byCodeUnit);

describe("ownerOf", () => {
  test("names the block or feature, the app, gen, lib, or no one", () => {
    expect(ownerOf("src/blocks/auth/routes/login.tsx")).toBe("auth");
    expect(ownerOf("src/blocks/kv/api/key-value.ts")).toBe("kv");
    expect(ownerOf("src/blocks/shared/call.ts")).toBe("shared");
    expect(ownerOf("src/blocks/stray.ts")).toBeUndefined();
    expect(ownerOf("src/app/runtime.ts")).toBe("app");
    expect(ownerOf("src/routes/__root.tsx")).toBe("app");
    expect(ownerOf("src/server.ts")).toBe("app");
    expect(ownerOf("src/gen/routes.ts")).toBe("gen");
    expect(ownerOf("src/routeTree.gen.ts")).toBe("gen");
    expect(ownerOf("src/routes/index.tsx")).toBeUndefined();
    expect(ownerOf("src/lib/cn.ts")).toBeUndefined();
  });
});

describe("loadManifests", () => {
  test("finds blocks and features and resolves each folder by name", () => {
    const features = loadManifests(project({}));
    expect(features.get("db")?.dir).toBe("src/blocks/db");
    expect(features.get("auth")?.dir).toBe("src/blocks/auth");
    expect([...features.keys()].sort((a, b) => a.localeCompare(b))).toEqual([
      "auth",
      "consent",
      "db",
      "kv",
      "ui",
    ]);
  });

  test("refuses a name the generated code cannot use", () => {
    const root = project({ "src/blocks/2fa/feature.json": manifest("2fa") });
    expect(() => loadManifests(root)).toThrow(/lower-case words/);
  });

  test("refuses reserved names, a name used twice and the old core flag", () => {
    expect(() =>
      loadManifests(project({ "src/blocks/shared/feature.json": manifest("shared") })),
    ).toThrow(/reserved name/);
    expect(() =>
      loadManifests(project({ "src/features/db/feature.json": manifest("db") })),
    ).toThrow(/feature names are unique/);
    expect(() =>
      loadManifests(
        project({ "src/features/home/feature.json": manifest("home", { core: true }) }),
      ),
    ).toThrow(/"core" is now "required"/);
  });
});

describe("boundaryProblems", () => {
  test("a clean project has none", () => {
    expect(messages(project({}))).toEqual([]);
  });

  test("sees side-effect, require and literal dynamic imports, not ones in comments or strings", () => {
    const root = project({
      "src/blocks/consent/lib/a.ts": [
        'import "#/blocks/auth/api/auth.ts";',
        'import x = require("../../kv/api/key-value.ts");',
        "const m = await import(`../../auth/api/auth.ts`);",
        '// import { db } from "#/blocks/db/api/database.ts"',
        "export const s = \"import { db } from '#/blocks/db/api/database.ts'\";",
      ].join("\n"),
    });
    expect(messages(root).map((m) => m.slice(m.lastIndexOf("(")))).toEqual([
      "(#/blocks/auth/api/auth.ts)",
      "(../../auth/api/auth.ts)",
      "(../../kv/api/key-value.ts)",
    ]);
  });

  test("the app may import itself, src/gen and required features, but no optional one", () => {
    const root = project({
      "src/app/shell.ts": [
        'import { errors } from "./errors.ts";',
        'import { Button } from "#/blocks/ui/components/button.tsx";',
        'import { auth } from "#/gen/layers.ts";',
        'import { db } from "#/blocks/db/api/database.ts";',
      ].join("\n"),
      "src/routes/__root.tsx": 'import { kv } from "../blocks/kv/api/key-value.ts";\n',
    });
    expect(messages(root)).toEqual([
      'src/app/shell.ts: the app imports feature "db"; src/app and the files at the top of src may import only the app, src/gen and required features (#/blocks/db/api/database.ts)',
      'src/routes/__root.tsx: the app imports feature "kv"; src/app and the files at the top of src may import only the app, src/gen and required features (../blocks/kv/api/key-value.ts)',
    ]);
  });

  test("blocks/shared imports nothing from features or src/gen", () => {
    const root = project({
      "src/blocks/shared/call.ts": [
        'import { errors } from "#/app/errors.ts";',
        'import { auth } from "#/blocks/auth/api/auth.ts";',
        'import { Button } from "../ui/components/button.tsx";',
        'import { layers } from "#/gen/layers.ts";',
      ].join("\n"),
    });
    expect(messages(root)).toEqual([
      "src/blocks/shared/call.ts: src/blocks/shared imports auth; src/blocks/shared may import only src/app (#/blocks/auth/api/auth.ts)",
      "src/blocks/shared/call.ts: src/blocks/shared imports gen; src/blocks/shared may import only src/app (#/gen/layers.ts)",
      "src/blocks/shared/call.ts: src/blocks/shared imports ui; src/blocks/shared may import only src/app (../ui/components/button.tsx)",
    ]);
  });

  test("a project's own feature imports blocks, but no block imports from src/features", () => {
    const root = project({
      "src/features/notes/feature.json": manifest("notes", { required: true, requires: ["auth"] }),
      "src/features/notes/api/notes.ts": 'import { auth } from "#/blocks/auth/api/auth.ts";\n',
      "src/blocks/kv/api/extra.ts": 'import { notes } from "#/features/notes/api/notes.ts";\n',
    });
    expect(messages(root)).toEqual([
      'src/blocks/kv/api/extra.ts: block "kv" imports feature "notes"; nothing in src/blocks imports from src/features (#/features/notes/api/notes.ts)',
    ]);
  });

  test("a feature may import required ones, blocks/shared and what it requires, transitively", () => {
    const root = project({
      "src/blocks/billing/feature.json": manifest("billing", { requires: ["auth"] }),
      "src/blocks/billing/api/billing.ts": [
        'import { Button } from "#/blocks/ui/components/button.tsx";',
        'import { auth } from "#/blocks/auth/api/auth.ts";',
        'import { db } from "../../db/api/database.ts";',
        'import { call } from "#/blocks/shared/call.ts";',
        'import { kv } from "#/blocks/kv/api/key-value.ts";',
      ].join("\n"),
    });
    expect(messages(root)).toEqual([
      'src/blocks/billing/api/billing.ts: feature "billing" imports feature "kv" without listing it in "requires" (#/blocks/kv/api/key-value.ts)',
    ]);
  });

  test("refuses features that import each other, however long the chain", () => {
    const root = project({
      "src/blocks/ui/lib/a.ts": 'import { c } from "#/blocks/consent/lib/c.ts";\n',
      "src/blocks/consent/lib/c.ts": 'import { a } from "#/blocks/ui/lib/a.ts";\n',
    });
    expect(messages(root)).toEqual([
      "src/blocks/consent/lib/c.ts: import cycle: consent → ui → consent; move what both need into one of them or src/blocks/shared",
      "src/blocks/ui/lib/a.ts: import cycle: ui → consent → ui; move what both need into one of them or src/blocks/shared",
    ]);
  });

  test("a type-only import makes no cycle", () => {
    const root = project({
      "src/blocks/ui/lib/a.ts": [
        'import type { C } from "#/blocks/consent/lib/c.ts";',
        "export type {",
        "  D,",
        '} from "#/blocks/consent/lib/c.ts";',
      ].join("\n"),
      "src/blocks/consent/lib/c.ts": 'import { a } from "#/blocks/ui/lib/a.ts";\n',
    });
    expect(messages(root)).toEqual([]);
  });

  test("a type declared above a real import hides no cycle", () => {
    const root = project({
      "src/blocks/ui/lib/a.ts": [
        "export type Mode = { on: boolean }",
        'import { c } from "#/blocks/consent/lib/c.ts";',
      ].join("\n"),
      "src/blocks/consent/lib/c.ts": 'import { a } from "#/blocks/ui/lib/a.ts";\n',
    });
    expect(messages(root).join("\n")).toContain("import cycle");
  });

  test("a feature may be named like a root folder", () => {
    const root = project({
      "src/features/features/feature.json": manifest("features"),
      "src/features/features/api/x.ts": "export const x = 1;\n",
    });
    expect(messages(root)).toEqual([]);
  });

  test("reports files with no owner and folders with no manifest", () => {
    const root = project({
      "src/lib/cn.ts": "export const cn = 1;\n",
      "src/routes/index.tsx": "export const Route = 1;\n",
      "src/blocks/ghost/api/ghost.ts": "export const ghost = 1;\n",
      "src/blocks/stray.ts": "export const stray = 1;\n",
      "src/styles.css": "body {}\n",
    });
    expect(messages(root)).toEqual([
      'src/blocks/ghost/api/ghost.ts: belongs to feature "ghost", which has no src/blocks/ghost/feature.json',
      "src/blocks/stray.ts: has no owner; move it into src/app or a feature under src/features",
      "src/lib/cn.ts: has no owner; move it into src/app or a feature under src/features",
      "src/routes/index.tsx: has no owner; move it into src/app or a feature under src/features",
    ]);
  });
});
