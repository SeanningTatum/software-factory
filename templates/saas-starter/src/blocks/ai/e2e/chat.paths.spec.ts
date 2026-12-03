import { expect, test } from "@playwright/test";
import { signUp } from "#/app/testing/e2e.ts";
import { CHAT_ENDPOINT } from "../constants.ts";

test.beforeEach(async ({ page }) => {
  await signUp(page, "E2E Chat");
  await page.goto("/chat");
  await expect(page.getByLabel("Message")).toBeEnabled();
});

test("@golden chat: a message gets an answer", async ({ page }) => {
  await page.getByLabel("Message").fill("hello");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText("You said: hello").first()).toBeVisible();
  await expect(page.getByText(/^echo · 0 tokens in · 0 tokens out · first word/)).toBeVisible();
  await expect(page.getByLabel("Message")).toHaveValue("");
});

test("@error chat: a failed answer can be tried again", async ({ page }) => {
  await page.route(CHAT_ENDPOINT, (route) =>
    route.fulfill({ status: 502, json: { message: "The model didn't answer. Try again." } }),
  );
  await page.getByLabel("Message").fill("hello");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByRole("alert")).toHaveText("The model didn't answer. Try again.");
  await page.unroute(CHAT_ENDPOINT);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("You said: hello").first()).toBeVisible();
});
