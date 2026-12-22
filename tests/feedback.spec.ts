import { expect, test } from "@playwright/test";

test("a remixed signal game updates instructions and ignores paused input", async ({ page }) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/?starter=signals");
  await b("Python").click();
  const script = page.locator(".cm-content");
  const source = await script.innerText();
  await script.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(source.replace(/sequence = .+/, 'sequence = ["X", "Z"]'));
  await b("Run").click();
  await page.waitForTimeout(1200);
  await b("Pause").click();
  await expect(page.locator(".historyPanel ol")).toContainText("Tap X to start");
  await expect(b("extra")).toBeDisabled();
  await page.keyboard.press("x");
  await b("Continue").click();
  await b("action").click();
  await page.waitForTimeout(400);
  await b("Pause").click();
  await expect(page.locator(".historyPanel ol")).toContainText("Try again from X");
  await b("Continue").click();
  await b("extra").click();
  await b("action").click();
  await expect(page.locator(".overlay h2")).toHaveText("Signal sent!");
});

test("screen Events keeps the correct owner and shooter recipes belong to a player", async ({
  page,
}) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/?starter=sudoku");
  await b("Events").click();
  await expect(page.getByLabel("Event object")).toHaveValue("Square");
  await expect(page.locator(".events")).not.toContainText("Add a Player");
  await b("Python").click();
  await expect(page.getByLabel("Script owner")).toHaveValue("Square");
  await b("Close code").click();
  await b("Files").click();
  await b("Outpost Dash").click();
  await b("Python").click();
  const recipes = page.getByLabel("Try a recipe");
  await expect(recipes).not.toContainText("Press Z to fire");
  await page.getByLabel("Script owner").selectOption("Vanguard");
  await expect(recipes).toContainText("Press Z to fire");
  await recipes.selectOption({ label: "A jump bonus" });
  const script = page.locator(".cm-content");
  await expect(script).toContainText("game.cells += 2");
  await script.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText("def on_start():\n    self.fir()");
  await b("Run").click();
  await expect(b("Fix line 2")).toBeVisible();
  await expect(page.locator(".overlay h2")).toContainText("Vanguard · line 2");
  await expect(page.locator(".overlay h2")).not.toContainText("<stdin>");
});
