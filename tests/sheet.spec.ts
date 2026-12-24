import { expect, test } from "@playwright/test";
import { writeScript } from "./code";

test("event sheet distinguishes the touching coin from named copies and scopes events", async ({
  page,
}) => {
  await page.goto("/ux8/");
  const level = page.getByLabel("Level", { exact: true });
  await page.getByLabel("Which coin").selectOption("coin_1");
  await writeScript(page, "coin.destroy()\nlevel.coin_2.y = 50\ngame.coins = level.coin_2.y");
  await page.getByRole("button", { name: "Auto run" }).click();
  await expect(page.locator(".stageTop")).toContainText("Coins 50");
  await expect(page.locator(".window")).toContainText("cat_1 + coin_1");
  await page.getByLabel("Event scope").selectOption("Orchard Lane");
  await level.selectOption("Moon Bridge");
  await expect(page.locator(".rowLabel", { hasText: "coin_1" })).toHaveCount(0);
  await page.getByRole("button", { name: "Auto run" }).click();
  await expect(page.locator(".bubble")).toHaveText("Find three coins", { timeout: 10000 });
  await expect(page.locator(".stageTop")).toContainText("Coins 0");
  await level.selectOption("Orchard Lane");
  await page.locator(".rowLabel", { hasText: "coin_1" }).click();
  await page.getByLabel("Event scope").selectOption("");
  await level.selectOption("Moon Bridge");
  await expect(page.locator(".cm-content")).toContainText("level.coin_2.y");
});

test("pair and scene views share rules and preserve level movement overrides", async ({ page }) => {
  await page.goto("/ux8/#Pairs");
  await page.getByRole("button", { name: "Slime and Coin" }).click();
  await expect(page.getByLabel("First type")).toHaveValue("Slime");
  await page.getByLabel("Trigger").selectOption("tap");
  await page.getByLabel("Movement type").selectOption("Slime");
  await page.getByLabel("Movement scope").selectOption("level");
  await page.getByLabel("Speed").press("ArrowRight");
  await expect(page.getByLabel("Speed")).toHaveValue("34");
  await page.getByLabel("Level", { exact: true }).selectOption("Moon Bridge");
  await expect(page.getByLabel("Speed")).toHaveValue("32");
  await page.getByLabel("Level", { exact: true }).selectOption("Orchard Lane");
  await expect(page.getByLabel("Speed")).toHaveValue("34");
  await page.locator('nav a[href="#Scene"]').click();
  await page.locator(".scene button", { hasText: "Cat" }).click();
  await page.locator(".scene button", { hasText: "Coin" }).click();
  await expect(page.locator(".cm-content")).toContainText("coin.destroy()");
  await page.reload();
  await expect(page.locator(".rowLabel", { hasText: "Tap Slime" })).toHaveCount(1);
  await page.getByRole("button", { name: "Auto run" }).click();
  await expect(page.locator(".bubble")).toHaveText("You made it!", { timeout: 10000 });
});
