import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, normalize, posix, relative } from "node:path";
import {
  importSpecifiers,
  TIMELINE_FILE,
  toSlash,
  walk,
} from "@seanningtatum/software-factory-lint";
import { FEATURES_INDEX, featuresIndex } from "./features-index.ts";
import { devVarsExample, generateFiles } from "./generate.ts";
import { withRequirements } from "./graph.ts";
import {
  BLOCKS_DIR,
  FEATURES_DIR,
  type Features,
  isOwn,
  loadManifests,
  MANIFEST_FILE,
  SHARED_LIB_DIR,
} from "./manifest.ts";
import { packageText, withBlockPackages } from "./package-json.ts";
import { readProject, writeProject } from "./project.ts";
import { scanFeature } from "./scan.ts";
import { timelinePath, timelineSection, timelineText } from "./timeline.ts";
import { patchWrangler, WRANGLER_FILE } from "./wrangler.ts";

const DEV_VARS_EXAMPLE = ".dev.vars.example";

const read = (path: string) => (existsSync(path) ? readFileSync(path, "utf8") : undefined);
/** A Windows checkout (git autocrlf) has CRLF; the generated text has LF. */
const lf = (text: string | undefined) => text?.replaceAll("\r\n", "\n");

/** Each feature's TIMELINE.md with a fresh generated block, plus the FEATURES.md index. */
const docs = (root: string, manifests: Features) => {
  const out = new Map<string, string>();
  for (const manifest of manifests.values()) {
    const section = timelineSection(root, manifests, manifest, scanFeature(root, manifest.dir));
    const path = timelinePath(manifest);
    out.set(path, timelineText(read(join(root, path)), section));
  }
  out.set(FEATURES_INDEX, featuresIndex(manifests));
  return out;
};

/** Every file `sync` would write, with its new contents. */
export const plan = (root: string) => {
  const manifests = loadManifests(root);
  const project = readProject(root);
  const files = new Map(generateFiles(root, manifests));
  files.set(DEV_VARS_EXAMPLE, devVarsExample(manifests));
  for (const [path, text] of docs(root, manifests)) files.set(path, text);
  const wranglerPath = join(root, WRANGLER_FILE);
  const wrangler = patchWrangler(readFileSync(wranglerPath, "utf8"), {
    project: project.name,
    manifests,
    previouslyManaged: project.managed,
  });
  files.set(WRANGLER_FILE, wrangler.text);
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  files.set("package.json", packageText(withBlockPackages(pkg, manifests.values())));
  return { manifests, project: { ...project, managed: wrangler.managed }, files };
};

/** Writes the generated files, patches wrangler.jsonc and records what the tool manages. */
export const sync = (root: string): ReadonlyArray<string> => {
  const { project, files } = plan(root);
  const changed: Array<string> = [];
  for (const [path, text] of files) {
    const full = join(root, path);
    if (lf(read(full)) === lf(text)) continue;
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, text);
    changed.push(path);
  }
  writeProject(root, project);
  return changed;
};

const SOURCE = /\.(ts|tsx)$/;

/** The app's own folder: request context, runtime, errors, middleware. Not a feature. */
export const APP_DIR = "src/app";
/** Files at the top of src that belong to the app. */
export const APP_FILES: ReadonlyArray<string> = [
  "src/routes/__root.tsx",
  "src/start.ts",
  "src/router.tsx",
  "src/server.ts",
  "src/styles.css",
];

/** The owner of the shared helpers in src/blocks/shared. Never a feature name: "shared" is reserved. */
export const SHARED_LIB = "shared";

/**
 * Who owns a path under src: a feature's name, "app" for the kernel and the files at the top of
 * src, "gen" for generated files, "shared" for the shared helpers, or undefined for a file that
 * has no place.
 */
export const ownerOf = (path: string): string | undefined => {
  if (path.startsWith(`${SHARED_LIB_DIR}/`)) return SHARED_LIB;
  const feature = new RegExp(`^(?:${BLOCKS_DIR}|${FEATURES_DIR})/([^/]+)/`).exec(path);
  if (feature?.[1]) return feature[1];
  if (path.startsWith("src/gen/") || path === "src/routeTree.gen.ts") return "gen";
  if (path.startsWith(`${APP_DIR}/`) || APP_FILES.includes(path)) return "app";
  return undefined;
};

/** The feature folder a path sits in, e.g. `src/blocks/kv`. */
const folderOf = (path: string) => path.split("/").slice(0, 3).join("/");

const resolveImport = (root: string, file: string, spec: string): string | undefined => {
  if (spec.startsWith("#/")) return posix.normalize(`src/${spec.slice(2)}`);
  if (spec.startsWith("."))
    return toSlash(relative(root, normalize(join(dirname(join(root, file)), spec))));
  return undefined;
};

export interface Problem {
  readonly file: string;
  readonly message: string;
}

const KERNEL_RULE =
  "src/app and the files at the top of src may import only the app, src/gen and required features";
const LIB_RULE = `${SHARED_LIB_DIR} may import only src/app`;
/** Why the kernel may not import `target`, or undefined when it may. */
const appCrossing = (manifests: Features, target: string) => {
  if (target === SHARED_LIB) return `the app imports ${SHARED_LIB_DIR}; ${KERNEL_RULE}`;
  return manifests.get(target)?.required
    ? undefined
    : `the app imports feature "${target}"; ${KERNEL_RULE}`;
};

/** Why `owner` may not import `target`, or undefined when it may. */
const crossing = (manifests: Features, owner: string, target: string): string | undefined => {
  if (target === "app" || target === owner) return undefined;
  if (owner === SHARED_LIB) return `${SHARED_LIB_DIR} imports ${target}; ${LIB_RULE}`;
  if (target === "gen") return undefined;
  if (owner === "app") return appCrossing(manifests, target);
  if (target === SHARED_LIB) return undefined;
  const from = manifests.get(owner);
  // Blocks are what `add` and `remove` move between projects, so they can't lean on a project's own code.
  if (!isOwn(from) && isOwn(manifests.get(target)))
    return `block "${owner}" imports feature "${target}"; nothing in ${BLOCKS_DIR} imports from ${FEATURES_DIR}`;
  if (manifests.get(target)?.required) return undefined;
  if (withRequirements(manifests, [owner]).includes(target)) return undefined;
  return `feature "${owner}" imports feature "${target}" without listing it in "requires"`;
};

/**
 * `import type … from` and `export type … from`, which are erased at build and so can't make a cycle.
 * shortcut: `import { type X }` still counts as a real import; parse the statements if that bites.
 */
const TYPE_ONLY = /^\s*(?:import|export)\s+type\s[^;]*?from\s*["'][^"']+["'];?/gm;

/** Which features import which at run time, with the first file that does it. */
type Edges = Map<string, Map<string, string>>;

const importProblems = (
  root: string,
  manifests: Features,
  file: string,
  owner: string,
  edges: Edges,
) => {
  const problems: Array<Problem> = [];
  const text = readFileSync(join(root, file), "utf8");
  const runtime = new Set(importSpecifiers(text.replace(TYPE_ONLY, "")));
  for (const spec of importSpecifiers(text)) {
    const target = resolveImport(root, file, spec);
    const targetOwner = target ? ownerOf(target) : undefined;
    const message = targetOwner ? crossing(manifests, owner, targetOwner) : undefined;
    if (message) problems.push({ file, message: `${message} (${spec})` });
    const real = runtime.has(spec) && targetOwner && targetOwner !== owner;
    if (real && manifests.has(owner) && manifests.has(targetOwner))
      edges.set(owner, new Map([[targetOwner, file], ...(edges.get(owner) ?? [])]));
  }
  return problems;
};

/** The features on the way from `from` back to `to`, or undefined when no import chain leads there. */
const pathTo = (
  edges: Edges,
  from: string,
  to: string,
  seen = new Set<string>(),
): ReadonlyArray<string> | undefined => {
  if (from === to) return [to];
  if (seen.has(from)) return undefined;
  seen.add(from);
  for (const next of edges.get(from)?.keys() ?? []) {
    const rest = pathTo(edges, next, to, seen);
    if (rest) return [from, ...rest];
  }
  return undefined;
};

/** Two features that import each other can each load before the other is ready. */
const cycleProblems = (edges: Edges): ReadonlyArray<Problem> =>
  [...edges].flatMap(([owner, targets]) =>
    [...targets].flatMap(([target, file]) => {
      const back = pathTo(edges, target, owner);
      return back
        ? [
            {
              file,
              message: `import cycle: ${[owner, ...back].join(" → ")}; move what both need into one of them or ${SHARED_LIB_DIR}`,
            },
          ]
        : [];
    }),
  );

/** Why a file has no proper owner, or undefined when it has one. */
const placeProblem = (manifests: Features, file: string, owner: string | undefined) => {
  if (owner === undefined) {
    return `has no owner; move it into ${APP_DIR} or a feature under ${FEATURES_DIR}`;
  }
  if (owner === "app" || owner === SHARED_LIB) return undefined;
  const folder = folderOf(file);
  const manifest = manifests.get(owner);
  if (manifest?.dir === folder) return undefined;
  const elsewhere = manifest ? `; "${owner}" lives in ${manifest.dir}` : "";
  return `belongs to feature "${owner}", which has no ${folder}/${MANIFEST_FILE}${elsewhere}`;
};

/** Files with no owner, and imports that cross a feature boundary the manifests don't allow. */
export const boundaryProblems = (root: string): ReadonlyArray<Problem> => {
  const manifests = loadManifests(root);
  const problems: Array<Problem> = [];
  const edges: Edges = new Map();
  const src = join(root, "src");
  for (const file of existsSync(src) ? walk(root, src) : []) {
    const owner = ownerOf(file);
    if (owner === "gen") continue;
    const message = placeProblem(manifests, file, owner);
    if (message) {
      problems.push({ file, message });
      continue;
    }
    if (owner && SOURCE.test(file))
      problems.push(...importProblems(root, manifests, file, owner, edges));
  }
  return [...problems, ...cycleProblems(edges)];
};

const staleMessage = (path: string, exists: boolean) => {
  if (!exists) return "missing; run `bun run blocks:sync` to write it";
  if (path.endsWith(`/${TIMELINE_FILE}`)) {
    return "generated block out of date; run `bun run blocks:sync` (never edit between the generated markers)";
  }
  return "out of date; run `bun run blocks:sync`";
};

/** Stale generated files plus boundary problems. An empty list means the project is in order. */
export const check = (root: string): ReadonlyArray<Problem> => {
  const { files } = plan(root);
  const stale: Array<Problem> = [];
  for (const [path, text] of files) {
    const current = read(join(root, path));
    if (lf(current) !== lf(text))
      stale.push({ file: path, message: staleMessage(path, current !== undefined) });
  }
  return [...stale, ...boundaryProblems(root)];
};
