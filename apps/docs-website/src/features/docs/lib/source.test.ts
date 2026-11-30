import { existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { source } from "./source.ts";

test("content/docs/index.mdx is served at /docs", () => {
  expect(source.getPage([])?.url).toBe("/docs");
});

test("slugs with no file have no page", () => {
  expect(source.getPage(["no-such-page"])).toBeUndefined();
});

const templateFeatures = fileURLToPath(
  new URL("../../../../../../templates/saas-starter/src/features", import.meta.url),
);

const blockNames = (folder: string) =>
  readdirSync(folder).filter((name) => existsSync(`${folder}/${name}/feature.json`));

test("every block in the template has a page under Blocks", () => {
  const names = [...blockNames(templateFeatures), ...blockNames(`${templateFeatures}/core`)];
  expect(names.filter((name) => !source.getPage(["blocks", name]))).toEqual([]);
});
