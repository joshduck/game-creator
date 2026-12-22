import { expect, test } from "@playwright/test";

test("message delivery, real Python and project persistence", async ({ page }) => {
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Python").click();
  await page.getByLabel("Try a recipe").selectOption("3");
  await expect(page.locator(".cm-content")).toContainText("on_bonus");
  await b("Run").click();
  await expect(page.locator(".hud")).toContainText("★ 4", { timeout: 10000 });
  await b("Pause").click();
  await expect(page.locator("pre")).toContainText("bonus");
  await b("Stop").click();
  await b("Close code").click();
  await expect(page.locator(".saved")).toHaveText("Saved");
  await page.reload();
  await b("Play").click();
  await expect(page.locator(".hud")).toContainText("★ 4", { timeout: 10000 });
  await b("Stop").click();
});
test("script errors and loops leave the editor usable", async ({ page }) => {
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Python").click();
  for (const [code, error] of [
    ["def on_start():\n    broken_name()", /NameError/],
    ["while True:\n    pass", /long-running script/],
  ] as const) {
    await page.locator(".cm-content").click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.insertText(code);
    await b("Run").click();
    await expect(page.locator(".player .overlay")).toContainText(error, { timeout: 9000 });
    await b("Stop").click();
    await expect(page.locator(".cm-content")).toBeVisible();
  }
  await b("Close code").click();
  await expect(b("Undo")).toBeEnabled();
});
test("independent receiver state and object event", async ({ page }) => {
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Python").click();
  await page.getByLabel("Script owner").selectOption("Cat");
  await page.locator(".cm-content").click();
  await page.keyboard.insertText(
    "def on_start():\n    self.hearts = 5\n\ndef on_jump():\n    game.score += self.hearts",
  );
  await b("Run").click();
  await expect(page.locator(".hud")).toContainText("♥ 5", { timeout: 10000 });
  await b("jump").click();
  await expect(page.locator(".hud")).toContainText("★ 5");
});
