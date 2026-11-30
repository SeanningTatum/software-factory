import { expect, test } from "vitest";
import { sitemapResponse, sitemapXml } from "./sitemap.ts";

test("each path becomes an absolute loc, and the home page has no trailing slash", () => {
  const xml = sitemapXml(["/", "/docs/guides/cli"]);
  expect(xml).toContain("<loc>https://createsoftwarefactory.dev</loc>");
  expect(xml).toContain("<loc>https://createsoftwarefactory.dev/docs/guides/cli</loc>");
});

test("the sitemap lists the home page and every docs page as XML", async () => {
  const res = sitemapResponse();
  expect(res.headers.get("content-type")).toContain("application/xml");
  const body = await res.text();
  expect(body).toContain("<loc>https://createsoftwarefactory.dev/docs</loc>");
  expect(body.match(/<loc>/g)?.length).toBeGreaterThan(10);
});
