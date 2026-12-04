import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const CONFIG_FILE = "software-factory-lint.json";

export interface TestMapEntry {
  /** Source files this entry covers. Every matching entry applies. */
  readonly files: string;
  /**
   * Test files that must exist. `{dir}`, `{file}` (no extension), `{name}` (also no `.machine`)
   * and `{feature}` (the feature's folder under its root, e.g. `auth`) and `{root}` (that root,
   * `src/blocks` or `src/features`) come from the source file. `{route}` is a route file's path under its `routes/` folder, without the
   * extension, `/` as `.` and `$` dropped (`api/uploads/$id.ts` is `api.uploads.id`, `api/auth/$.ts`
   * is `api.auth.splat`).
   */
  readonly requires: ReadonlyArray<string>;
  /** Applies to files in `testExempt` too; the exemption then skips only the other entries. */
  readonly always?: boolean;
}

export interface FeatureLayout {
  /** Where the shipped blocks live. Each folder under it is one, except the shared helpers. */
  readonly dir: string;
  /** Where the project's own features live. */
  readonly ownDir: string;
  /** Folders a feature may have. Anything may sit inside them. */
  readonly folders: ReadonlyArray<string>;
  /** Files a feature may have at its top level. A sibling `*.test.ts` of a `.ts` one is allowed too. */
  readonly files: ReadonlyArray<string>;
  /** Files every feature must have. */
  readonly required: ReadonlyArray<string>;
  /** File patterns that may sit only in the listed folders, e.g. `*.spec.ts` only in `e2e`. */
  readonly placement: Readonly<Record<string, ReadonlyArray<string>>>;
  /** The shared helpers folder under `dir`: flat `.ts` files, no feature.json. */
  readonly lib: string;
}

export interface LintConfig {
  /** Folders and files to lint. */
  readonly include: ReadonlyArray<string>;
  readonly exclude: ReadonlyArray<string>;
  /** Files where a rule is allowed, keyed by rule id. Keep these lists short. */
  readonly allow: Readonly<Record<string, ReadonlyArray<string>>>;
  readonly maxLines: number;
  /** Most lines CLAUDE.md may have. */
  readonly maxRulesLines: number;
  readonly testMap: ReadonlyArray<TestMapEntry>;
  /** Source files that need no test of their own: declarations, wiring, UI primitives. */
  readonly testExempt: ReadonlyArray<string>;
  /** The fixed vocabulary of folders and files inside a feature. */
  readonly featureLayout: FeatureLayout;
}

export const defaultFeatureLayout: FeatureLayout = {
  dir: "src/blocks",
  ownDir: "src/features",
  folders: ["api", "routes", "components", "hooks", "machines", "lib", "e2e"],
  files: [
    "feature.json",
    "TIMELINE.md",
    "constants.ts",
    "schema.ts",
    "events.ts",
    "errors.ts",
    "layer.ts",
    "nav.ts",
    "viewer.ts",
    "auth-plugins.ts",
    "workflows.ts",
  ],
  required: ["feature.json", "TIMELINE.md"],
  placement: {
    "*.machine.ts": ["components", "machines"],
    "use-*.ts": ["hooks"],
    "*.spec.ts": ["e2e"],
  },
  lib: "shared",
};

export const defaults: LintConfig = {
  include: ["src/**/*.{ts,tsx}"],
  exclude: ["src/gen/**", "src/routeTree.gen.ts", "**/*.d.ts"],
  allow: {},
  maxLines: 400,
  maxRulesLines: 80,
  testMap: [
    { files: "src/**/*.machine.ts", requires: ["{dir}/{file}.test.ts"] },
    {
      files: "src/{blocks,features}/*/components/*.machine.ts",
      requires: ["{root}/{feature}/e2e/{name}.paths.spec.ts"],
    },
    { files: "src/{app,blocks,features}/**/*.ts", requires: ["{dir}/{file}.test.ts"] },
    {
      files: "src/{blocks,features}/*/routes/**/*.{ts,tsx}",
      requires: ["{root}/{feature}/e2e/{route}.route.spec.ts"],
      always: true,
    },
  ],
  testExempt: ["**/*.test.ts", "**/*.spec.ts"],
  featureLayout: defaultFeatureLayout,
};

export const loadConfig = (root: string): LintConfig => {
  const path = join(root, CONFIG_FILE);
  if (!existsSync(path)) return defaults;
  const user = JSON.parse(readFileSync(path, "utf8")) as Partial<LintConfig>;
  return {
    ...defaults,
    ...user,
    exclude: [...defaults.exclude, ...(user.exclude ?? [])],
    testExempt: [...defaults.testExempt, ...(user.testExempt ?? [])],
    featureLayout: { ...defaults.featureLayout, ...user.featureLayout },
  };
};
