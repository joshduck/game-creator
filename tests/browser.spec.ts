import { expect, test } from "@playwright/test";

test("device checks work on the deployed build", async ({ page, isMobile }) => {
  await page.goto("/?lab");
  await page.getByRole("button", { name: "Device check" }).click();
  const ready = page.getByText("Ready", { exact: true });
  await expect(ready).toHaveCount(4);
  const retry = page.getByRole("button", { name: "Check again" });
  if (isMobile) await retry.tap();
  else await retry.click();
  await expect(ready).toHaveCount(4);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});

test("a storage failure leaves other tools usable", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, "indexedDB", { value: undefined }));
  await page.goto("/?lab");
  await page.getByRole("button", { name: "Device check" }).click();
  await expect(page.getByText("Unavailable")).toBeVisible();
  await expect(page.getByText("Ready", { exact: true })).toHaveCount(3);
});
