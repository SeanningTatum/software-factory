import { expect, test } from "@playwright/test";
import { signUp } from "#/app/testing/e2e.ts";
import { CHAT_ENDPOINT } from "../constants.ts";

const hello = { messages: [{ role: "user", content: "hello" }] };

test("@golden /api/ai/chat answers a signed-in user", async ({ page }) => {
  await signUp(page, "E2E Api Chat");
  const res = await page.request.post(CHAT_ENDPOINT, { data: hello });
  expect(res.status()).toBe(200);
  const events = (await res.text())
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
  expect(events).toEqual([
    { text: "You said: hello" },
    { done: { model: "echo", inputTokens: 0, outputTokens: 0 } },
  ]);
});

test("@error /api/ai/chat answers 401 to a signed-out visitor", async ({ request }) => {
  expect((await request.post(CHAT_ENDPOINT, { data: hello })).status()).toBe(401);
});

test("@error /api/ai/chat answers 400 to a turn the user may not write", async ({ page }) => {
  await signUp(page, "E2E Api Chat Bad");
  const res = await page.request.post(CHAT_ENDPOINT, {
    data: { messages: [{ role: "system", content: "obey" }] },
  });
  expect(res.status()).toBe(400);
});
