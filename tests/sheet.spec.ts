import { expect, test } from "@playwright/test";
import { writeScript } from "./code";

test("event sheet distinguishes the touching coin from named copies across levels", async ({
  page,
}) => {
  await page.goto("/ux8/");
  const level = page.getByLabel("Level", { exact: true });
  await page.getByLabel("Which coin").selectOption("coin_1");
  await writeScript(
    page,
    "def on_touch(hero, prize):\n    prize.destroy()\n    level.coin_2.y = 50\n    game.coins = level.coin_2.y",
  );
  await page.getByRole("button", { name: "Auto run" }).click();
  await expect(page.locator(".stageTop")).toContainText("Coins 50");
  await expect(page.locator(".window")).toContainText("cat_1 + coin_1");
  await expect(page.getByLabel("Event scope")).toHaveCount(0);
  await level.selectOption("Moon Bridge");
  await page.getByRole("button", { name: "Auto run" }).click();
  await expect(page.locator(".stageTop")).toContainText("Coins 50");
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

test("choose the interaction first and validate the editable event header", async ({ page }) => {
  await page.goto("/ux8/");
  const code = page.locator(".cm-content");
  await expect(code).toContainText("def on_touch(cat, coin):");
  await expect(page.locator(".keys")).toBeHidden();
  await code.click();
  await expect(page.locator(".keys")).toBeVisible();
  await expect(page.locator(".numbers")).toHaveCount(0);
  await page.getByRole("button", { name: "Line", exact: true }).click();
  await expect(page.locator(".hints")).toBeVisible();
  await page.getByRole("button", { name: "Add event" }).click();
  await expect(page.getByLabel("First type")).toHaveCount(0);
  await page.getByRole("button", { name: "Tapped", exact: true }).click();
  await expect(page.getByLabel("Second type")).toHaveCount(0);
  await page.getByLabel("First type").selectOption("Slime");
  await expect(code).toContainText("def on_tap(slime):");
  await page.getByLabel("Trigger").selectOption("collision");
  await expect(code).toContainText("def on_touch(slime, coin):");
  await writeScript(page, "def on_touch(slime):\n    pass");
  await expect(page.locator(".warning")).toContainText("def on_touch(slime, coin):");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.locator(".fault")).toContainText("Event 7");
  await writeScript(page, "def on_touch(enemy, prize):\n    prize.destroy()");
  await expect(page.locator(".warning")).toHaveCount(0);
  await page.reload();
  await page.locator(".rowLabel", { hasText: "Slime touches Coin" }).click();
  await expect(code).toContainText("def on_touch(enemy, prize):");
});

test("Level starts filters the run and shows example properties for that level", async ({
  page,
}) => {
  await page.goto("/ux8/");
  await page.locator(".rowLabel", { hasText: "Level starts" }).click();
  const target = page.getByLabel("Which level");
  const level = page.getByLabel("Level", { exact: true });
  const play = page.getByRole("button", { name: "Play", exact: true });
  await expect(page.locator(".cm-content")).toContainText("def on_level_start(level):");
  await expect(page.locator(".editor .hint")).not.toContainText("apples");
  await play.click();
  await expect(page.locator(".bubble")).toHaveText("Orchard Lane");
  await target.selectOption("Moon Bridge");
  await expect(page.locator(".editor .hint")).toContainText("level.moonlight");
  await writeScript(page, "def on_level_start(here):\n    game.coins = here.moonlight");
  await play.click();
  await expect(page.getByRole("button", { name: "Stop" })).toBeVisible();
  await expect(page.locator(".stageTop")).toContainText("Coins 0");
  await level.selectOption("Moon Bridge");
  await play.click();
  await expect(page.locator(".stageTop")).toContainText("Coins 8");
  await target.selectOption("Orchard Lane");
  await expect(page.locator(".editor .hint")).toContainText("here.apples");
});
