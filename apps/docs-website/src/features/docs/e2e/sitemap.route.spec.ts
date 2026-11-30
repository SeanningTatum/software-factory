import { expect, test } from "@playwright/test";

test("@golden /sitemap lists the home page and the docs", async ({ request }) => {
  const res = await request.get("/sitemap");
  expect(res.headers()["content-type"]).toContain("application/xml");
  const body = await res.text();
  expect(body).toContain("<loc>https://createsoftwarefactory.dev</loc>");
  expect(body).toContain("/docs/guides/cli</loc>");
});
