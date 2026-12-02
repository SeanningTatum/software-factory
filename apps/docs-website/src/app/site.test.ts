import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { SITE_URL } from "./site.ts";

test("SITE_URL is the production domain wrangler deploys to", () => {
  const [, domain] = /"pattern": "([^"]+)"/.exec(readFileSync("wrangler.jsonc", "utf8")) ?? [];
  expect(SITE_URL).toBe(`https://${domain}`);
});
