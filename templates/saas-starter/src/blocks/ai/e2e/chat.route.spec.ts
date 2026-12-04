import { expect, test } from "@playwright/test";
import { expectAccessible, signUp } from "#/app/testing/e2e.ts";

test("@golden /chat shows the chat and has no serious a11y violation", async ({ page }) => {
  await signUp(page, "E2E Chat Page");
  await page.goto("/chat");
  await expect(page.getByRole("heading", { name: "Chat" })).toBeVisible();
  await expect(page.getByLabel("Message")).toBeEnabled();
  await expectAccessible(page);
});

test("@error /chat sends a signed-out visitor to /login", async ({ page }) => {
  await page.goto("/chat");
  await expect(page).toHaveURL(/\/login\?redirect=%2Fchat$/);
});
