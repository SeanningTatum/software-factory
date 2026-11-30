import type { FeatureLayout } from "./config.ts";

/**
 * Where a path sits among the features. `root` is the dir it is under (`src/blocks` or
 * `src/features`); `folder` is relative to it.
 */
export interface Place {
  /** `feature`: a block or feature folder. `lib`: the shared helpers. `loose`: a file outside any folder. */
  readonly kind: "feature" | "lib" | "loose";
  readonly root: string;
  readonly folder: string;
  readonly inner: string;
}

/** Where `path` (from the project root) sits, or undefined outside both feature dirs. */
export const placeOf = (layout: FeatureLayout, path: string): Place | undefined => {
  const root = [layout.dir, layout.ownDir].find((dir) => path.startsWith(`${dir}/`));
  if (!root) return undefined;
  const rest = path.slice(root.length + 1);
  const cut = rest.indexOf("/");
  if (cut < 0) return { kind: "loose", root, folder: "", inner: rest };
  const folder = rest.slice(0, cut);
  // Only the shipped blocks have shared helpers.
  const kind = root === layout.dir && folder === layout.lib ? "lib" : "feature";
  return { kind, root, folder, inner: rest.slice(cut + 1) };
};
